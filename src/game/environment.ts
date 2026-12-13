import * as THREE from 'three';
import type { QualityPreset, WeatherType } from './types';

export interface EnvironmentRig {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fog: THREE.FogExp2;
  rainPoints: THREE.Points;
  stars: THREE.Points;
  lightningFlash: number;
  update: (
    timeOfDay: number,
    weather: WeatherType,
    focusX: number,
    focusZ: number,
    dt: number,
    roadMaterials: THREE.MeshStandardMaterial[],
    lampBulbMaterial: THREE.MeshStandardMaterial,
    windowGlowMaterials: THREE.MeshStandardMaterial[],
    onThunder: () => void
  ) => { isNight: boolean; rainIntensity: number };
  setQuality: (q: QualityPreset, isSoftwareGl: boolean) => void;
  dispose: () => void;
}

const _skyColor = new THREE.Color();
const _horizonColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _groundColor = new THREE.Color();

export function createEnvironmentRig(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): EnvironmentRig {
  // Warm/Cool Lighting Rig
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sunLight.position.set(90, 120, 60);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const d = 105;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x8ec5fc, 0x9c7b5c, 0.95);
  scene.add(hemiLight);

  // Horizon-matched atmospheric fog
  const fog = new THREE.FogExp2(0xdcc8a8, 0.0022);
  scene.fog = fog;
  scene.background = new THREE.Color(0xdcc8a8);

  // Night Sky Starfield Dome
  const starCount = 450;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const rad = 520;
    starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * rad;
    starPos[i * 3 + 1] = Math.cos(phi) * rad + 20;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * rad;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 2.4,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Monsoon Rain Particle Volume (follows player smoothly, zero per-frame allocation)
  const maxRainCount = 1800;
  const rainPos = new Float32Array(maxRainCount * 3);
  for (let i = 0; i < maxRainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 90;
    rainPos[i * 3 + 1] = Math.random() * 44;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xcbe5ff,
    size: 0.42,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.frustumCulled = false;
  scene.add(rainPoints);

  let thunderTimer = 4.5;
  let lightningFlash = 0;
  let activeRainCount = maxRainCount;

  const setQuality = (q: QualityPreset, softwareGl: boolean) => {
    if (softwareGl) {
      sunLight.castShadow = false;
      activeRainCount = 900;
    } else if (q === 'android') {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
      activeRainCount = 750;
    } else if (q === 'balanced') {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      activeRainCount = 1200;
    } else {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
      activeRainCount = maxRainCount;
    }
    rainGeo.setDrawRange(0, activeRainCount);
  };

  const update = (
    timeOfDay: number,
    weather: WeatherType,
    focusX: number,
    focusZ: number,
    dt: number,
    roadMaterials: THREE.MeshStandardMaterial[],
    lampBulbMaterial: THREE.MeshStandardMaterial,
    windowGlowMaterials: THREE.MeshStandardMaterial[],
    onThunder: () => void
  ) => {
    // Compute sun elevation angle (6:00 sunrise, 12:00 zenith, 18:00 sunset)
    const dayAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(dayAngle); // -1..1
    const sunHoriz = Math.cos(dayAngle);
    const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.18, 0.28);
    const sunsetFactor = Math.exp(-Math.pow((sunElev - 0.05) / 0.22, 2));
    const isNight = dayFactor < 0.35;

    // Move shadow-casting directional sun/moon light anchored around player focus
    const orbitDist = 145;
    if (sunElev >= -0.05) {
      sunLight.position.set(
        focusX + sunHoriz * orbitDist,
        Math.max(18, sunElev * orbitDist),
        focusZ + 55
      );
    } else {
      // Soft cool moonlight at night
      sunLight.position.set(focusX - sunHoriz * orbitDist, 95, focusZ - 45);
    }
    sunLight.target.position.set(focusX, 0, focusZ);
    sunLight.target.updateMatrixWorld();

    // Sky, Fog & Light Color Interpolation
    const rainIntensity = weather === 'storm' ? 1.0 : weather === 'rain' ? 0.65 : 0;
    const hazeFactor = weather === 'haze' ? 1.0 : rainIntensity * 0.85;

    // Base clear day vs dusk vs deep Delhi night
    _skyColor.setRGB(
      THREE.MathUtils.lerp(0.06, 0.56, dayFactor),
      THREE.MathUtils.lerp(0.08, 0.74, dayFactor),
      THREE.MathUtils.lerp(0.15, 0.90, dayFactor)
    );
    // Warm marigold/saffron Delhi sunset glow
    _horizonColor.setRGB(0.95, 0.56, 0.32);
    _skyColor.lerp(_horizonColor, sunsetFactor * 0.62);

    // Overcast monsoon/haze tint
    if (hazeFactor > 0) {
      _horizonColor.setRGB(
        THREE.MathUtils.lerp(0.12, 0.62, dayFactor),
        THREE.MathUtils.lerp(0.14, 0.64, dayFactor),
        THREE.MathUtils.lerp(0.18, 0.67, dayFactor)
      );
      _skyColor.lerp(_horizonColor, hazeFactor * 0.72);
    }

    // Lightning flash in thunderstorms
    if (weather === 'storm') {
      thunderTimer -= dt;
      if (thunderTimer <= 0) {
        thunderTimer = 5.5 + Math.random() * 8.0;
        lightningFlash = 1.0;
        onThunder();
      }
    }
    lightningFlash = Math.max(0, lightningFlash - dt * 4.2);

    if (lightningFlash > 0.05) {
      _skyColor.lerp(new THREE.Color(0xdbeafe), lightningFlash * 0.65);
    }

    (scene.background as THREE.Color).copy(_skyColor);
    fog.color.copy(_skyColor);
    fog.density =
      weather === 'storm'
        ? 0.0046
        : weather === 'rain'
          ? 0.0036
          : weather === 'haze'
            ? 0.0034
            : THREE.MathUtils.lerp(0.0028, 0.0017, dayFactor);

    // Directional Sun/Moon color & intensity
    if (sunElev >= -0.05) {
      _sunColor.setRGB(1.0, THREE.MathUtils.lerp(0.68, 0.96, 1 - sunsetFactor), THREE.MathUtils.lerp(0.45, 0.88, 1 - sunsetFactor));
      sunLight.color.copy(_sunColor);
      sunLight.intensity = (0.65 + dayFactor * 2.15) * (1 - rainIntensity * 0.52) + lightningFlash * 3.0;
    } else {
      sunLight.color.setHex(0x8fa8d6);
      sunLight.intensity = 0.62 + lightningFlash * 3.4;
    }

    // Hemisphere sky/ground fill
    hemiLight.color.copy(_skyColor);
    _groundColor.setRGB(
      THREE.MathUtils.lerp(0.1, 0.52, dayFactor),
      THREE.MathUtils.lerp(0.09, 0.44, dayFactor),
      THREE.MathUtils.lerp(0.11, 0.36, dayFactor)
    );
    hemiLight.groundColor.copy(_groundColor);
    hemiLight.intensity = THREE.MathUtils.lerp(0.48, 1.05, dayFactor) * (1 - rainIntensity * 0.25);

    // Night stars opacity
    starMat.opacity = (1 - dayFactor) * (1 - hazeFactor * 0.85) * 0.9;
    stars.position.set(focusX, 0, focusZ);

    // Night Streetlamps & Building Windows glow warmly after dusk
    const lampStrength = THREE.MathUtils.clamp((0.55 - dayFactor) * 3.2 + rainIntensity * 0.45, 0.1, 2.2);
    lampBulbMaterial.emissiveIntensity = lampStrength;
    for (const wMat of windowGlowMaterials) {
      wMat.emissiveIntensity = THREE.MathUtils.clamp((0.52 - dayFactor) * 2.4, 0.02, 1.35);
    }

    // Wet Reflective Asphalt during Monsoon Rain!
    const targetRoughness = rainIntensity > 0.1 ? THREE.MathUtils.lerp(0.84, 0.22, rainIntensity) : 0.84;
    const targetMetalness = rainIntensity > 0.1 ? THREE.MathUtils.lerp(0.08, 0.42, rainIntensity) : 0.08;
    const targetEnv = rainIntensity > 0.1 ? THREE.MathUtils.lerp(0.6, 1.75, rainIntensity) : 0.6;
    for (const rMat of roadMaterials) {
      rMat.roughness = THREE.MathUtils.damp(rMat.roughness, targetRoughness, 2.5, dt);
      rMat.metalness = THREE.MathUtils.damp(rMat.metalness, targetMetalness, 2.5, dt);
      rMat.envMapIntensity = THREE.MathUtils.damp(rMat.envMapIntensity, targetEnv, 2.5, dt);
    }

    // Update falling Monsoon Rain particles around the player
    rainMat.opacity = rainIntensity * 0.72;
    rainPoints.visible = rainIntensity > 0.02;
    if (rainPoints.visible) {
      rainPoints.position.set(focusX, 0, focusZ);
      const posAttr = rainGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const fallSpeed = weather === 'storm' ? 44 : 32;
      const windX = weather === 'storm' ? 9.5 : 3.2;
      for (let i = 0; i < activeRainCount; i++) {
        const idx = i * 3;
        arr[idx] += windX * dt;
        arr[idx + 1] -= fallSpeed * dt;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = 38 + Math.random() * 8;
          arr[idx] = (Math.random() - 0.5) * 90;
          arr[idx + 2] = (Math.random() - 0.5) * 90;
        }
      }
      posAttr.needsUpdate = true;
    }

    return { isNight, rainIntensity };
  };

  return {
    sunLight,
    hemiLight,
    fog,
    rainPoints,
    stars,
    lightningFlash,
    update,
    setQuality,
    dispose() {
      starGeo.dispose();
      starMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
    },
  };
}
