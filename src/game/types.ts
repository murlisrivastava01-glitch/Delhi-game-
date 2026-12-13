export type GameScreen = 'title' | 'playing' | 'paused';

export type WeatherType = 'clear' | 'haze' | 'rain' | 'storm';

export type QualityPreset = 'high' | 'balanced' | 'android';

export type VehicleKind = 'auto' | 'car' | 'bike' | 'bus';

export interface Vec2 {
  x: number;
  z: number;
}

export interface LandmarkInfo {
  id: string;
  name: string;
  shortName: string;
  hindiTag: string;
  x: number;
  z: number;
  radius: number;
  accentColor: string;
  description: string;
}

export interface MissionDef {
  id: string;
  title: string;
  subtitle: string;
  fromLandmarkId: string;
  toLandmarkId: string;
  targetX: number;
  targetZ: number;
  reward: number;
  timeLimit: number;
  recommendedVehicle: VehicleKind | 'any';
  pickupX?: number;
  pickupZ?: number;
}

export interface ActiveMissionState {
  mission: MissionDef;
  stage: 'pickup' | 'dropoff';
  timeRemaining: number;
  distanceToTarget: number;
}

export interface MinimapVehicleDot {
  x: number;
  z: number;
  kind: VehicleKind;
  isParked: boolean;
}

export interface HudSnapshot {
  screen: GameScreen;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerHeading: number;
  speedKmh: number;
  isOnFoot: boolean;
  vehicleKind: VehicleKind | null;
  vehicleName: string | null;
  nearbyVehicleName: string | null;
  nearbyVehicleKind: VehicleKind | null;
  currentDistrict: string;
  timeOfDay: number; // 0..24
  weather: WeatherType;
  rupees: number;
  missionsCompleted: number;
  activeMission: ActiveMissionState | null;
  gpsTarget: { x: number; z: number; label: string } | null;
  gpsDistance: number | null;
  bannerMessage: string | null;
  bannerTone: 'info' | 'success' | 'warning';
  minimapVehicles: MinimapVehicleDot[];
  metroPos: Vec2;
  fps: number;
  quality: QualityPreset;
  muted: boolean;
  isTouchDevice: boolean;
}

export interface InputState {
  forward: number; // -1..1
  right: number; // -1..1
  sprint: boolean;
  brake: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  hornHeld: boolean;
  cameraYawDelta: number;
  cameraPitchDelta: number;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}
