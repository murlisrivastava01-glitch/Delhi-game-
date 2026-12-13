import * as THREE from 'three';
import type { VehicleKind } from './types';

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  maxSpeed: number; // m/s
  accel: number;
  brakeDecel: number;
  turnRate: number;
  length: number;
  width: number;
  radius: number;
  cameraDist: number;
  cameraHeight: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  auto: {
    kind: 'auto',
    name: 'Delhi Auto Rickshaw',
    maxSpeed: 21,
    accel: 13.5,
    brakeDecel: 22,
    turnRate: 2.6,
    length: 2.9,
    width: 1.55,
    radius: 1.45,
    cameraDist: 6.4,
    cameraHeight: 3.0,
  },
  car: {
    kind: 'car',
    name: 'Delhi Swift Sedan',
    maxSpeed: 31,
    accel: 16.5,
    brakeDecel: 28,
    turnRate: 2.25,
    length: 4.1,
    width: 1.85,
    radius: 1.9,
    cameraDist: 7.4,
    cameraHeight: 3.1,
  },
  bike: {
    kind: 'bike',
    name: 'Royal Cruiser 350',
    maxSpeed: 34,
    accel: 21.0,
    brakeDecel: 30,
    turnRate: 2.9,
    length: 2.2,
    width: 0.9,
    radius: 1.05,
    cameraDist: 5.5,
    cameraHeight: 2.45,
  },
  bus: {
    kind: 'bus',
    name: 'DTC Low-Floor Bus',
    maxSpeed: 22,
    accel: 9.2,
    brakeDecel: 18,
    turnRate: 1.45,
    length: 8.6,
    width: 2.55,
    radius: 3.2,
    cameraDist: 12.2,
    cameraHeight: 4.8,
  },
};

export interface VehicleEntity {
  id: string;
  spec: VehicleSpec;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMat: THREE.MeshStandardMaterial;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  steerAngle: number;
  isPlayerDriven: boolean;
  isTrafficAI: boolean;
  loopIndex: number;
  waypointIndex: number;
  aiTargetSpeed: number;
  parked: boolean;
}

const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.1 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
const GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0x162432,
  roughness: 0.12,
  metalness: 0.82,
  envMapIntensity: 1.4,
});
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.95 });
const DARK_TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0x1f2328, roughness: 0.65, metalness: 0.2 });

function createWheel(radius: number, width: number): THREE.Group {
  const w = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 12), WHEEL_MAT);
  tire.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 8), RIM_MAT);
  rim.rotation.z = Math.PI / 2;
  w.add(tire, rim);
  return w;
}

export function createIndianVehicle(
  id: string,
  kind: VehicleKind,
  x: number,
  z: number,
  heading: number,
  contactShadowTex: THREE.Texture,
  isSoftwareGl: boolean,
  colorVariant = 0
): VehicleEntity {
  const spec = VEHICLE_SPECS[kind];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  group.position.set(x, 0, z);
  group.rotation.y = heading;

  const wheels: THREE.Object3D[] = [];
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe8a3,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });

  // Soft contact shadow directly underneath
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.45, spec.length * 1.3),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.05;
  group.add(shadowPlane);

  if (kind === 'auto') {
    // Iconic Delhi CNG Green & Yellow Auto Rickshaw (composite 10-part model)
    const cngGreen = new THREE.MeshPhysicalMaterial({
      color: 0x15803d,
      roughness: 0.35,
      metalness: 0.35,
      clearcoat: 0.7,
    });
    const taxiYellow = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.42,
      metalness: 0.15,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.82,
      metalness: 0.02,
    });

    // Lower body chassis
    const rearHull = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.78, 1.75), cngGreen);
    rearHull.position.set(0, 0.68, -0.32);
    rearHull.castShadow = !isSoftwareGl;
    const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.92, 0.85), cngGreen);
    frontNose.position.set(0, 0.76, 0.85);
    frontNose.castShadow = !isSoftwareGl;
    const yellowBelt = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.34, 1.8), taxiYellow);
    yellowBelt.position.set(0, 1.15, -0.32);
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 0.88), taxiYellow);
    frontApron.position.set(0, 1.24, 0.85);
    // Windshield frame & glass
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.62, 0.1), GLASS_MAT);
    windshield.position.set(0, 1.66, 0.96);
    windshield.rotation.x = -0.18;
    // Curved yellow canvas roof canopy + 4 slender pillars
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.24, 2.25), canopyMat);
    roof.position.set(0, 2.02, -0.1);
    roof.castShadow = !isSoftwareGl;
    const pillarGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.85, 6);
    const pillarCoords: [number, number][] = [
      [-0.64, -1.1],
      [0.64, -1.1],
      [-0.55, 0.82],
      [0.55, 0.82],
    ];
    for (const [px, pz] of pillarCoords) {
      const p = new THREE.Mesh(pillarGeo, DARK_TRIM_MAT);
      p.position.set(px, 1.62, pz);
      bodyGroup.add(p);
    }
    // Passenger seat + single central headlamp + bumper
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.55), DARK_TRIM_MAT);
    seat.position.set(0, 0.95, -0.75);
    const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), headlightMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 0.96, 1.3);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), taillightMat);
    tailL.position.set(-0.5, 0.86, -1.21);
    const tailR = tailL.clone();
    tailR.position.x = 0.5;
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.14), CHROME_MAT);
    bumper.position.set(0, 0.45, 1.32);

    bodyGroup.add(rearHull, frontNose, yellowBelt, frontApron, windshield, roof, seat, headlamp, tailL, tailR, bumper);

    // 3 wheels (1 front + 2 rear)
    const wF = createWheel(0.29, 0.18);
    wF.position.set(0, 0.29, 1.02);
    const wRL = createWheel(0.31, 0.2);
    wRL.position.set(-0.68, 0.31, -0.78);
    const wRR = createWheel(0.31, 0.2);
    wRR.position.set(0.68, 0.31, -0.78);
    group.add(wF, wRL, wRR);
    wheels.push(wF, wRL, wRR);
  } else if (kind === 'car') {
    // Indian Swift / Dzire / Delhi Cab Hatchback-Sedan (composite 11-part model)
    const palette = [0xf8fafc, 0xcbd5e1, 0xb91c1c, 0x1d4ed8, 0x334155, 0xd97706];
    const paint = new THREE.MeshPhysicalMaterial({
      color: palette[colorVariant % palette.length],
      roughness: 0.24,
      metalness: 0.48,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 3.92), paint);
    chassis.position.set(0, 0.62, 0);
    chassis.castShadow = !isSoftwareGl;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.64, 2.05), paint);
    cabin.position.set(0, 1.24, -0.18);
    cabin.castShadow = !isSoftwareGl;
    const glassWrap = new THREE.Mesh(new THREE.BoxGeometry(1.59, 0.48, 1.92), GLASS_MAT);
    glassWrap.position.set(0, 1.24, -0.18);
    const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.12), DARK_TRIM_MAT);
    frontGrille.position.set(0, 0.56, 1.95);
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.22), DARK_TRIM_MAT);
    frontBumper.position.set(0, 0.34, 1.92);
    const rearBumper = frontBumper.clone();
    rearBumper.position.z = -1.92;

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), headlightMat);
    hlL.position.set(-0.62, 0.68, 1.96);
    const hlR = hlL.clone();
    hlR.position.x = 0.62;

    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), taillightMat);
    tlL.position.set(-0.6, 0.72, -1.96);
    const tlR = tlL.clone();
    tlR.position.x = 0.6;

    // Side mirrors
    const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.16), paint);
    mirrorL.position.set(-0.94, 1.02, 0.52);
    const mirrorR = mirrorL.clone();
    mirrorR.position.x = 0.94;

    bodyGroup.add(chassis, cabin, glassWrap, frontGrille, frontBumper, rearBumper, hlL, hlR, tlL, tlR, mirrorL, mirrorR);

    const wPos: [number, number][] = [
      [-0.86, 1.22],
      [0.86, 1.22],
      [-0.86, -1.22],
      [0.86, -1.22],
    ];
    for (const [wx, wz] of wPos) {
      const w = createWheel(0.35, 0.24);
      w.position.set(wx, 0.35, wz);
      group.add(w);
      wheels.push(w);
    }
  } else if (kind === 'bike') {
    // Classic Royal Enfield / Indian Cruiser Motorcycle (composite 9-part model)
    const tankColors = [0x111827, 0x991b1b, 0x065f46, 0xb45309];
    const tankMat = new THREE.MeshPhysicalMaterial({
      color: tankColors[colorVariant % tankColors.length],
      roughness: 0.2,
      metalness: 0.65,
      clearcoat: 1.0,
    });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.45, 1.45), DARK_TRIM_MAT);
    frame.position.set(0, 0.62, 0);
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.52), CHROME_MAT);
    engineBlock.position.set(0, 0.52, 0.08);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.66), tankMat);
    tank.position.set(0, 0.96, 0.26);
    tank.castShadow = !isSoftwareGl;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.78), DARK_TRIM_MAT);
    seat.position.set(0, 0.84, -0.42);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.88, 6), CHROME_MAT);
    fork.position.set(0, 0.82, 0.72);
    fork.rotation.x = -0.34;
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.82, 6), CHROME_MAT);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.18, 0.58);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.15, 8), CHROME_MAT);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, 0.38, -0.36);
    const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 10), headlightMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 1.02, 0.88);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.1), taillightMat);
    tail.position.set(0, 0.84, -0.88);

    bodyGroup.add(frame, engineBlock, tank, seat, fork, handleBar, exhaust, headlamp, tail);

    const wF = createWheel(0.35, 0.14);
    wF.position.set(0, 0.35, 0.82);
    const wR = createWheel(0.35, 0.16);
    wR.position.set(0, 0.35, -0.78);
    group.add(wF, wR);
    wheels.push(wF, wR);
  } else {
    // Iconic DTC Low-Floor City Bus (Red AC or Green Non-AC Delhi Transport Corp.)
    const isRedBus = colorVariant % 2 === 0;
    const busPaint = new THREE.MeshPhysicalMaterial({
      color: isRedBus ? 0xdc2626 : 0x16a34a,
      roughness: 0.32,
      metalness: 0.25,
      clearcoat: 0.65,
    });
    const creamBand = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });

    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.55, 8.4), busPaint);
    mainBody.position.set(0, 1.72, 0);
    mainBody.castShadow = !isSoftwareGl;
    mainBody.receiveShadow = true;

    const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.38, 8.44), creamBand);
    sideStrip.position.set(0, 1.05, 0);

    const panoramicGlass = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.08, 7.85), GLASS_MAT);
    panoramicGlass.position.set(0, 2.08, 0.12);

    const roofAc = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.42, 4.2), creamBand);
    roofAc.position.set(0, 3.16, -0.2);

    // Amber LED route destination board on front ("DTC 522 · INDIA GATE")
    const ledBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.3, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xf59e0b, emissiveIntensity: 0.75 })
    );
    ledBoard.position.set(0, 2.74, 4.21);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.1), headlightMat);
    hlL.position.set(-0.85, 0.84, 4.21);
    const hlR = hlL.clone();
    hlR.position.x = 0.85;
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.1), taillightMat);
    tlL.position.set(-0.92, 1.05, -4.21);
    const tlR = tlL.clone();
    tlR.position.x = 0.92;

    bodyGroup.add(mainBody, sideStrip, panoramicGlass, roofAc, ledBoard, hlL, hlR, tlL, tlR);

    const busWheels: [number, number][] = [
      [-1.22, 2.65],
      [1.22, 2.65],
      [-1.22, -2.55],
      [1.22, -2.55],
    ];
    for (const [wx, wz] of busWheels) {
      const w = createWheel(0.48, 0.32);
      w.position.set(wx, 0.48, wz);
      group.add(w);
      wheels.push(w);
    }
  }

  return {
    id,
    spec,
    group,
    bodyGroup,
    wheels,
    headlightMats: [headlightMat],
    taillightMat,
    x,
    y: 0,
    z,
    heading,
    speed: 0,
    steerAngle: 0,
    isPlayerDriven: false,
    isTrafficAI: false,
    loopIndex: 0,
    waypointIndex: 0,
    aiTargetSpeed: spec.maxSpeed * 0.45,
    parked: true,
  };
}
