import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { AABBCollider, Vec2 } from './types';
import {
  FLYOVER_DECK_Y,
  FLYOVER_FLAT_HALF,
  FLYOVER_HALF_W,
  FLYOVER_RAMP_START,
  FLYOVER_Z,
  ROAD_SEGMENTS,
} from './worldData';

export interface CityBuildResult {
  group: THREE.Group;
  colliders: AABBCollider[];
  roadMaterials: THREE.MeshStandardMaterial[];
  lampBulbMaterial: THREE.MeshStandardMaterial;
  windowGlowMaterials: THREE.MeshStandardMaterial[];
  flameLight: THREE.PointLight;
  flameMesh: THREE.Mesh;
  metroTrain: THREE.Group;
  metroPos: Vec2;
  updateCityAnimations: (elapsed: number, dt: number) => void;
}

export function buildDelhiCity(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): CityBuildResult {
  const group = new THREE.Group();
  const colliders: AABBCollider[] = [];
  const roadMaterials: THREE.MeshStandardMaterial[] = [];
  const windowGlowMaterials: THREE.MeshStandardMaterial[] = [];

  const addCollider = (cx: number, cz: number, w: number, d: number, h: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY: h,
    });
  };

  // Shared PBR Materials
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xc2b296,
    roughness: 0.92,
    metalness: 0.0,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    roughness: 0.9,
    metalness: 0.0,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: textures.marble,
    roughness: 0.55,
    metalness: 0.05,
  });
  const buffStoneMat = new THREE.MeshStandardMaterial({
    map: textures.buffSandstone,
    roughness: 0.82,
    metalness: 0.04,
  });
  const redStoneMat = new THREE.MeshStandardMaterial({
    map: textures.redSandstone,
    roughness: 0.84,
    metalness: 0.04,
  });
  const whiteMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.35,
    metalness: 0.08,
  });
  const cpFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.whiteColonnade,
    roughness: 0.65,
    metalness: 0.05,
  });
  const resFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.residentialFacade,
    roughness: 0.78,
    metalness: 0.04,
  });
  const bazaarMat = new THREE.MeshStandardMaterial({
    map: textures.bazaarFacade,
    roughness: 0.72,
    metalness: 0.05,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x9b9994,
    roughness: 0.86,
    metalness: 0.05,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.42,
    metalness: 0.78,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.88,
    metalness: 0.02,
  });
  const lampBulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffb347,
    emissiveIntensity: 0.15,
    roughness: 0.25,
    metalness: 0.1,
  });
  const glowWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffb84d,
    emissiveIntensity: 0.05,
    roughness: 0.22,
    metalness: 0.3,
  });
  windowGlowMaterials.push(glowWindowMat);

  // =========================================================================
  // 1. EXTENDED TERRAIN, YAMUNA RIVER & ARAVALLI NATURAL HORIZON PERIMETER
  // =========================================================================
  const baseTerrain = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), groundMat);
  baseTerrain.rotation.x = -Math.PI / 2;
  baseTerrain.position.y = -0.06;
  baseTerrain.receiveShadow = true;
  group.add(baseTerrain);

  // Yamuna River on the Eastern Delhi edge (natural boundary)
  const yamunaMat = new THREE.MeshStandardMaterial({
    color: 0x244a5c,
    roughness: 0.18,
    metalness: 0.65,
    envMapIntensity: 1.4,
  });
  const yamuna = new THREE.Mesh(new THREE.PlaneGeometry(160, 1400), yamunaMat);
  yamuna.rotation.x = -Math.PI / 2;
  yamuna.position.set(420, -0.02, 0);
  group.add(yamuna);

  // Aravalli Ridge natural rolling green hills along Western & Southern skyline
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x4b6340,
    roughness: 0.94,
    metalness: 0.0,
  });
  const hillGeo = new THREE.ConeGeometry(90, 34, 7);
  const hillCoords: [number, number, number, number][] = [
    [-460, -280, 1.4, 1.1],
    [-480, -80, 1.6, 1.3],
    [-470, 140, 1.5, 1.2],
    [-430, 340, 1.8, 1.4],
    [-220, 460, 1.7, 1.1],
    [20, 490, 1.9, 1.3],
    [260, 470, 1.5, 1.0],
    [-260, -450, 1.5, 1.0],
    [80, -460, 1.6, 1.1],
  ];
  for (const [hx, hz, sx, sy] of hillCoords) {
    const hill = new THREE.Mesh(hillGeo, ridgeMat);
    hill.position.set(hx, 12 * sy, hz);
    hill.scale.set(sx, sy, sx * 0.85);
    group.add(hill);
  }

  // =========================================================================
  // 2. REALISTIC INDIAN ROAD NETWORK, ROUNDABOUTS & ELEVATED RING ROAD FLYOVER
  // =========================================================================
  const createRoadMaterial = (repX: number, repY: number) => {
    const tex = textures.asphalt.clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.84,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    roadMaterials.push(mat);
    return mat;
  };

  const mainRoadMatNS = createRoadMaterial(1, 22);
  const mainRoadMatEW = createRoadMaterial(1, 22);

  // Build straight arterial roads + raised sidewalks
  for (const seg of ROAD_SEGMENTS) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const cx = (seg.x1 + seg.x2) / 2;
    const cz = (seg.z1 + seg.z2) / 2;
    const isEW = Math.abs(dx) > Math.abs(dz);

    const roadGeo = new THREE.PlaneGeometry(seg.width, len);
    const roadMesh = new THREE.Mesh(roadGeo, isEW ? mainRoadMatEW : mainRoadMatNS);
    roadMesh.rotation.x = -Math.PI / 2;
    if (isEW) {
      roadMesh.rotation.z = Math.PI / 2;
    }
    roadMesh.position.set(cx, isEW ? 0.025 : 0.02, cz);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Sidewalk strips flanking road
    const swOffset = seg.width / 2 + 2.2;
    const swGeo = new THREE.BoxGeometry(isEW ? len : 4.2, 0.16, isEW ? 4.2 : len);
    const swA = new THREE.Mesh(swGeo, sidewalkMat);
    const swB = new THREE.Mesh(swGeo, sidewalkMat);
    swA.position.set(isEW ? cx : cx - swOffset, 0.06, isEW ? cz - swOffset : cz);
    swB.position.set(isEW ? cx : cx + swOffset, 0.06, isEW ? cz + swOffset : cz);
    swA.receiveShadow = true;
    swB.receiveShadow = true;
    group.add(swA, swB);
  }

  // Ring Road Roundabout around India Gate & Connaught Place
  const ringRoadMat = createRoadMaterial(2, 16);
  const igRing = new THREE.Mesh(new THREE.RingGeometry(34, 52, 48), ringRoadMat);
  igRing.rotation.x = -Math.PI / 2;
  igRing.position.set(0, 0.035, 0);
  igRing.receiveShadow = true;
  group.add(igRing);

  const cpRing = new THREE.Mesh(new THREE.RingGeometry(32, 46, 48), ringRoadMat);
  cpRing.rotation.x = -Math.PI / 2;
  cpRing.position.set(0, 0.035, -165);
  cpRing.receiveShadow = true;
  group.add(cpRing);

  // Elevated Ring Road Flyover (x: -92..+92 along z = 100, smooth driveable mesh!)
  const flyoverSegments = 48;
  const flyoverGeo = new THREE.BufferGeometry();
  const fVerts: number[] = [];
  const fUvs: number[] = [];
  const fIndices: number[] = [];
  const sampleFlyoverY = (x: number) => {
    const ax = Math.abs(x);
    if (ax <= FLYOVER_FLAT_HALF) return FLYOVER_DECK_Y;
    const t = Math.max(0, 1 - (ax - FLYOVER_FLAT_HALF) / (FLYOVER_RAMP_START - FLYOVER_FLAT_HALF));
    return FLYOVER_DECK_Y * (t * t * (3 - 2 * t));
  };
  for (let i = 0; i <= flyoverSegments; i++) {
    const u = i / flyoverSegments;
    const x = -FLYOVER_RAMP_START + u * FLYOVER_RAMP_START * 2;
    const y = sampleFlyoverY(x) + 0.04;
    // Left and right top deck vertices
    fVerts.push(x, y, FLYOVER_Z - FLYOVER_HALF_W);
    fVerts.push(x, y, FLYOVER_Z + FLYOVER_HALF_W);
    fUvs.push(0, u * 12);
    fUvs.push(1, u * 12);
    if (i < flyoverSegments) {
      const base = i * 2;
      fIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  flyoverGeo.setAttribute('position', new THREE.Float32BufferAttribute(fVerts, 3));
  flyoverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUvs, 2));
  flyoverGeo.setIndex(fIndices);
  flyoverGeo.computeVertexNormals();
  const flyoverDeckMat = createRoadMaterial(1, 1);
  const flyoverDeck = new THREE.Mesh(flyoverGeo, flyoverDeckMat);
  flyoverDeck.receiveShadow = true;
  flyoverDeck.castShadow = !isSoftwareGl;
  group.add(flyoverDeck);

  // Flyover concrete side parapets & supporting piers (leaving x=0 road clear!)
  for (let i = 0; i < flyoverSegments; i++) {
    const x1 = -FLYOVER_RAMP_START + (i / flyoverSegments) * FLYOVER_RAMP_START * 2;
    const x2 = -FLYOVER_RAMP_START + ((i + 1) / flyoverSegments) * FLYOVER_RAMP_START * 2;
    const xm = (x1 + x2) / 2;
    const y1 = sampleFlyoverY(x1);
    const y2 = sampleFlyoverY(x2);
    const ym = (y1 + y2) / 2;
    const segLen = Math.hypot(x2 - x1, y2 - y1);
    const slopeAngle = Math.atan2(y2 - y1, x2 - x1);

    // Underside slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.1, 0.7, FLYOVER_HALF_W * 2), concreteMat);
    slab.position.set(xm, ym - 0.36, FLYOVER_Z);
    slab.rotation.z = slopeAngle;
    group.add(slab);

    // Side guardrails
    const railGeo = new THREE.BoxGeometry(segLen + 0.1, 0.95, 0.45);
    const railN = new THREE.Mesh(railGeo, concreteMat);
    const railS = new THREE.Mesh(railGeo, concreteMat);
    railN.position.set(xm, ym + 0.45, FLYOVER_Z - FLYOVER_HALF_W);
    railS.position.set(xm, ym + 0.45, FLYOVER_Z + FLYOVER_HALF_W);
    railN.rotation.z = slopeAngle;
    railS.rotation.z = slopeAngle;
    group.add(railN, railS);
  }
  const pierXs = [-52, -26, 26, 52];
  for (const px of pierXs) {
    const py = sampleFlyoverY(px);
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, py, 10), concreteMat);
    pier.position.set(px, py / 2, FLYOVER_Z);
    pier.castShadow = !isSoftwareGl;
    pier.receiveShadow = true;
    group.add(pier);
    addCollider(px, FLYOVER_Z, 3.2, 3.2, py);
  }

  // Indian Highway Green Overhead Direction Gantries
  const addHighwaySign = (x: number, z: number, rotY: number, lines: string[]) => {
    const signGroup = new THREE.Group();
    signGroup.position.set(x, 0, z);
    signGroup.rotation.y = rotY;
    const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 7.6, 8);
    const pL = new THREE.Mesh(postGeo, darkMetalMat);
    const pR = new THREE.Mesh(postGeo, darkMetalMat);
    pL.position.set(-9.5, 3.8, 0);
    pR.position.set(9.5, 3.8, 0);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.4, 0.4), darkMetalMat);
    beam.position.set(0, 7.2, 0);

    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = 128;
    const sctx = sc.getContext('2d')!;
    sctx.fillStyle = '#065f46';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#ffffff';
    sctx.lineWidth = 6;
    sctx.strokeRect(8, 8, 496, 112);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 30px sans-serif';
    sctx.textAlign = 'center';
    lines.forEach((l, i) => {
      sctx.fillText(l, 256, 52 + i * 40);
    });
    const stex = new THREE.CanvasTexture(sc);
    stex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(12, 2.6, 0.25),
      new THREE.MeshStandardMaterial({ map: stex, roughness: 0.45 })
    );
    board.position.set(0, 6.8, 0.2);
    signGroup.add(pL, pR, beam, board);
    group.add(signGroup);
  };

  addHighwaySign(0, -68, 0, ['↑ CONNAUGHT PLACE', '← KAROL BAGH   |   RED FORT →']);
  addHighwaySign(0, 66, 0, ['↑ INDIA GATE', '↓ QUTUB MINAR  ·  FLYOVER']);
  addHighwaySign(92, -220, Math.PI / 2, ['CHANDNI CHOWK BAZAAR', 'LAL QILA (RED FORT) →']);

  // =========================================================================
  // 3. LANDMARK 1: INDIA GATE & KARTAVYA PATH (0, 0) — Composite Monument
  // =========================================================================
  const indiaGate = new THREE.Group();
  indiaGate.position.set(0, 0, 0);

  // Circular sandstone plaza + manicured central lawn
  const igPlaza = new THREE.Mesh(new THREE.CylinderGeometry(33.5, 34, 0.3, 48), marbleMat);
  igPlaza.position.y = 0.15;
  igPlaza.receiveShadow = true;
  indiaGate.add(igPlaza);

  // Stepped sandstone base plinth
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(26, 1.2, 14), redStoneMat);
  plinth1.position.y = 0.75;
  plinth1.receiveShadow = true;
  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(23, 1.0, 11.5), buffStoneMat);
  plinth2.position.y = 1.85;
  indiaGate.add(plinth1, plinth2);

  // Twin monumental piers flanking the grand central arch
  const pierGeo = new THREE.BoxGeometry(6.8, 28, 9.2);
  const leftPier = new THREE.Mesh(pierGeo, buffStoneMat);
  leftPier.position.set(-7.1, 16, 0);
  leftPier.castShadow = !isSoftwareGl;
  leftPier.receiveShadow = true;
  const rightPier = new THREE.Mesh(pierGeo, buffStoneMat);
  rightPier.position.set(7.1, 16, 0);
  rightPier.castShadow = !isSoftwareGl;
  rightPier.receiveShadow = true;
  indiaGate.add(leftPier, rightPier);
  addCollider(-7.1, 0, 7.2, 9.6, 30);
  addCollider(7.1, 0, 7.2, 9.6, 30);

  // Recessed side arches & carved niches on each pier
  const nicheMat = new THREE.MeshStandardMaterial({ color: 0x8b6740, roughness: 0.9 });
  for (const sx of [-7.1, 7.1]) {
    const niche = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11, 9.4), nicheMat);
    niche.position.set(sx, 11.5, 0);
    indiaGate.add(niche);
  }

  // Grand arched spandrel & upper entablature above central vault (clear opening underneath!)
  const spandrel = new THREE.Mesh(new THREE.BoxGeometry(21.4, 7.5, 9.4), buffStoneMat);
  spandrel.position.set(0, 29.8, 0);
  spandrel.castShadow = !isSoftwareGl;
  const archRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.8, 0.85, 8, 24, Math.PI),
    buffStoneMat
  );
  archRing.position.set(0, 22.4, 4.3);
  const archRingB = archRing.clone();
  archRingB.position.z = -4.3;
  indiaGate.add(spandrel, archRing, archRingB);

  // Projecting sandstone cornice + inscribed "INDIA" attic crown + stepped dome top
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(23.2, 1.5, 11.0), redStoneMat);
  cornice.position.set(0, 34.0, 0);
  const attic = new THREE.Mesh(new THREE.BoxGeometry(19.6, 4.4, 8.6), buffStoneMat);
  attic.position.set(0, 36.8, 0);
  const crownStep = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.2, 6.8), redStoneMat);
  crownStep.position.set(0, 39.8, 0);
  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 1.8, 16), buffStoneMat);
  topBowl.position.set(0, 41.6, 0);
  indiaGate.add(cornice, attic, crownStep, topBowl);

  // Amar Jawan Jyoti Memorial Pedestal & Eternal Flame under the arch
  const memorialBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 3.2), darkMetalMat);
  memorialBase.position.set(0, 2.8, 0);
  const rifleStand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.2, 8), darkMetalMat);
  rifleStand.position.set(0, 4.4, 0);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), darkMetalMat);
  helmet.position.set(0, 5.45, 0);
  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.4, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa028 })
  );
  flameMesh.position.set(0, 4.1, 1.9);
  const flameLight = new THREE.PointLight(0xff8c24, 18, 28, 1.6);
  flameLight.position.set(0, 4.8, 1.9);
  indiaGate.add(memorialBase, rifleStand, helmet, flameMesh, flameLight);

  // Sandstone Canopy (Chhatri) to the East of India Gate
  const chhatri = new THREE.Group();
  chhatri.position.set(22, 0.3, 0);
  const chBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 1.2, 8), redStoneMat);
  chBase.position.y = 0.6;
  chhatri.add(chBase);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 9.5, 8), buffStoneMat);
    col.position.set(Math.cos(ang) * 3.1, 5.8, Math.sin(ang) * 3.1);
    chhatri.add(col);
  }
  const chRoof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.2, 8), redStoneMat);
  chRoof.position.y = 11.4;
  const chDome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), buffStoneMat);
  chDome.position.y = 12.2;
  chhatri.add(chRoof, chDome);
  indiaGate.add(chhatri);
  addCollider(22, 0, 8.5, 8.5, 14);

  // Kartavya Path lush lawns & reflective water canals flanking India Gate
  const lawnMat2 = grassMat;
  for (const side of [-1, 1]) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(115, 36), lawnMat2);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(-120, 0.01, side * 32);
    lawn.receiveShadow = true;
    group.add(lawn);

    const canal = new THREE.Mesh(new THREE.PlaneGeometry(108, 7), yamunaMat);
    canal.rotation.x = -Math.PI / 2;
    canal.position.set(-120, 0.03, side * 20);
    group.add(canal);
  }

  group.add(indiaGate);

  // =========================================================================
  // 4. LANDMARK 2: CONNAUGHT PLACE / RAJIV CHOWK (0, -165)
  // =========================================================================
  const cpGroup = new THREE.Group();
  cpGroup.position.set(0, 0, -165);

  // Central Park circular green oasis
  const cpPark = new THREE.Mesh(new THREE.CylinderGeometry(31, 31.5, 0.35, 40), grassMat);
  cpPark.position.y = 0.17;
  cpPark.receiveShadow = true;
  cpGroup.add(cpPark);

  // Iconic towering Indian National Flagpole at Central Park
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 36, 10), whiteMarbleMat);
  flagPole.position.y = 18;
  cpGroup.add(flagPole);
  // Tricolor flag bands
  const flagGroup = new THREE.Group();
  flagGroup.position.set(4.5, 33.2, 0);
  const fSaffron = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: 0xff7722, roughness: 0.7 }));
  fSaffron.position.y = 1.4;
  const fWhite = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
  const fGreen = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x138808, roughness: 0.7 }));
  fGreen.position.y = -1.4;
  const chakra = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 6, 16), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
  chakra.position.z = 0.08;
  flagGroup.add(fSaffron, fWhite, fGreen, chakra);
  cpGroup.add(flagGroup);

  // Concentric White Georgian Colonnade Blocks (4 curved quadrants leaving N/S/E/W radial roads open!)
  const cpRadius = 52;
  const segmentsPerQuad = 4;
  for (let quad = 0; quad < 4; quad++) {
    const startAngle = quad * (Math.PI / 2) + 0.24;
    const endAngle = (quad + 1) * (Math.PI / 2) - 0.24;
    for (let s = 0; s < segmentsPerQuad; s++) {
      const a = startAngle + ((s + 0.5) / segmentsPerQuad) * (endAngle - startAngle);
      const bx = Math.cos(a) * cpRadius;
      const bz = Math.sin(a) * cpRadius;
      const block = new THREE.Group();
      block.position.set(bx, 0, bz);
      block.rotation.y = -a + Math.PI / 2;

      // Main 2-storey white colonnade building
      const body = new THREE.Mesh(new THREE.BoxGeometry(15.2, 12.5, 10.5), cpFacadeMat);
      body.position.y = 6.25;
      body.castShadow = !isSoftwareGl;
      body.receiveShadow = true;
      block.add(body);

      // Front verandah colonnade pillars facing Central Park
      for (let p = -6; p <= 6; p += 3) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.2, 8), whiteMarbleMat);
        pillar.position.set(p, 3.1, 6.2);
        block.add(pillar);
      }
      // Roof parapet cornice
      const roofBalustrade = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.1, 13.4), whiteMarbleMat);
      roofBalustrade.position.set(0, 12.9, 0.8);
      block.add(roofBalustrade);

      cpGroup.add(block);
      addCollider(bx, -165 + bz, 13, 13, 14);
    }
  }

  // Rajiv Chowk Metro Entrance Pavilion inside CP
  const rcMetro = new THREE.Group();
  rcMetro.position.set(-20, 0.35, 18);
  const rcRoof = new THREE.Mesh(new THREE.BoxGeometry(9, 0.7, 5), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.3 }));
  rcRoof.position.y = 4.2;
  const rcBody = new THREE.Mesh(new THREE.BoxGeometry(8, 3.8, 4.2), concreteMat);
  rcBody.position.y = 1.9;
  rcMetro.add(rcBody, rcRoof);
  cpGroup.add(rcMetro);
  group.add(cpGroup);

  // =========================================================================
  // 5. LANDMARK 3: RED FORT / LAL QILA (275, -220) — Grand Mughal Fortress
  // =========================================================================
  const redFort = new THREE.Group();
  redFort.position.set(275, 0, -220);

  // Forecourt sandstone plaza
  const rfPlaza = new THREE.Mesh(new THREE.PlaneGeometry(58, 120), marbleMat);
  rfPlaza.rotation.x = -Math.PI / 2;
  rfPlaza.position.set(-34, 0.04, 0);
  rfPlaza.receiveShadow = true;
  redFort.add(rfPlaza);

  // Massive rampart walls stretching North-South
  const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(8, 22, 54), redStoneMat);
  wallNorth.position.set(-18, 11, -43);
  wallNorth.castShadow = !isSoftwareGl;
  wallNorth.receiveShadow = true;
  const wallSouth = new THREE.Mesh(new THREE.BoxGeometry(8, 22, 54), redStoneMat);
  wallSouth.position.set(-18, 11, 43);
  wallSouth.castShadow = !isSoftwareGl;
  wallSouth.receiveShadow = true;
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(8, 20, 140), redStoneMat);
  wallBack.position.set(36, 10, 0);
  redFort.add(wallNorth, wallSouth, wallBack);
  addCollider(257, -263, 10, 56, 24);
  addCollider(257, -177, 10, 56, 24);
  addCollider(311, -220, 10, 140, 22);

  // Lahori Gate Centerpiece (facing Chandni Chowk to the West)
  const lahoriGate = new THREE.Mesh(new THREE.BoxGeometry(13, 29, 32), redStoneMat);
  lahoriGate.position.set(-20, 14.5, 0);
  lahoriGate.castShadow = !isSoftwareGl;
  lahoriGate.receiveShadow = true;
  redFort.add(lahoriGate);
  addCollider(255, -220, 14, 32, 30);

  // Recessed grand Mughal gateway arch
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3b1812, roughness: 0.9 }));
  gateArch.position.set(-26.2, 8.2, 0);
  redFort.add(gateArch);

  // Flanking Octagonal Bastion Towers + White Marble Chhatri Domes
  for (const tz of [-17, 17]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 33, 8), redStoneMat);
    tower.position.set(-23, 16.5, tz);
    tower.castShadow = !isSoftwareGl;
    const chhatriDome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), whiteMarbleMat);
    chhatriDome.position.set(-23, 33.8, tz);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.35, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.2 }));
    finial.position.set(-23, 38.5, tz);
    redFort.add(tower, chhatriDome, finial);
  }

  // Row of 7 decorative white marble miniature chhatri domes crowning Lahori Gate
  for (let i = -3; i <= 3; i++) {
    const miniDome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), whiteMarbleMat);
    miniDome.position.set(-21.5, 29.6, i * 4.0);
    redFort.add(miniDome);
  }

  // Red Fort Flagpole on ramparts
  const rfFlag = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 14, 8), whiteMarbleMat);
  rfFlag.position.set(-24, 35, 0);
  const rfBanner = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.6, 5.2), new THREE.MeshStandardMaterial({ color: 0xff7722, roughness: 0.6 }));
  rfBanner.position.set(-24, 40.5, 2.6);
  redFort.add(rfFlag, rfBanner);

  group.add(redFort);

  // =========================================================================
  // 6. LANDMARK 4: CHANDNI CHOWK BAZAAR (x: 68..215 along z = -220)
  // =========================================================================
  const awningColors = [0xd97706, 0xbe123c, 0x0f766e, 0x4338ca, 0xc2410c, 0x15803d];
  const awningMats = awningColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }));

  for (let bx = 74; bx <= 206; bx += 22) {
    if (Math.abs(bx - 180) < 16) continue; // Keep Ring Road East intersection clear
    for (const side of [-1, 1]) {
      const bz = -220 + side * 19;
      const h = 11 + ((bx * 7 + (side > 0 ? 3 : 1)) % 7);
      const shop = new THREE.Group();
      shop.position.set(bx, 0, bz);

      const building = new THREE.Mesh(new THREE.BoxGeometry(19.5, h, 14), bazaarMat);
      building.position.y = h / 2;
      building.castShadow = !isSoftwareGl;
      building.receiveShadow = true;
      shop.add(building);

      // Vibrant sloped fabric market awning extending over the footpath
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(18.5, 0.35, 4.2),
        awningMats[Math.abs(bx + side * 3) % awningMats.length]
      );
      awning.position.set(0, 4.2, -side * 8.6);
      awning.rotation.x = side * 0.25;
      shop.add(awning);

      // Rooftop terrace wall
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.1, 14.2), buffStoneMat);
      terrace.position.y = h + 0.5;
      shop.add(terrace);

      group.add(shop);
      addCollider(bx, bz, 19.8, 14.2, h + 1);
    }

    // Overhead festive Old Delhi bunting cords across Chandni Chowk
    const bannerCord = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.55, 23),
      awningMats[bx % awningMats.length]
    );
    bannerCord.position.set(bx, 9.2, -220);
    group.add(bannerCord);
  }

  // =========================================================================
  // 7. LANDMARK 5: KAROL BAGH MARKET & ELEVATED DELHI METRO CORRIDOR
  // =========================================================================
  const metroX = -182;
  const metroY = 12.0;

  // Elevated Concrete Metro Viaduct spanning North-South across West Delhi
  const viaductBeam = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.8, 560), concreteMat);
  viaductBeam.position.set(metroX, metroY - 0.9, 0);
  viaductBeam.castShadow = !isSoftwareGl;
  group.add(viaductBeam);

  // Twin steel rails on viaduct
  for (const rx of [-1.8, 1.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 560), darkMetalMat);
    rail.position.set(metroX + rx, metroY + 0.12, 0);
    group.add(rail);
  }

  // Metro viaduct piers (avoiding road intersections!)
  for (let pz = -255; pz <= 255; pz += 32) {
    if (Math.abs(pz + 220) < 14 || Math.abs(pz + 165) < 14 || Math.abs(pz) < 15 || Math.abs(pz - 100) < 14 || Math.abs(pz - 220) < 14) {
      continue;
    }
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, metroY - 1.5, 10), concreteMat);
    pier.position.set(metroX, (metroY - 1.5) / 2, pz);
    pier.castShadow = !isSoftwareGl;
    group.add(pier);
    addCollider(metroX, pz, 2.8, 2.8, metroY);
  }

  // Build Elevated Metro Stations (Karol Bagh Station & South Patel Station)
  const buildMetroStation = (sz: number, label: string) => {
    const st = new THREE.Group();
    st.position.set(metroX, metroY - 1.2, sz);
    const platform = new THREE.Mesh(new THREE.BoxGeometry(16, 1.6, 56), concreteMat);
    platform.position.y = 0;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(17.2, 0.9, 58),
      new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.42, metalness: 0.35 })
    );
    canopy.position.y = 6.2;
    const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 54), whiteMarbleMat);
    sideWallL.position.set(-7.6, 2.0, 0);
    const sideWallR = sideWallL.clone();
    sideWallR.position.x = 7.6;

    // Illuminated Station Signboard
    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = 96;
    const sctx = sc.getContext('2d')!;
    sctx.fillStyle = '#1e3a8a';
    sctx.fillRect(0, 0, 512, 96);
    sctx.fillStyle = '#facc15';
    sctx.fillRect(0, 78, 512, 18);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 34px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText(label, 256, 52);
    const stex = new THREE.CanvasTexture(sc);
    stex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 2.4, 24),
      new THREE.MeshStandardMaterial({ map: stex, emissive: 0x1d4ed8, emissiveIntensity: 0.25 })
    );
    sign.position.set(-8.2, 4.8, 0);

    st.add(platform, canopy, sideWallL, sideWallR, sign);
    group.add(st);
  };
  buildMetroStation(-135, 'KAROL BAGH METRO');
  buildMetroStation(45, 'CENTRAL SECRETARIAT METRO');

  // Animated 4-Coach Silver/Blue Delhi Metro Train
  const metroTrain = new THREE.Group();
  const metroCoachMat = new THREE.MeshStandardMaterial({
    map: textures.metroStripe,
    roughness: 0.28,
    metalness: 0.72,
  });
  const metroRoofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 });
  for (let c = 0; c < 4; c++) {
    const coach = new THREE.Group();
    coach.position.z = (c - 1.5) * 14.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.6, 13.8), metroCoachMat);
    body.position.y = 2.0;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.5, 13.6), metroRoofMat);
    roof.position.y = 4.0;
    coach.add(body, roof);
    metroTrain.add(coach);
  }
  metroTrain.position.set(metroX, metroY + 0.15, -135);
  group.add(metroTrain);

  // Karol Bagh Showrooms & Commercial Buildings along West side of Karol Bagh Road
  for (let kz = -195; kz <= -40; kz += 24) {
    if (Math.abs(kz + 165) < 16) continue;
    const h = 15 + ((Math.abs(kz) * 3) % 10);
    const kb = new THREE.Group();
    kb.position.set(-222, 0, kz);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(18, h, 20), bazaarMat);
    mesh.position.y = h / 2;
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    const signBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 2.2, 18),
      awningMats[Math.abs(kz) % awningMats.length]
    );
    signBand.position.set(9.2, 5.2, 0);
    kb.add(mesh, signBand);
    group.add(kb);
    addCollider(-222, kz, 18.4, 20.4, h);
  }

  // =========================================================================
  // 8. LANDMARK 6: QUTUB MINAR COMPLEX (0, 268) — 5-Storey Fluted Victory Tower
  // =========================================================================
  const qutubGroup = new THREE.Group();
  qutubGroup.position.set(0, 0, 268);

  // Heritage garden lawn & sandstone pathways
  const qutubLawn = new THREE.Mesh(new THREE.CylinderGeometry(52, 52, 0.25, 36), grassMat);
  qutubLawn.position.y = 0.12;
  qutubLawn.receiveShadow = true;
  qutubGroup.add(qutubLawn);

  const qutubPlaza = new THREE.Mesh(new THREE.CylinderGeometry(20, 21, 0.45, 24), marbleMat);
  qutubPlaza.position.y = 0.28;
  qutubGroup.add(qutubPlaza);

  // Iconic 5 tapering fluted storeys (Red Sandstone lower 3, White Marble + Sandstone upper 2)
  const tiers = [
    { y: 0.5, h: 17, rBot: 7.2, rTop: 5.7, mat: redStoneMat },
    { y: 17.5, h: 13.5, rBot: 5.5, rTop: 4.3, mat: redStoneMat },
    { y: 31.0, h: 11.5, rBot: 4.1, rTop: 3.1, mat: redStoneMat },
    { y: 42.5, h: 9.0, rBot: 2.95, rTop: 2.25, mat: whiteMarbleMat },
    { y: 51.5, h: 7.5, rBot: 2.15, rTop: 1.55, mat: buffStoneMat },
  ];
  tiers.forEach((t, idx) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 20), t.mat);
    shaft.position.y = t.y + t.h / 2;
    shaft.castShadow = !isSoftwareGl;
    shaft.receiveShadow = true;
    qutubGroup.add(shaft);

    // Projecting carved balcony ring at top of each storey
    const balcony = new THREE.Mesh(
      new THREE.CylinderGeometry(t.rTop + 1.15, t.rTop + 0.4, 1.35, 20),
      idx >= 3 ? redStoneMat : buffStoneMat
    );
    balcony.position.y = t.y + t.h;
    qutubGroup.add(balcony);
  });
  const qutubCrown = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), whiteMarbleMat);
  qutubCrown.position.y = 59.4;
  qutubGroup.add(qutubCrown);
  addCollider(0, 268, 15, 15, 62);

  // Historic rustless Iron Pillar of Delhi + Alai Darwaza Gateway
  const ironPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.34, 7.2, 12),
    new THREE.MeshStandardMaterial({ color: 0x3a322d, metalness: 0.85, roughness: 0.32 })
  );
  ironPillar.position.set(-16, 3.8, -10);
  qutubGroup.add(ironPillar);

  const alaiDarwaza = new THREE.Group();
  alaiDarwaza.position.set(22, 0.25, -14);
  const adBody = new THREE.Mesh(new THREE.BoxGeometry(13, 11, 13), redStoneMat);
  adBody.position.y = 5.5;
  adBody.castShadow = !isSoftwareGl;
  const adTrim = new THREE.Mesh(new THREE.BoxGeometry(13.4, 1.4, 13.4), whiteMarbleMat);
  adTrim.position.y = 10.6;
  const adDome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), whiteMarbleMat);
  adDome.position.y = 11.2;
  alaiDarwaza.add(adBody, adTrim, adDome);
  qutubGroup.add(alaiDarwaza);
  addCollider(22, 254, 13.5, 13.5, 17);

  group.add(qutubGroup);

  // =========================================================================
  // 9. RESIDENTIAL COLONIES, DELHI FLATS & SHOPS (Instanced + Composite)
  // =========================================================================
  const pastelTints = [0xe8d5b7, 0xd9c2a3, 0xe2c7b8, 0xcfd6ce, 0xe7d9c4, 0xd8b89a];
  const buildingBlocks: Array<{ x: number; z: number; w: number; d: number; h: number; style: 'res' | 'shop'; tint: number }> = [
    // South Extension Residential (SE quadrant)
    { x: 56, z: 146, w: 22, d: 18, h: 18, style: 'res', tint: 0 },
    { x: 96, z: 146, w: 24, d: 20, h: 24, style: 'res', tint: 1 },
    { x: 138, z: 146, w: 22, d: 18, h: 16, style: 'res', tint: 2 },
    { x: 56, z: 184, w: 24, d: 18, h: 21, style: 'res', tint: 3 },
    { x: 98, z: 184, w: 22, d: 18, h: 15, style: 'shop', tint: 4 },
    { x: 138, z: 184, w: 24, d: 20, h: 26, style: 'res', tint: 5 },
    // Hauz Khas / Green Park Residential (SW quadrant)
    { x: -58, z: 146, w: 22, d: 18, h: 19, style: 'res', tint: 2 },
    { x: -100, z: 146, w: 26, d: 20, h: 22, style: 'res', tint: 0 },
    { x: -144, z: 146, w: 22, d: 18, h: 16, style: 'shop', tint: 3 },
    { x: -58, z: 184, w: 24, d: 18, h: 25, style: 'res', tint: 1 },
    { x: -102, z: 184, w: 22, d: 20, h: 18, style: 'res', tint: 4 },
    { x: -144, z: 184, w: 24, d: 18, h: 15, style: 'res', tint: 5 },
    // Paharganj / Central West Commercial
    { x: -84, z: -120, w: 22, d: 20, h: 16, style: 'shop', tint: 0 },
    { x: -126, z: -120, w: 24, d: 18, h: 20, style: 'shop', tint: 1 },
    { x: -84, z: -72, w: 26, d: 20, h: 14, style: 'res', tint: 3 },
    { x: -126, z: -72, w: 22, d: 20, h: 18, style: 'res', tint: 4 },
    // Daryaganj / Old Delhi Commercial & Residential
    { x: 82, z: -120, w: 24, d: 20, h: 17, style: 'shop', tint: 2 },
    { x: 126, z: -120, w: 24, d: 18, h: 21, style: 'res', tint: 5 },
    { x: 82, z: -72, w: 24, d: 20, h: 15, style: 'res', tint: 0 },
    { x: 126, z: -72, w: 26, d: 20, h: 19, style: 'shop', tint: 1 },
    // Lutyens Ministerial / Institutional Buildings flanking South of Kartavya Path
    { x: 96, z: 52, w: 32, d: 22, h: 16, style: 'res', tint: 0 },
    { x: 138, z: 52, w: 24, d: 22, h: 14, style: 'res', tint: 4 },
    { x: -96, z: 52, w: 32, d: 22, h: 16, style: 'res', tint: 0 },
    { x: -138, z: 52, w: 24, d: 22, h: 14, style: 'res', tint: 4 },
    // Outer East & West Delhi skyline flats
    { x: 224, z: -75, w: 22, d: 24, h: 22, style: 'res', tint: 1 },
    { x: 224, z: 48, w: 22, d: 24, h: 28, style: 'res', tint: 3 },
    { x: 224, z: 150, w: 24, d: 26, h: 24, style: 'res', tint: 2 },
    { x: -236, z: 52, w: 22, d: 24, h: 22, style: 'res', tint: 5 },
    { x: -236, z: 155, w: 24, d: 24, h: 26, style: 'res', tint: 0 },
  ];

  const waterTankMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.25 });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0xbfb19c, roughness: 0.85 });

  for (const b of buildingBlocks) {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);

    const baseMat = b.style === 'shop' ? bazaarMat : resFacadeMat.clone();
    if (b.style === 'res') {
      (baseMat as THREE.MeshStandardMaterial).color.setHex(pastelTints[b.tint % pastelTints.length]);
    }

    const mainMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), baseMat);
    mainMesh.position.y = b.h / 2;
    mainMesh.castShadow = !isSoftwareGl;
    mainMesh.receiveShadow = true;

    // Roof parapet + iconic black Indian rooftop water tank (Sintex) + staircase mumty
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 1.0, b.d + 0.5), roofTrimMat);
    parapet.position.y = b.h + 0.45;
    const mumty = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 4.2), roofTrimMat);
    mumty.position.set(-b.w * 0.22, b.h + 1.4, -b.d * 0.2);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.1, 10), waterTankMat);
    tank.position.set(b.w * 0.24, b.h + 1.5, b.d * 0.2);

    // Subtle glowing window band for night ambiance
    const nightBand = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.12, 1.2, b.d + 0.12), glowWindowMat);
    nightBand.position.y = b.h * 0.55;

    bGroup.add(mainMesh, parapet, mumty, tank, nightBand);
    group.add(bGroup);
    addCollider(b.x, b.z, b.w + 0.4, b.d + 0.4, b.h + 1);
  }

  // =========================================================================
  // 10. INSTANCED DELHI NEEM & ASHOKA TREES (Low Draw Calls for Android!)
  // =========================================================================
  const treePositions: Array<[number, number, number]> = [];
  // Avenue trees lining Kartavya Path, Central Axis, Ring Road & Parks
  for (let x = -170; x <= 170; x += 24) {
    if (Math.abs(x) < 58) continue;
    treePositions.push([x, -15, 1.0], [x, 15, 1.05]);
    if (Math.abs(x) > 95) {
      treePositions.push([x, 86, 0.95], [x, 114, 1.0]);
    }
  }
  for (let z = -195; z <= 195; z += 26) {
    if (Math.abs(z) < 58 || Math.abs(z + 165) < 62 || Math.abs(z - 100) < 18) continue;
    treePositions.push([-14, z, 0.95], [14, z, 1.05]);
  }
  // Park groves near Qutub Minar, India Gate lawns & CP Central Park
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    treePositions.push([Math.cos(a) * 44, 268 + Math.sin(a) * 44, 0.9 + (i % 3) * 0.15]);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    treePositions.push([Math.cos(a) * 23, -165 + Math.sin(a) * 23, 0.85 + (i % 2) * 0.15]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.46, 3.6, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.94 });
  const canopyGeo = new THREE.DodecahedronGeometry(2.7, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3b6e32, roughness: 0.86 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
  const canopyTopInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  treePositions.forEach(([tx, tz, sc], i) => {
    const s = sc * (0.88 + ((i * 19) % 25) * 0.01);
    dummy.position.set(tx, 1.8 * s, tz);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.6 * s, tz);
    dummy.scale.set(s * 1.05, s * 0.82, s * 1.05);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx + 0.5 * s, 5.7 * s, tz - 0.4 * s);
    dummy.scale.set(s * 0.72, s * 0.68, s * 0.72);
    dummy.updateMatrix();
    canopyTopInst.setMatrixAt(i, dummy.matrix);

    colorTmp.setHSL(0.29 + ((i % 7) - 3) * 0.012, 0.42, 0.28 + (i % 4) * 0.03);
    canopyInst.setColorAt(i, colorTmp);
    canopyTopInst.setColorAt(i, colorTmp);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  canopyTopInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  if (canopyTopInst.instanceColor) canopyTopInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  canopyTopInst.computeBoundingSphere();
  canopyInst.castShadow = !isSoftwareGl;
  group.add(trunkInst, canopyInst, canopyTopInst);

  // =========================================================================
  // 11. INSTANCED DELHI STREET LAMPS (Glow Warm Amber at Dusk & Night)
  // =========================================================================
  const lampSpots: Array<[number, number]> = [];
  for (let x = -210; x <= 210; x += 36) {
    if (Math.abs(x) > 54) lampSpots.push([x, -11.5], [x, 11.5]);
    if (Math.abs(x) > 95) lampSpots.push([x, 89], [x, 111]);
    lampSpots.push([x, -210], [x, 209]);
  }
  for (let z = -190; z <= 190; z += 36) {
    if (Math.abs(z) > 54 && Math.abs(z + 165) > 56 && Math.abs(z - 100) > 16) {
      lampSpots.push([-10.5, z], [10.5, z]);
    }
    lampSpots.push([-189, z], [169, z]);
  }

  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.2, 6);
  const bulbGeo = new THREE.SphereGeometry(0.36, 8, 6);
  const poleInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lampSpots.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMaterial, lampSpots.length);
  lampSpots.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 3.6, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 7.3, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  group.add(poleInst, bulbInst);

  // Metro animation state
  const metroPos: Vec2 = { x: metroX, z: -135 };
  let metroDir = 1;
  let metroWait = 0;

  const updateCityAnimations = (elapsed: number, dt: number) => {
    // Flicker Amar Jawan Jyoti eternal flame
    const flick = 0.85 + Math.sin(elapsed * 11.3) * 0.12 + Math.cos(elapsed * 19.7) * 0.08;
    flameMesh.scale.set(0.95 + (flick - 0.85) * 0.4, flick, 0.95);
    flameLight.intensity = 15 + flick * 6;

    // Gentle wind wave on Connaught Place tricolor flag
    flagGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.14;

    // Animate Delhi Metro smoothly gliding between Karol Bagh (-135) & South Delhi (+210)
    if (metroWait > 0) {
      metroWait -= dt;
    } else {
      const speed = 28;
      metroTrain.position.z += metroDir * speed * dt;
      // Pause briefly at Karol Bagh Station (-135) and Central Secretariat (+45)
      if (metroTrain.position.z > 225) {
        metroTrain.position.z = 225;
        metroDir = -1;
        metroWait = 2.0;
      } else if (metroTrain.position.z < -225) {
        metroTrain.position.z = -225;
        metroDir = 1;
        metroWait = 2.0;
      }
      metroPos.z = metroTrain.position.z;
    }
  };

  return {
    group,
    colliders,
    roadMaterials,
    lampBulbMaterial,
    windowGlowMaterials,
    flameLight,
    flameMesh,
    metroTrain,
    metroPos,
    updateCityAnimations,
  };
}
