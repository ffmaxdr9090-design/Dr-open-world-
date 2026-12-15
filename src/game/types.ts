export type TimeOfDay = 'sunset' | 'day' | 'night';

export type CameraMode = 'chase' | 'orbit360' | 'hood' | 'aerial' | 'sky';

export type RadioStation = 'off' | 'wave' | 'bass' | 'breeze';

export type GangId = 'player' | 'vipers' | 'syndicate' | 'jackals' | 'skulls' | 'yakuza';

export type VehicleKind =
  | 'supercar'
  | 'muscle'
  | 'police'
  | 'taxi'
  | 'suv'
  | 'coupe'
  | 'hypercar'
  | 'reno_mecha'
  | 'angel_wing'
  | 'sportbike'
  | 'offroad'
  | 'tank'
  | 'chopper'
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
  | 'shadow_cloak'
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
    id: 'shadow_cloak',
    name: 'Shadow Cloak (Hero)',
    shirtHex: 0x18181b,
    pantsHex: 0x0f172a,
    shoeHex: 0x090d16,
    price: 0,
    swatchCss: '#18181b',
  },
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
  isTank?: boolean;
  isHeli?: boolean;
  hp: number;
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
  minY?: number;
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

export type ChairStyle = 'bench' | 'cafe' | 'valentine';

export interface ChairDef {
  id: string;
  x: number;
  z: number;
  rotY: number;
  seatY: number;
  style: ChairStyle;
}

export type JobKind = 'delivery' | 'taxi' | 'boat_ferry';

export interface ActiveJobState {
  kind: JobKind;
  title: string;
  stage: 'pickup' | 'dropoff';
  objective: string;
  reward: number;
  targetX: number;
  targetZ: number;
  passengerCount: number;
}

export interface ActiveDeliveryOrder {
  weaponId: WeaponId;
  weaponName: string;
  stage: 'inbound' | 'dropping' | 'landed';
  etaSec: number;
}

export interface OuterIslandDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  peakHeight: number;
  hasDock: boolean;
  dockX: number;
  dockZ: number;
}

export interface ShowroomSlotItem {
  slotIndex: number;
  kind: VehicleKind;
  name: string;
  price: number;
  colorHex: number;
}

export interface NpcJobOffer {
  npcId: string;
  kind: JobKind;
  title: string;
  subtitle: string;
  reward: number;
  targetX: number;
  targetZ: number;
  targetLabel: string;
}

export type HeroPowerId =
  | 'none'
  | 'spiderman'
  | 'superman'
  | 'hulk'
  | 'ironman'
  | 'strange';

export interface HeroPowerSpec {
  id: Exclude<HeroPowerId, 'none'>;
  name: string;
  tagline: string;
  moveDesc: string;
  powerDesc: string;
  price: number;
  canFly: boolean;
  accentCss: string;
  accentHex: number;
}

export const HERO_POWERS: HeroPowerSpec[] = [
  {
    id: 'spiderman',
    name: 'Spider-Man',
    tagline: 'Web-Swinger & Agile Wall-Crawler',
    moveDesc: 'High Acrobat Jump & Web-Zip Boost',
    powerDesc: 'Web-Shot Snare & High-Speed Web Zip',
    price: 3500,
    canFly: false,
    accentCss: '#ef4444',
    accentHex: 0xef4444,
  },
  {
    id: 'hulk',
    name: 'Hulk',
    tagline: 'Gamma Giant · Super Strength',
    moveDesc: 'Massive Gamma Super-Leap',
    powerDesc: 'Earthquake Ground Smash Shockwave',
    price: 5500,
    canFly: false,
    accentCss: '#22c55e',
    accentHex: 0x22c55e,
  },
  {
    id: 'ironman',
    name: 'Iron Man',
    tagline: 'Mark-L Arc Reactor Flight Armor',
    moveDesc: 'Repulsor Jet Flight up to Sky Planet',
    powerDesc: 'Twin Cyan Repulsor Plasma Blasts',
    price: 7500,
    canFly: true,
    accentCss: '#38bdf8',
    accentHex: 0x38bdf8,
  },
  {
    id: 'superman',
    name: 'Superman',
    tagline: 'Man of Steel · Supersonic Sky Hero',
    moveDesc: 'Supersonic 3D Flight up to Sky Planet',
    powerDesc: 'Twin Crimson Heat Vision Lasers',
    price: 8000,
    canFly: true,
    accentCss: '#dc2626',
    accentHex: 0xdc2626,
  },
  {
    id: 'strange',
    name: 'Doctor Strange',
    tagline: 'Sorcerer Supreme · Mystic Shields',
    moveDesc: 'Cloak Levitation Flight + Shield (-40% DMG)',
    powerDesc: 'Eldritch Mandala Magic Bolts',
    price: 9000,
    canFly: true,
    accentCss: '#f59e0b',
    accentHex: 0xf59e0b,
  },
];

export interface MinimapEntity {
  x: number;
  z: number;
  rotY: number;
  kind:
    | 'vehicle'
    | 'police'
    | 'boat'
    | 'tank'
    | 'ship'
    | 'plane'
    | 'ufo'
    | 'heli'
    | 'gang_heli'
    | 'monster'
    | 'witness'
    | 'school'
    | 'drop'
    | 'job_target'
    | 'job_npc'
    | 'showroom'
    | 'gang_enemy'
    | 'gang_ally'
    | 'mission'
    | 'waypoint'
    | 'collectible'
    | 'shop'
    | 'police_station'
    | 'airport'
    | 'music'
    | 'christmas'
    | 'valentine'
    | 'lift'
    | 'sky_planet'
    | 'abductor';
  isChasing?: boolean;
  gangColor?: string;
}

export interface ActiveMonsterHud {
  name: string;
  kind: 'water' | 'sky';
  hp: number;
  maxHp: number;
  timeLeftSec: number;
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
  inTank: boolean;
  inHeli: boolean;
  vehicleHp: number;
  vehicleMaxHp: number;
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
  nearChair: boolean;
  isSitting: boolean;
  nearMusic: { title: string; volumePct: number } | null;
  isDancing: boolean;
  playerWooferTrack: number;
  playerWooferTitle: string | null;
  canFish: boolean;
  isFishing: boolean;
  fishingProgress: number;
  activeJob: ActiveJobState | null;
  boatPassengerCount: number;
  shipPassengerCount: number;
  taxiMode: boolean;
  taxiPassengerCount: number;
  isBegging: boolean;
  mayorSupport: number;
  isMayor: boolean;
  mayorSecondsLeft: number;
  playerGangCount: number;
  nearRecruitNpc: { id: string; label: string } | null;
  nearRivalGang: { gangId: GangId; gangName: string; count: number; colorCss: string } | null;
  activeGangWar: { rivalName: string; remainingEnemies: number; totalEnemies: number } | null;
  activeWitnessCount: number;
  activeMonster: ActiveMonsterHud | null;
  schoolGraduates: number;
  nearCampaignNpc: { id: string; label: string } | null;
  nearJobOffer: NpcJobOffer | null;
  nearShowroom: boolean;
  showroomOpen: boolean;
  showroomSlots: ShowroomSlotItem[];
  showroomSalesCount: number;
  activeGunDrop: ActiveDeliveryOrder | null;
  ownedHeroPowers: HeroPowerId[];
  equippedHeroPower: HeroPowerId;
  isFlyingHero: boolean;
  inSkyPlanet: boolean;
  abductionTimerSec: number;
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
  ownedHeroPowers?: HeroPowerId[];
  equippedHeroPower?: HeroPowerId;
  mayorSupport?: number;
  isMayor?: boolean;
  mayorTimeLeft?: number;
  showroomOpen?: boolean;
  showroomSalesCount?: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  supercar: {
    kind: 'supercar',
    name: 'Zeus Arwen GT',
    hp: 100,
    maxSpeed: 58,
    accel: 36,
    reverseSpeed: 18,
    turnRate: 2.6,
    grip: 7.8,
    driftGrip: 2.1,
    halfWidth: 1.16,
    halfLength: 2.48,
    height: 1.24,
    price: 2200,
  },
  hypercar: {
    kind: 'hypercar',
    name: 'Bao Cyber Prism',
    hp: 100,
    maxSpeed: 67,
    accel: 43,
    reverseSpeed: 20,
    turnRate: 2.8,
    grip: 8.4,
    driftGrip: 2.3,
    halfWidth: 1.2,
    halfLength: 2.52,
    height: 1.18,
    price: 4500,
  },
  reno_mecha: {
    kind: 'reno_mecha',
    name: 'Reno XQ2020 Mecha',
    hp: 100,
    maxSpeed: 65,
    accel: 42,
    reverseSpeed: 20,
    turnRate: 2.75,
    grip: 8.3,
    driftGrip: 2.2,
    halfWidth: 1.2,
    halfLength: 2.5,
    height: 1.18,
    price: 4800,
  },
  angel_wing: {
    kind: 'angel_wing',
    name: 'Angel Wing Speedster',
    hp: 100,
    maxSpeed: 64,
    accel: 41,
    reverseSpeed: 19,
    turnRate: 2.85,
    grip: 8.5,
    driftGrip: 2.2,
    halfWidth: 1.18,
    halfLength: 2.48,
    height: 1.2,
    price: 4200,
  },
  sportbike: {
    kind: 'sportbike',
    name: 'Emerald Lion Cyberbike',
    isBike: true,
    hp: 100,
    maxSpeed: 61,
    accel: 41,
    reverseSpeed: 10,
    turnRate: 3.15,
    grip: 8.6,
    driftGrip: 2.6,
    halfWidth: 0.56,
    halfLength: 1.32,
    height: 1.12,
    price: 1800,
  },
  offroad: {
    kind: 'offroad',
    name: 'Shadow Panther 4x4',
    hp: 100,
    maxSpeed: 50,
    accel: 34,
    reverseSpeed: 16,
    turnRate: 2.25,
    grip: 7.6,
    driftGrip: 2.4,
    halfWidth: 1.3,
    halfLength: 2.58,
    height: 1.78,
    price: 3200,
  },
  muscle: {
    kind: 'muscle',
    name: 'Inferno Bat GT',
    hp: 100,
    maxSpeed: 55,
    accel: 35,
    reverseSpeed: 17,
    turnRate: 2.45,
    grip: 6.9,
    driftGrip: 1.85,
    halfWidth: 1.18,
    halfLength: 2.48,
    height: 1.24,
    price: 2900,
  },
  police: {
    kind: 'police',
    name: 'Leonida Interceptor',
    hp: 100,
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
  taxi: {
    kind: 'taxi',
    name: 'Vice Yellow Cab',
    hp: 100,
    maxSpeed: 48,
    accel: 29,
    reverseSpeed: 16,
    turnRate: 2.5,
    grip: 7.4,
    driftGrip: 2.1,
    halfWidth: 1.08,
    halfLength: 2.32,
    height: 1.48,
    price: 1350,
  },
  suv: {
    kind: 'suv',
    name: 'Seraph Imperial GT',
    hp: 100,
    maxSpeed: 52,
    accel: 31,
    reverseSpeed: 16,
    turnRate: 2.25,
    grip: 7.4,
    driftGrip: 2.2,
    halfWidth: 1.2,
    halfLength: 2.52,
    height: 1.48,
    price: 2750,
  },
  coupe: {
    kind: 'coupe',
    name: 'Dark Volt Cyber Coupe',
    hp: 100,
    maxSpeed: 54,
    accel: 33,
    reverseSpeed: 16,
    turnRate: 2.65,
    grip: 7.8,
    driftGrip: 2.0,
    halfWidth: 1.1,
    halfLength: 2.34,
    height: 1.22,
    price: 2100,
  },
  tank: {
    kind: 'tank',
    name: 'Rhino Heavy Tank',
    isTank: true,
    hp: 1500,
    maxSpeed: 31,
    accel: 22,
    reverseSpeed: 14,
    turnRate: 1.8,
    grip: 8.8,
    driftGrip: 4.5,
    halfWidth: 1.72,
    halfLength: 3.1,
    height: 2.35,
    price: 9500,
  },
  chopper: {
    kind: 'chopper',
    name: 'Valkyrie Sky Chopper',
    isHeli: true,
    hp: 500,
    maxSpeed: 54,
    accel: 34,
    reverseSpeed: 22,
    turnRate: 2.35,
    grip: 5.2,
    driftGrip: 3.2,
    halfWidth: 1.45,
    halfLength: 3.3,
    height: 2.6,
    price: 8500,
  },
  speedboat: {
    kind: 'speedboat',
    name: 'Pegassi Speeder Offshore',
    isBoat: true,
    hp: 100,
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
    hp: 100,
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
