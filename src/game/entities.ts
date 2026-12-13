import * as THREE from 'three';
import type { AABBCollider, VehicleKind } from './types';
import { createIndianVehicle, type VehicleEntity } from './vehicles';
import { getGroundHeightAt, isPointBlocked, TRAFFIC_LOOPS, WORLD_HALF_SIZE } from './worldData';

export interface PlayerAvatar {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  x: number;
  y: number;
  z: number;
  vy: number;
  heading: number;
  walkCycle: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBuffer: number;
  speed: number;
}

export interface PedestrianAgent {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  x: number;
  z: number;
  anchorX: number;
  anchorZ: number;
  targetX: number;
  targetZ: number;
  heading: number;
  speed: number;
  phase: number;
  radius: number;
}

export function createPlayerAvatar(contactShadowTex: THREE.Texture, isSoftwareGl: boolean): PlayerAvatar {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68652, roughness: 0.72 });
  const kurtaMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.78 }); // Warm saffron/rust jacket
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.88 });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.45 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // Torso + stylish Nehru vest accent
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.28), kurtaMat);
  torso.position.y = 1.14;
  torso.castShadow = !isSoftwareGl;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.3), vestMat);
  vest.position.y = 1.19;
  bodyPivot.add(torso, vest);

  // Head + hair + sunglasses accent
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skinMat);
  head.position.y = 1.66;
  head.castShadow = !isSoftwareGl;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 1.69, -0.02);
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.08), shoeMat);
  shades.position.set(0, 1.67, 0.16);
  bodyPivot.add(head, hair, shades);

  // Pivoting Arms
  const makeArm = (side: number) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.31, 1.4, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), kurtaMat);
    upper.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), skinMat);
    hand.position.y = -0.48;
    piv.add(upper, hand);
    return piv;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Pivoting Legs
  const makeLeg = (side: number) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.13, 0.82, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.68, 0.18), jeansMat);
    leg.position.y = -0.34;
    leg.castShadow = !isSoftwareGl;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.28), shoeMat);
    shoe.position.set(0, -0.74, 0.04);
    piv.add(leg, shoe);
    return piv;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  return {
    group,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    x: 0,
    y: 0,
    z: 48,
    vy: 0,
    heading: Math.PI, // Facing North directly toward India Gate!
    walkCycle: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBuffer: 0,
    speed: 0,
  };
}

export function spawnFleetAndTraffic(
  scene: THREE.Scene,
  contactShadowTex: THREE.Texture,
  isSoftwareGl: boolean
): VehicleEntity[] {
  const vehicles: VehicleEntity[] = [];

  // 1. Hand-placed Parked Showcase Vehicles ready to drive near India Gate & major landmarks
  const parkedSpawns: Array<{ kind: VehicleKind; x: number; z: number; h: number; c: number }> = [
    // Right beside player spawn at India Gate Kartavya Path
    { kind: 'auto', x: 7.5, z: 46, h: Math.PI * 0.92, c: 0 },
    { kind: 'bike', x: -6.2, z: 46.5, h: Math.PI * 1.08, c: 1 },
    { kind: 'car', x: 14.5, z: 41, h: Math.PI * 0.78, c: 0 },
    { kind: 'bus', x: -17.5, z: 41, h: Math.PI * 1.18, c: 0 },
    // Connaught Place
    { kind: 'car', x: 18, z: -124, h: -Math.PI / 2, c: 2 },
    { kind: 'auto', x: -16, z: -124, h: Math.PI / 2, c: 0 },
    // Chandni Chowk / Red Fort
    { kind: 'auto', x: 138, z: -212, h: Math.PI / 2, c: 0 },
    { kind: 'bike', x: 232, z: -212, h: -Math.PI / 2, c: 0 },
    // Karol Bagh Metro
    { kind: 'car', x: -206, z: -135, h: 0, c: 3 },
    { kind: 'auto', x: -194, z: -148, h: Math.PI, c: 0 },
    // Qutub Minar
    { kind: 'bus', x: 24, z: 224, h: -Math.PI / 2, c: 1 },
    { kind: 'bike', x: -16, z: 226, h: 0, c: 2 },
  ];

  parkedSpawns.forEach((p, idx) => {
    const v = createIndianVehicle(`parked-${idx}`, p.kind, p.x, p.z, p.h, contactShadowTex, isSoftwareGl, p.c);
    v.y = getGroundHeightAt(p.x, p.z, 0);
    v.group.position.y = v.y;
    v.parked = true;
    v.isTrafficAI = false;
    scene.add(v.group);
    vehicles.push(v);
  });

  // 2. Active Autonomous Indian Traffic AI across all 6 road loops (Autos, Cars, Bikes, DTC Buses)
  const aiKinds: VehicleKind[] = ['auto', 'car', 'auto', 'bike', 'car', 'bus'];
  let aiCounter = 0;
  TRAFFIC_LOOPS.forEach((loop, loopIdx) => {
    const countPerLoop = loopIdx < 2 ? 5 : 4;
    for (let k = 0; k < countPerLoop; k++) {
      const wpIdx = Math.floor((k / countPerLoop) * loop.length) % loop.length;
      const nextWp = loop[(wpIdx + 1) % loop.length];
      const curWp = loop[wpIdx];
      const frac = ((k * 0.37) % 0.7) + 0.1;
      const sx = THREE.MathUtils.lerp(curWp.x, nextWp.x, frac);
      const sz = THREE.MathUtils.lerp(curWp.z, nextWp.z, frac);
      const heading = Math.atan2(nextWp.x - curWp.x, nextWp.z - curWp.z);
      const kind = aiKinds[aiCounter % aiKinds.length];
      const v = createIndianVehicle(
        `ai-${aiCounter}`,
        kind,
        sx,
        sz,
        heading,
        contactShadowTex,
        isSoftwareGl,
        aiCounter
      );
      v.isTrafficAI = true;
      v.parked = false;
      v.loopIndex = loopIdx;
      v.waypointIndex = (wpIdx + 1) % loop.length;
      v.aiTargetSpeed = v.spec.maxSpeed * (0.36 + (aiCounter % 4) * 0.06);
      v.y = getGroundHeightAt(sx, sz, 0);
      v.group.position.set(sx, v.y, sz);
      scene.add(v.group);
      vehicles.push(v);
      aiCounter++;
    }
  });

  return vehicles;
}

export function spawnDelhiPedestrians(scene: THREE.Scene, isSoftwareGl: boolean): PedestrianAgent[] {
  const agents: PedestrianAgent[] = [];
  const zones: Array<{ cx: number; cz: number; rad: number; count: number }> = [
    { cx: 0, cz: 32, rad: 22, count: 10 },        // India Gate plaza visitors
    { cx: 0, cz: -165, rad: 26, count: 10 },      // Connaught Place Central Park
    { cx: 145, cz: -209, rad: 42, count: 12 },    // Chandni Chowk Bazaar shoppers
    { cx: 240, cz: -220, rad: 18, count: 6 },     // Red Fort forecourt tourists
    { cx: -209, cz: -135, rad: 26, count: 8 },    // Karol Bagh Metro commuters
    { cx: 0, cz: 242, rad: 24, count: 8 },        // Qutub Minar complex
  ];

  const outfitColors = [0xd97706, 0xbe123c, 0x0f766e, 0x1d4ed8, 0x7c3aed, 0xe11d48, 0xf59e0b, 0x047857, 0xf8fafc];
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97a48, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.9 });

  const torsoGeo = new THREE.BoxGeometry(0.4, 0.58, 0.24);
  const headGeo = new THREE.SphereGeometry(0.15, 8, 6);
  const limbGeo = new THREE.BoxGeometry(0.12, 0.58, 0.13);

  let idx = 0;
  for (const z of zones) {
    for (let i = 0; i < z.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * z.rad;
      const px = z.cx + Math.cos(a) * r;
      const pz = z.cz + Math.sin(a) * r;

      const g = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({
        color: outfitColors[idx % outfitColors.length],
        roughness: 0.8,
      });

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 1.02;
      torso.castShadow = !isSoftwareGl;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.48;
      const hair = new THREE.Mesh(headGeo, hairMat);
      hair.scale.set(1.05, 0.6, 1.05);
      hair.position.set(0, 1.54, -0.02);

      const leftLeg = new THREE.Mesh(limbGeo, pantMat);
      leftLeg.position.set(-0.1, 0.44, 0);
      const rightLeg = new THREE.Mesh(limbGeo, pantMat);
      rightLeg.position.set(0.1, 0.44, 0);
      const leftArm = new THREE.Mesh(limbGeo, shirtMat);
      leftArm.scale.set(0.85, 0.78, 0.85);
      leftArm.position.set(-0.26, 1.02, 0);
      const rightArm = new THREE.Mesh(limbGeo, shirtMat);
      rightArm.scale.set(0.85, 0.78, 0.85);
      rightArm.position.set(0.26, 1.02, 0);

      g.add(torso, head, hair, leftLeg, rightLeg, leftArm, rightArm);
      g.position.set(px, 0, pz);
      scene.add(g);

      const ta = Math.random() * Math.PI * 2;
      agents.push({
        group: g,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        x: px,
        z: pz,
        anchorX: z.cx,
        anchorZ: z.cz,
        targetX: z.cx + Math.cos(ta) * z.rad,
        targetZ: z.cz + Math.sin(ta) * z.rad,
        heading: ta,
        speed: 1.45 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        radius: z.rad,
      });
      idx++;
    }
  }
  return agents;
}

export function updateTrafficAI(
  vehicles: VehicleEntity[],
  playerX: number,
  playerZ: number,
  dt: number,
  rainGripFactor: number
): void {
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.isTrafficAI || v.isPlayerDriven || v.parked) continue;

    const loop = TRAFFIC_LOOPS[v.loopIndex];
    const target = loop[v.waypointIndex];
    const dx = target.x - v.x;
    const dz = target.z - v.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 6.5) {
      v.waypointIndex = (v.waypointIndex + 1) % loop.length;
    }

    const desiredHeading = Math.atan2(dx, dz);
    let diff = desiredHeading - v.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    v.heading += THREE.MathUtils.clamp(diff, -v.spec.turnRate * dt, v.spec.turnRate * dt);

    // Look ahead for obstacles (player or another vehicle) to yield realistically
    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    let blocked = false;

    const pDx = playerX - v.x;
    const pDz = playerZ - v.z;
    const pDist = Math.hypot(pDx, pDz);
    if (pDist < v.spec.radius + 7.5 && pDx * fwdX + pDz * fwdZ > 1.0) {
      blocked = true;
    }

    if (!blocked) {
      for (let j = 0; j < vehicles.length; j++) {
        if (i === j) continue;
        const other = vehicles[j];
        const oDx = other.x - v.x;
        const oDz = other.z - v.z;
        const oDistSq = oDx * oDx + oDz * oDz;
        const safeDist = v.spec.radius + other.spec.radius + 5.8;
        if (oDistSq < safeDist * safeDist) {
          const dot = oDx * fwdX + oDz * fwdZ;
          const side = Math.abs(oDx * fwdZ - oDz * fwdX);
          if (dot > 0.5 && side < (v.spec.width + other.spec.width) * 0.65) {
            blocked = true;
            break;
          }
        }
      }
    }

    const targetSpd = blocked ? 0 : v.aiTargetSpeed * (0.85 + 0.15 * rainGripFactor);
    const rate = blocked ? 14 : 4.5;
    v.speed = THREE.MathUtils.damp(v.speed, targetSpd, rate, dt);

    v.x += fwdX * v.speed * dt;
    v.z += fwdZ * v.speed * dt;
    v.y = getGroundHeightAt(v.x, v.z, v.y);

    // Tilt chassis smoothly on flyover incline
    const aheadY = getGroundHeightAt(v.x + fwdX * 2.5, v.z + fwdZ * 2.5, v.y);
    const pitch = Math.atan2(v.y - aheadY, 2.5);

    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.y = v.heading;
    v.bodyGroup.rotation.x = THREE.MathUtils.damp(v.bodyGroup.rotation.x, pitch, 8, dt);

    const spin = v.speed * dt * 2.6;
    for (const w of v.wheels) {
      w.rotation.x += spin;
    }
  }
}

export function updatePedestrians(
  peds: PedestrianAgent[],
  playerX: number,
  playerZ: number,
  colliders: AABBCollider[],
  dt: number
): void {
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    const dx = p.targetX - p.x;
    const dz = p.targetZ - p.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 1.8) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * p.radius;
      p.targetX = THREE.MathUtils.clamp(p.anchorX + Math.cos(a) * r, -WORLD_HALF_SIZE + 20, WORLD_HALF_SIZE - 20);
      p.targetZ = THREE.MathUtils.clamp(p.anchorZ + Math.sin(a) * r, -WORLD_HALF_SIZE + 20, WORLD_HALF_SIZE - 20);
    }

    // Gently step aside if player approaches closely
    const px = p.x - playerX;
    const pz = p.z - playerZ;
    const pDist = Math.hypot(px, pz);
    let moveX = dist > 0.01 ? dx / dist : 0;
    let moveZ = dist > 0.01 ? dz / dist : 0;
    let spd = p.speed;

    if (pDist < 4.2 && pDist > 0.05) {
      moveX = px / pDist;
      moveZ = pz / pDist;
      spd = p.speed * 1.45;
    }

    const nx = p.x + moveX * spd * dt;
    const nz = p.z + moveZ * spd * dt;
    if (!isPointBlocked(nx, nz, 0, 0.55, colliders)) {
      p.x = nx;
      p.z = nz;
    } else {
      p.targetX = p.anchorX;
      p.targetZ = p.anchorZ;
    }

    const desiredH = Math.atan2(moveX, moveZ);
    let diff = desiredH - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.heading += diff * Math.min(1, dt * 6);

    p.phase += dt * spd * 4.2;
    const swing = Math.sin(p.phase) * 0.52;
    p.leftLeg.rotation.x = swing;
    p.rightLeg.rotation.x = -swing;
    p.leftArm.rotation.x = -swing * 0.7;
    p.rightArm.rotation.x = swing * 0.7;

    p.group.position.set(p.x, 0, p.z);
    p.group.rotation.y = p.heading;
  }
}
