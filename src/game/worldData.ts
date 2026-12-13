import type { AABBCollider, LandmarkInfo, MissionDef, Vec2 } from './types';

export const WORLD_HALF_SIZE = 340;

export const LANDMARKS: LandmarkInfo[] = [
  {
    id: 'india-gate',
    name: 'India Gate',
    shortName: 'India Gate',
    hindiTag: 'Kartavya Path',
    x: 0,
    z: 0,
    radius: 62,
    accentColor: '#f59e0b',
    description: '42m war memorial arch & Amar Jawan Jyoti on Kartavya Path.',
  },
  {
    id: 'connaught-place',
    name: 'Connaught Place',
    shortName: 'Connaught Pl.',
    hindiTag: 'Rajiv Chowk',
    x: 0,
    z: -165,
    radius: 58,
    accentColor: '#38bdf8',
    description: 'Iconic white Georgian colonnade inner circle & Central Park.',
  },
  {
    id: 'chandni-chowk',
    name: 'Chandni Chowk',
    shortName: 'Chandni Chowk',
    hindiTag: 'Old Delhi Bazaar',
    x: 150,
    z: -220,
    radius: 55,
    accentColor: '#f43f5e',
    description: 'Bustling heritage spice, silk, and street-food market avenue.',
  },
  {
    id: 'red-fort',
    name: 'Red Fort',
    shortName: 'Red Fort',
    hindiTag: 'Lal Qila',
    x: 268,
    z: -220,
    radius: 64,
    accentColor: '#dc2626',
    description: 'Mughal red sandstone fortress & grand Lahori Gate.',
  },
  {
    id: 'karol-bagh',
    name: 'Karol Bagh',
    shortName: 'Karol Bagh',
    hindiTag: 'Metro & Market',
    x: -200,
    z: -135,
    radius: 58,
    accentColor: '#a855f7',
    description: 'Bustling shopping district beneath the Blue Line Delhi Metro.',
  },
  {
    id: 'qutub-minar',
    name: 'Qutub Minar',
    shortName: 'Qutub Minar',
    hindiTag: 'Mehrauli Heritage',
    x: 0,
    z: 268,
    radius: 64,
    accentColor: '#ea580c',
    description: 'Towering fluted red sandstone & marble minaret complex.',
  },
];

export const ROAD_SEGMENTS: Array<{ x1: number; z1: number; x2: number; z2: number; width: number }> = [
  // East-West avenues
  { x1: -220, z1: -220, x2: 244, z2: -220, width: 16 }, // Chandni Chowk / Lal Qila Rd
  { x1: -240, z1: -165, x2: 180, z2: -165, width: 14 }, // Connaught Place / Karol Bagh Rd
  { x1: -240, z1: 0, x2: 240, z2: 0, width: 18 },       // Kartavya Path Grand Boulevard
  { x1: -240, z1: 100, x2: 240, z2: 100, width: 16 },   // Ring Road & Elevated Flyover
  { x1: -210, z1: 220, x2: 190, z2: 220, width: 16 },   // Mehrauli / Qutub Road
  // North-South avenues
  { x1: -200, z1: -230, x2: -200, z2: 230, width: 16 }, // Karol Bagh Main Road
  { x1: 0, z1: -230, x2: 0, z2: 230, width: 16 },       // Central Axis (Janpath / Aurobindo)
  { x1: 180, z1: -230, x2: 180, z2: 230, width: 16 },   // Ring Road East / Daryaganj
];

export const TRAFFIC_LOOPS: Vec2[][] = [
  // Loop 1: Outer Perimeter clockwise
  [
    { x: -196, z: -216 },
    { x: 176, z: -216 },
    { x: 176, z: 216 },
    { x: -196, z: 216 },
  ],
  // Loop 2: Outer Perimeter counter-clockwise (opposite lane)
  [
    { x: -204, z: 224 },
    { x: 184, z: 224 },
    { x: 184, z: -224 },
    { x: -204, z: -224 },
  ],
  // Loop 3: Inner South-West loop (uses Ring Road Flyover!)
  [
    { x: -196, z: 4 },
    { x: -56, z: 4 },
    { x: -56, z: 96 },
    { x: 176, z: 96 },
    { x: 176, z: 216 },
    { x: -196, z: 216 },
  ],
  // Loop 4: Ring Road Flyover straight east-west shuttle loop
  [
    { x: -196, z: 104 },
    { x: 176, z: 104 },
    { x: 176, z: 4 },
    { x: 52, z: 4 },
    { x: 40, z: 36 },
    { x: 4, z: 48 },
    { x: 4, z: 216 },
    { x: -196, z: 216 },
  ],
  // Loop 5: Central North — Connaught Place & Chandni Chowk loop
  [
    { x: -196, z: -161 },
    { x: -54, z: -161 },
    { x: -48, z: -120 },
    { x: 4, z: -112 },
    { x: 4, z: -50 },
    { x: 46, z: -30 },
    { x: 52, z: -4 },
    { x: 176, z: -4 },
    { x: 176, z: -216 },
    { x: -196, z: -216 },
  ],
  // Loop 6: Central South Axis (drives underneath the flyover!)
  [
    { x: -4, z: 54 },
    { x: -4, z: 216 },
    { x: 176, z: 216 },
    { x: 176, z: -4 },
    { x: 54, z: -4 },
    { x: 36, z: 38 },
  ],
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'cp-express',
    title: 'Connaught Place Auto Express',
    subtitle: 'Pick up a commuter at India Gate and drop them at Connaught Place Inner Circle.',
    fromLandmarkId: 'india-gate',
    toLandmarkId: 'connaught-place',
    pickupX: 18,
    pickupZ: 46,
    targetX: 0,
    targetZ: -120,
    reward: 450,
    timeLimit: 75,
    recommendedVehicle: 'auto',
  },
  {
    id: 'chandni-spices',
    title: 'Chandni Chowk Spice Rush',
    subtitle: 'Deliver fresh Old Delhi spices from Connaught Place to Chandni Chowk Bazaar.',
    fromLandmarkId: 'connaught-place',
    toLandmarkId: 'chandni-chowk',
    pickupX: 46,
    pickupZ: -165,
    targetX: 150,
    targetZ: -218,
    reward: 650,
    timeLimit: 85,
    recommendedVehicle: 'bike',
  },
  {
    id: 'red-fort-heritage',
    title: 'Lal Qila Sunset Courier',
    subtitle: 'Rush festival lanterns from Chandni Chowk straight to the Red Fort Lahori Gate.',
    fromLandmarkId: 'chandni-chowk',
    toLandmarkId: 'red-fort',
    pickupX: 130,
    pickupZ: -220,
    targetX: 236,
    targetZ: -220,
    reward: 500,
    timeLimit: 65,
    recommendedVehicle: 'auto',
  },
  {
    id: 'karol-bagh-metro',
    title: 'Karol Bagh Metro Feeder',
    subtitle: 'Race across Central Delhi to meet the Blue Line train at Karol Bagh Station.',
    fromLandmarkId: 'red-fort',
    toLandmarkId: 'karol-bagh',
    pickupX: 180,
    pickupZ: -165,
    targetX: -196,
    targetZ: -135,
    reward: 850,
    timeLimit: 95,
    recommendedVehicle: 'car',
  },
  {
    id: 'qutub-flyover-run',
    title: 'Qutub Minar Flyover Sprint',
    subtitle: 'Take the Ring Road Flyover and reach Qutub Minar Complex in Mehrauli.',
    fromLandmarkId: 'karol-bagh',
    toLandmarkId: 'qutub-minar',
    pickupX: -196,
    pickupZ: 100,
    targetX: 0,
    targetZ: 222,
    reward: 1100,
    timeLimit: 105,
    recommendedVehicle: 'bus',
  },
];

// Flyover dimensions: runs along z = 100, x from -92 to +92, deck width 13m (z: 93.5..106.5)
export const FLYOVER_Z = 100;
export const FLYOVER_HALF_W = 6.6;
export const FLYOVER_DECK_Y = 6.4;
export const FLYOVER_RAMP_START = 92;
export const FLYOVER_FLAT_HALF = 38;

/**
 * Computes exact ground height at (x, z), accounting for the elevated Ring Road Flyover.
 * Passing `currentY` lets entities travelling along x=0 drive smoothly UNDER the flyover
 * while entities ascending the west/east ramps drive UP AND OVER the deck.
 */
export function getGroundHeightAt(x: number, z: number, currentY = 0): number {
  const dz = Math.abs(z - FLYOVER_Z);
  if (dz <= FLYOVER_HALF_W) {
    const ax = Math.abs(x);
    if (ax <= FLYOVER_RAMP_START) {
      let flyoverY = 0;
      if (ax <= FLYOVER_FLAT_HALF) {
        flyoverY = FLYOVER_DECK_Y;
      } else {
        const t = 1 - (ax - FLYOVER_FLAT_HALF) / (FLYOVER_RAMP_START - FLYOVER_FLAT_HALF);
        // Smoothstep ramp profile
        flyoverY = FLYOVER_DECK_Y * (t * t * (3 - 2 * t));
      }
      // If entity is near ramp entry or already elevated enough to be on the deck, snap to flyover
      if (ax > FLYOVER_FLAT_HALF + 6 || currentY >= flyoverY - 2.2) {
        return flyoverY;
      }
    }
  }
  return 0;
}

export function getDistrictAt(x: number, z: number): string {
  let closest = 'Central New Delhi';
  let minD = 95;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < Math.max(lm.radius + 25, minD)) {
      minD = d;
      closest = lm.name;
    }
  }
  if (closest !== 'Central New Delhi') return closest;
  if (z > 80 && z < 120 && Math.abs(x) < 110) return 'Ring Road Flyover';
  if (z > 120 && x > 50) return 'South Extension';
  if (z > 120 && x < -50) return 'Hauz Khas & Green Park';
  if (x < -120 && z < -30) return 'Karol Bagh';
  if (x > 90 && z < -120) return 'Old Delhi';
  return 'Lutyens Delhi';
}

export function isPointBlocked(x: number, z: number, y: number, radius: number, colliders: AABBCollider[]): AABBCollider | null {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (y > c.maxY - 0.2) continue;
    if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
      return c;
    }
  }
  return null;
}
