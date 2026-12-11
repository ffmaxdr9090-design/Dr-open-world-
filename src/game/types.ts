export type TimeOfDay = 'sunset' | 'day' | 'night';

export type CameraMode = 'chase' | 'hood' | 'aerial';

export type RadioStation = 'off' | 'wave' | 'bass' | 'breeze';

export type VehicleKind =
  | 'supercar'
  | 'muscle'
  | 'police'
  | 'suv'
  | 'coupe'
  | 'hypercar'
  | 'sportbike'
  | 'offroad'
  | 'speedboat'
  | 'jetski';

export type WeaponId =
  | 'fists'
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'carbine'
  | 'gold_deagle'
  | 'sniper'
  | 'minigun';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  damage: number;
  fireRateSec: number;
  range: number;
  pellets: number;
  spread: number;
  automatic: boolean;
  price: number;
  desc: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Fists',
    damage: 25,
    fireRateSec: 0.42,
    range: 2.6,
    pellets: 1,
    spread: 0,
    automatic: false,
    price: 0,
    desc: 'Close-range street melee',
  },
  pistol: {
    id: 'pistol',
    name: '9mm Pistol',
    damage: 34,
    fireRateSec: 0.32,
    range: 65,
    pellets: 1,
    spread: 0.015,
    automatic: false,
    price: 0,
    desc: 'Reliable semi-auto sidearm',
  },
  smg: {
    id: 'smg',
    name: 'Micro SMG',
    damage: 20,
    fireRateSec: 0.1,
    range: 52,
    pellets: 1,
    spread: 0.055,
    automatic: true,
    price: 0,
    desc: 'High-RPM compact submachine gun',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Pump Shotgun',
    damage: 24,
    fireRateSec: 0.78,
    range: 34,
    pellets: 5,
    spread: 0.12,
    automatic: false,
    price: 0,
    desc: 'Devastating 5-pellet spread',
  },
  carbine: {
    id: 'carbine',
    name: 'Vice Carbine',
    damage: 38,
    fireRateSec: 0.16,
    range: 85,
    pellets: 1,
    spread: 0.02,
    automatic: true,
    price: 0,
    desc: 'Tactical automatic rifle',
  },
  gold_deagle: {
    id: 'gold_deagle',
    name: 'Gold Magnum .50',
    damage: 65,
    fireRateSec: 0.4,
    range: 78,
    pellets: 1,
    spread: 0.01,
    automatic: false,
    price: 650,
    desc: 'Heavy gold-plated hand cannon',
  },
  sniper: {
    id: 'sniper',
    name: 'Marksman Sniper',
    damage: 115,
    fireRateSec: 0.9,
    range: 145,
    pellets: 1,
    spread: 0.002,
    automatic: false,
    price: 1600,
    desc: 'Long-range 1-shot precision rifle',
  },
  minigun: {
    id: 'minigun',
    name: 'Vulcan Minigun',
    damage: 26,
    fireRateSec: 0.065,
    range: 82,
    pellets: 1,
    spread: 0.045,
    automatic: true,
    price: 3500,
    desc: '6-barrel rotary rapid-fire cannon',
  },
};

export const WEAPON_ORDER: WeaponId[] = [
  'fists',
  'pistol',
  'smg',
  'shotgun',
  'carbine',
  'gold_deagle',
  'sniper',
  'minigun',
];

export type OutfitId =
  | 'vice_coral'
  | 'miami_suit'
  | 'gold_vip'
  | 'cyber_neon'
  | 'tactical_ops'
  | 'tropical_cyan';

export interface OutfitDef {
  id: OutfitId;
  name: string;
  shirtHex: number;
  pantsHex: number;
  shoeHex: number;
  price: number;
  swatchCss: string;
}

export const OUTFITS: OutfitDef[] = [
  {
    id: 'vice_coral',
    name: 'Vice Coral Jacket',
    shirtHex: 0xf43f5e,
    pantsHex: 0x1e293b,
    shoeHex: 0xf8fafc,
    price: 0,
    swatchCss: '#f43f5e',
  },
  {
    id: 'miami_suit',
    name: 'Ocean White Suit',
    shirtHex: 0xf8fafc,
    pantsHex: 0xcbd5e1,
    shoeHex: 0x0f172a,
    price: 250,
    swatchCss: '#f8fafc',
  },
  {
    id: 'tropical_cyan',
    name: 'Palm Breeze Resort',
    shirtHex: 0x06b6d4,
    pantsHex: 0xd6c5a9,
    shoeHex: 0xf8fafc,
    price: 350,
    swatchCss: '#06b6d4',
  },
  {
    id: 'gold_vip',
    name: 'Gold Rush VIP',
    shirtHex: 0xf59e0b,
    pantsHex: 0x18181b,
    shoeHex: 0xfde047,
    price: 500,
    swatchCss: '#f59e0b',
  },
  {
    id: 'cyber_neon',
    name: 'Neon Midnight',
    shirtHex: 0x7c3aed,
    pantsHex: 0x0f172a,
    shoeHex: 0x22d3ee,
    price: 650,
    swatchCss: '#7c3aed',
  },
  {
    id: 'tactical_ops',
    name: 'Shadow Tactical',
    shirtHex: 0x1e293b,
    pantsHex: 0x334155,
    shoeHex: 0x090d16,
    price: 800,
    swatchCss: '#334155',
  },
];

export type ShopCategory = 'vehicle' | 'weapon' | 'clothes';

export interface ShopDef {
  id: string;
  name: string;
  category: ShopCategory;
  x: number;
  z: number;
  entranceX: number;
  entranceZ: number;
  rotY: number;
  accentHex: number;
  desc: string;
}

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  isBoat?: boolean;
  isBike?: boolean;
  maxSpeed: number;
  accel: number;
  reverseSpeed: number;
  turnRate: number;
  grip: number;
  driftGrip: number;
  halfWidth: number;
  halfLength: number;
  height: number;
  price: number;
}

export interface BuildingCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  district: string;
}

export interface RampCollider {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  length: number;
  height: number;
}

export interface CollectibleItem {
  id: string;
  x: number;
  z: number;
  value: number;
  collected: boolean;
}

export interface MissionDef {
  id: string;
  title: string;
  subtitle: string;
  reward: number;
  kind: 'time_trial' | 'heist' | 'delivery' | 'stunt';
  startX: number;
  startZ: number;
  waypoints: Array<{ x: number; z: number; label: string }>;
  timeLimitSec: number;
  wantedStarsOnStart: number;
}

export type ShipKind = 'cargo' | 'yacht' | 'cruise' | 'tanker' | 'coastguard' | 'trawler';

export interface MinimapEntity {
  x: number;
  z: number;
  rotY: number;
  kind:
    | 'vehicle'
    | 'police'
    | 'boat'
    | 'ship'
    | 'plane'
    | 'mission'
    | 'waypoint'
    | 'collectible'
    | 'shop'
    | 'police_station'
    | 'airport'
    | 'music'
    | 'christmas'
    | 'lift';
  isChasing?: boolean;
}

export interface HudSnapshot {
  cash: number;
  health: number;
  maxHealth: number;
  wantedLevel: number;
  wantedCooldownPct: number;
  wantedSecondsLeft: number;
  inVehicle: boolean;
  inBoat: boolean;
  inWater: boolean;
  onShipDeck: boolean;
  pilotingShip: boolean;
  vehicleName: string;
  speedKmh: number;
  gear: string;
  isDrifting: boolean;
  nearVehicleName: string | null;
  nearVehicleIsBoat: boolean;
  nearShipName: string | null;
  nearMissionTitle: string | null;
  nearBeggar: { id: string; grateful: boolean } | null;
  nearShop: ShopDef | null;
  nearLift: { id: string; label: string; atTop: boolean } | null;
  ridingLift: boolean;
  nearMusic: { title: string; volumePct: number } | null;
  isDancing: boolean;
  playerWooferTrack: number;
  playerWooferTitle: string | null;
  district: string;
  currentWeapon: WeaponId;
  ownedWeapons: WeaponId[];
  ownedVehicles: VehicleKind[];
  ownedOutfits: OutfitId[];
  currentOutfit: OutfitId;
  timeOfDayPhase: TimeOfDay;
  clockLabel: string;
  activeMission: {
    id: string;
    title: string;
    objective: string;
    timeLeftSec: number;
    stepIndex: number;
    totalSteps: number;
  } | null;
  toast: {
    text: string;
    subtext?: string;
    tone: 'neutral' | 'reward' | 'warning';
  } | null;
  stuntBonusText: string | null;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  minimapEntities: MinimapEntity[];
  missionsCompleted: number;
  bestDriftCash: number;
  wasted: boolean;
}

export interface SaveData {
  cash: number;
  missionsCompleted: number;
  bestDriftCash: number;
  collectedIds: string[];
  timeOfDay: TimeOfDay;
  radioStation: RadioStation;
  ownedWeapons?: WeaponId[];
  ownedVehicles?: VehicleKind[];
  ownedOutfits?: OutfitId[];
  currentOutfit?: OutfitId;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  supercar: {
    kind: 'supercar',
    name: 'Vapid Cheetah GT',
    maxSpeed: 56,
    accel: 34,
    reverseSpeed: 18,
    turnRate: 2.5,
    grip: 7.5,
    driftGrip: 2.1,
    halfWidth: 1.15,
    halfLength: 2.45,
    height: 1.25,
    price: 2200,
  },
  hypercar: {
    kind: 'hypercar',
    name: 'Pegassi Ignis Hyper',
    maxSpeed: 66,
    accel: 42,
    reverseSpeed: 20,
    turnRate: 2.75,
    grip: 8.2,
    driftGrip: 2.3,
    halfWidth: 1.18,
    halfLength: 2.48,
    height: 1.16,
    price: 4500,
  },
  sportbike: {
    kind: 'sportbike',
    name: 'Shitzu Hakuchou Moto',
    isBike: true,
    maxSpeed: 60,
    accel: 40,
    reverseSpeed: 10,
    turnRate: 3.1,
    grip: 8.5,
    driftGrip: 2.6,
    halfWidth: 0.56,
    halfLength: 1.28,
    height: 1.12,
    price: 1800,
  },
  offroad: {
    kind: 'offroad',
    name: 'Kamacho 4x4 Beast',
    maxSpeed: 47,
    accel: 31,
    reverseSpeed: 16,
    turnRate: 2.15,
    grip: 7.4,
    driftGrip: 2.4,
    halfWidth: 1.26,
    halfLength: 2.58,
    height: 1.88,
    price: 3200,
  },
  muscle: {
    kind: 'muscle',
    name: 'Bravado Gauntlet V8',
    maxSpeed: 49,
    accel: 30,
    reverseSpeed: 16,
    turnRate: 2.25,
    grip: 6.2,
    driftGrip: 1.75,
    halfWidth: 1.15,
    halfLength: 2.45,
    height: 1.38,
    price: 1400,
  },
  police: {
    kind: 'police',
    name: 'Leonida Interceptor',
    maxSpeed: 52,
    accel: 32,
    reverseSpeed: 18,
    turnRate: 2.45,
    grip: 7.2,
    driftGrip: 2.0,
    halfWidth: 1.12,
    halfLength: 2.4,
    height: 1.44,
    price: 2600,
  },
  suv: {
    kind: 'suv',
    name: 'Declasse Granger XL',
    maxSpeed: 42,
    accel: 24,
    reverseSpeed: 14,
    turnRate: 1.95,
    grip: 6.8,
    driftGrip: 2.4,
    halfWidth: 1.22,
    halfLength: 2.55,
    height: 1.72,
    price: 1600,
  },
  coupe: {
    kind: 'coupe',
    name: 'Karin Vice Coupe',
    maxSpeed: 46,
    accel: 28,
    reverseSpeed: 15,
    turnRate: 2.6,
    grip: 7.4,
    driftGrip: 2.0,
    halfWidth: 1.05,
    halfLength: 2.18,
    height: 1.35,
    price: 1100,
  },
  speedboat: {
    kind: 'speedboat',
    name: 'Pegassi Speeder Offshore',
    isBoat: true,
    maxSpeed: 48,
    accel: 26,
    reverseSpeed: 12,
    turnRate: 2.15,
    grip: 3.4,
    driftGrip: 1.6,
    halfWidth: 1.25,
    halfLength: 3.1,
    height: 1.45,
    price: 2800,
  },
  jetski: {
    kind: 'jetski',
    name: 'Speedophile Seashark',
    isBoat: true,
    maxSpeed: 44,
    accel: 32,
    reverseSpeed: 10,
    turnRate: 2.85,
    grip: 4.2,
    driftGrip: 1.9,
    halfWidth: 0.78,
    halfLength: 1.75,
    height: 1.1,
    price: 1500,
  },
};
