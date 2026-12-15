import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine, STREET_SONGS, type SpatialSourceState } from './audio';
import {
  buildAirplaneMesh,
  buildAnimalMesh,
  buildBeggarPropsMesh,
  buildBheriyanAbductorMesh,
  buildBirdFlockMesh,
  buildBoomboxPropsMesh,
  buildCharacterMesh,
  buildChopperVehicleMesh,
  buildDeliveryHelicopterMesh,
  buildFishingRodRig,
  buildLargeShipMesh,
  buildMonsterMesh,
  buildUfoMesh,
  buildVehicleMesh,
  buildWeaponDropCrateMesh,
  type AirplaneRig,
  type AnimalRig,
  type BheriyanAbductorRig,
  type BirdFlockRig,
  type BoomboxRig,
  type CharacterRig,
  type DeliveryHeliRig,
  type FishingRodRig,
  type LargeShipRig,
  type MonsterRig,
  type UfoRig,
  type VehicleRig,
  type WeaponDropCrateRig,
} from './models';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import {
  HERO_POWERS,
  OUTFITS,
  VEHICLE_SPECS,
  WEAPONS,
  WEAPON_ORDER,
  type ActiveDeliveryOrder,
  type ActiveJobState,
  type ActiveMonsterHud,
  type CameraMode,
  type ChairDef,
  type GangId,
  type HeroPowerId,
  type HudSnapshot,
  type JobKind,
  type MinimapEntity,
  type MissionDef,
  type NpcJobOffer,
  type OutfitId,
  type RadioStation,
  type SaveData,
  type ShipKind,
  type ShopDef,
  type ShowroomSlotItem,
  type TimeOfDay,
  type VehicleKind,
  type WeaponId,
} from './types';
import {
  AIRPORT_BOUNDS,
  buildViceWorld,
  ISLAND_CENTER_X,
  ISLAND_CENTER_Z,
  islandTerrainHeightAt,
  MISSIONS,
  OUTER_ISLAND_PIERS,
  OUTER_ISLANDS,
  PIERS,
  PLAYER_HOME_POS,
  PLAYER_SHOWROOM_POS,
  POLICE_STATION_POS,
  ROAD_XS,
  ROAD_ZS,
  SCHOOL_POS,
  SHOPS,
  SKY_PLANET_POS,
  skyPlanetHeightAt,
  VALENTINE_PLAZA_POS,
  WATER_LEVEL,
  waveHeightAt,
  WORLD_PLAY_BOUND,
  type ElevatorDef,
  type WorldBuildResult,
} from './world';

const STORAGE_KEY = 'vice_horizon_save_v1';
const DAY_NIGHT_FULL_CYCLE_SEC = 600; // 300s (5 min) day + 300s (5 min) night

// Pre-allocated math & color helpers for zero-GC render loop
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _moonDir = new THREE.Vector3();
const _birdDummy = new THREE.Object3D();
const _birdWingDummy = new THREE.Object3D();
const _skyTop = new THREE.Color();
const _skyHoriz = new THREE.Color();
const _sunCol = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _sunLightCol = new THREE.Color();
const _rimCol = new THREE.Color();
const _oceanCol = new THREE.Color();

const C_DAWN_TOP = new THREE.Color(0x3a5f96);
const C_DAWN_HORIZ = new THREE.Color(0xf49d7d);
const C_DAY_TOP = new THREE.Color(0x2878c8);
const C_DAY_HORIZ = new THREE.Color(0x9bd6f5);
const C_SUNSET_TOP = new THREE.Color(0x383e75);
const C_SUNSET_HORIZ = new THREE.Color(0xe67f68);
const C_NIGHT_TOP = new THREE.Color(0x050914);
const C_NIGHT_HORIZ = new THREE.Color(0x101c36);

const C_SUN_DAY = new THREE.Color(0xfff6dc);
const C_SUN_GOLD = new THREE.Color(0xffb56b);
const C_MOON = new THREE.Color(0xa5c8ff);

const C_OCEAN_DAY = new THREE.Color(0x0b84b8);
const C_OCEAN_SUNSET = new THREE.Color(0x0b6e82);
const C_OCEAN_NIGHT = new THREE.Color(0x052434);

const GANG_CONFIG: Record<
  Exclude<GangId, 'player'>,
  { name: string; colorHex: number; colorCss: string; squadCenters: Array<[number, number]> }
> = {
  vipers: {
    name: 'Neon Vipers',
    colorHex: 0xa855f7,
    colorCss: '#a855f7',
    squadCenters: [
      [-24, -18],
      [-116, -24],
    ],
  },
  syndicate: {
    name: 'Crimson Syndicate',
    colorHex: 0xef4444,
    colorCss: '#ef4444',
    squadCenters: [
      [24, -18],
      [96, 48],
    ],
  },
  jackals: {
    name: 'Gold Jackals',
    colorHex: 0xf59e0b,
    colorCss: '#f59e0b',
    squadCenters: [
      [24, 34],
      [-48, -112],
    ],
  },
  skulls: {
    name: 'Skulls Crew',
    colorHex: 0x10b981,
    colorCss: '#10b981',
    squadCenters: [
      [-96, -84],
      [108, 108],
    ],
  },
  yakuza: {
    name: 'Red Yakuza',
    colorHex: 0xf97316,
    colorCss: '#f97316',
    squadCenters: [
      [108, -96],
      [-132, 48],
    ],
  },
};

interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  isBoat: boolean;
  isTank: boolean;
  isHeli: boolean;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  steerAngle: number;
  wheelSpin: number;
  turretYaw: number;
  grounded: boolean;
  airTime: number;
  isTraffic: boolean;
  isPolice: boolean;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiLaneOffset: number;
  aiSpeed: number;
  aiLoopAngle?: number;
  aiLoopRadius?: number;
  aiLoopDir?: 1 | -1;
  hasNpcDriver: boolean;
  chasing: boolean;
  hp: number;
  maxHp: number;
}

type PedBehavior =
  | 'walk'
  | 'talk'
  | 'fight'
  | 'flee'
  | 'beg'
  | 'music_sit'
  | 'sit'
  | 'dead'
  | 'job_offer'
  | 'taxi_hail'
  | 'beg_give'
  | 'showroom_buy'
  | 'calling_police'
  | 'mirror_dance'
  | 'mirror_beg'
  | 'walk_school'
  | 'study_school'
  | 'gang_patrol'
  | 'gang_rob'
  | 'rob_victim'
  | 'gang_fight'
  | 'gang_flee'
  | 'gang_ally';

interface PedestrianEntity {
  id: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  walkPhase: number;
  behavior: PedBehavior;
  behaviorTimer: number;
  partner: PedestrianEntity | null;
  attackCooldown: number;
  punchAnim: number;
  staggerTimer: number;
  hp: number;
  fleeTimer: number;
  gratefulTimer: number;
  deadTimer: number;
  giveCooldown: number;
  jobOffer?: NpcJobOffer;
  begProps?: THREE.Group;
  boombox?: BoomboxRig;
  trackIndex?: number;
  songTitle?: string;
  boomboxPos?: { x: number; y: number; z: number };
  targetChair?: ChairDef | null;
  sitChair?: ChairDef | null;
  gangId?: GangId;
  squadId?: string;
  weaponId?: WeaponId;
  isBoss?: boolean;
  gangTarget?: PedestrianEntity | null;
  robTarget?: PedestrianEntity | null;
  gangAnchorX?: number;
  gangAnchorZ?: number;
  recruitDeclinedTimer?: number;
  callTimer?: number;
  callStars?: number;
  lifeStage?: 'child' | 'student' | 'adult';
  ageScale?: number;
  studyTimer?: number;
  careerName?: string;
  onSkyPlanet?: boolean;
}

interface GangChopperEntity {
  id: string;
  gangId: Exclude<GangId, 'player'>;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  respawnTimer: number;
}

interface ActiveMonsterEntity {
  kind: 'water' | 'sky';
  name: string;
  rig: MonsterRig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  timeLeft: number;
  attackCooldown: number;
}

interface AnimalEntity {
  kind: 'dog' | 'cat' | 'deer';
  rig: AnimalRig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  walkPhase: number;
  timer: number;
}

interface BirdState {
  cx: number;
  cz: number;
  radius: number;
  alt: number;
  angle: number;
  speed: number;
  flapOffset: number;
}

interface PlayerAttackTarget {
  kind: 'ped' | 'veh' | 'monster' | 'gang_heli';
  ped?: PedestrianEntity;
  veh?: VehicleEntity;
  gangHeliId?: string;
  timer: number;
}

interface NauticShipEntity {
  id: string;
  kind: ShipKind;
  rig: LargeShipRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  loopAngle: number;
  loopRadius: number;
  loopDir: 1 | -1;
  speed: number;
  manualControl: boolean;
  passengerCount: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface TracerItem {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ShootingStarItem {
  line: THREE.Line;
  head: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  duration: number;
}

interface ActiveGunDropItem {
  weaponId: WeaponId;
  heliRig: DeliveryHeliRig;
  crateRig: WeaponDropCrateRig;
  stage: 'inbound' | 'dropping' | 'landed' | 'departing';
  heliPos: THREE.Vector3;
  heliStart: THREE.Vector3;
  heliExit: THREE.Vector3;
  dropX: number;
  dropZ: number;
  groundY: number;
  crateY: number;
  timer: number;
  crateSpawned: boolean;
  collected: boolean;
}

export class ViceEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private textures: ProceduralTexturePack;
  private world: WorldBuildResult;
  private audio = new AudioEngine();

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private headlightSpot: THREE.SpotLight;

  private playerRig: CharacterRig;
  private playerX = PLAYER_HOME_POS.spawnX;
  private playerY = 0;
  private playerZ = PLAYER_HOME_POS.spawnZ;
  private playerVx = 0;
  private playerVy = 0;
  private playerVz = 0;
  private playerRotY = PLAYER_HOME_POS.spawnRotY;
  private playerGrounded = true;
  private inWater = false;
  private walkCycle = 0;
  private health = 100;
  private maxHealth = 100;
  private wastedTimer = 0;
  private homeHealCooldown = 0;

  private vehicles: VehicleEntity[] = [];
  private activeVehicle: VehicleEntity | null = null;
  private ships: NauticShipEntity[] = [];
  private boardedShip: NauticShipEntity | null = null;
  private pilotingShip: NauticShipEntity | null = null;
  private pedestrians: PedestrianEntity[] = [];
  private airplaneRig: AirplaneRig;
  private airplaneActive = false;
  private airplaneTimer = 54; // First flyover 6s after load, then once every 60 seconds
  private airplaneProgress = 0;
  private airplaneDuration = 19;
  private airplaneStart = new THREE.Vector3();
  private airplaneEnd = new THREE.Vector3();
  private airplanePos = new THREE.Vector3();
  private airplaneRotY = 0;
  private airplaneFlightIndex = 0;
  private airplaneContrailTimer = 0;
  private particles: ParticleItem[] = [];
  private particleSmokeGeo: THREE.SphereGeometry;
  private particleSmokeMat: THREE.MeshBasicMaterial;
  private particleSparkMat: THREE.MeshBasicMaterial;
  private snowPoints: THREE.Points | null = null;
  private snowGeo: THREE.BufferGeometry | null = null;
  private snowMat: THREE.PointsMaterial | null = null;
  private snowVelocities: Float32Array | null = null;
  private activeLiftRide: { lift: ElevatorDef; targetY: number; goingUp: boolean } | null = null;
  private nearMusic: { title: string; volumePct: number } | null = null;
  private isDancing = false;
  private dancePhase = 0;
  private playerWooferTrack = -1;
  private seatedChair: ChairDef | null = null;
  private chairOccupants = new Map<string, string>();

  // Shooting stars & Alien UFO
  private shootingStars: ShootingStarItem[] = [];
  private shootingStarTimer = 3.5;
  private shootingStarHeadGeo = new THREE.SphereGeometry(0.75, 8, 8);
  private shootingStarHeadMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  private ufoRig: UfoRig;
  private ufoActive = false;
  private ufoTimer = 28; // First UFO flyby ~10s after load (starts at 28 of 38s), then every ~38s
  private ufoProgress = 0;
  private ufoDuration = 16;
  private ufoStart = new THREE.Vector3();
  private ufoEnd = new THREE.Vector3();
  private ufoPos = new THREE.Vector3();
  private ufoFlightIndex = 0;

  // Fishing
  private fishingRig: FishingRodRig;
  private isFishing = false;
  private fishingTimer = 0;
  private fishingDuration = 2.8;
  private fishingTargetX = 0;
  private fishingTargetZ = 0;

  // Jobs, Taxi, Ship Ferry, Begging, Showroom & Mayor
  private activeJob: ActiveJobState | null = null;
  private jobBeaconGroup: THREE.Group;
  private jobNpcRig: CharacterRig;
  private boatPassengerCount = 0;
  private shipPassengerCount = 0;
  private taxiMode = false;
  private taxiPassengerCount = 0;
  private isBegging = false;
  private mayorSupport = 0;
  private isMayor = false;
  private mayorTimeLeft = 0;
  private gangBustTarget: { x: number; z: number; timer: number } | null = null;
  private activeGangWar: {
    squadId: string;
    rivalGangId: Exclude<GangId, 'player'>;
    rivalName: string;
    totalEnemies: number;
  } | null = null;
  private squadPatrolTargets = new Map<
    string,
    { x: number; z: number; timer: number; gangId: Exclude<GangId, 'player'>; anchorX: number; anchorZ: number }
  >();
  private squadRespawnTimers = new Map<
    string,
    { gangId: Exclude<GangId, 'player'>; timer: number; anchorX: number; anchorZ: number }
  >();
  private squadWaves = new Map<string, number>();
  private playerAttackedTarget: PlayerAttackTarget | null = null;
  private gangChoppers: GangChopperEntity[] = [];
  private activeMonster: ActiveMonsterEntity | null = null;
  private monsterSpawnTimer = 18.0;
  private monsterKindCycle = 0;
  private birdFlock: BirdFlockRig | null = null;
  private birdStates: BirdState[] = [];
  private animals: AnimalEntity[] = [];
  private schoolGraduates = 0;
  private heliAscend = false;
  private heliDescend = false;
  private showroomOpen = false;
  private showroomSlots: Array<{
    slotIndex: number;
    kind: VehicleKind;
    name: string;
    price: number;
    colorHex: number;
    mesh: THREE.Group;
  }> = [];
  private showroomSalesCount = 0;
  private showroomBuyerTimer = 8.0;
  private declinedJobNpcs = new Map<string, number>();

  // Helicopter Gun Delivery
  private activeGunDrop: ActiveGunDropItem | null = null;

  // Bheriyan City Sky Planet Abduction Craft (1-minute cycle)
  private bheriyanAbductorRig: BheriyanAbductorRig;
  private abductionTimer = 46; // First abduction 14s after load, then every 60s
  private abductionState: {
    phase: 'descend' | 'beam' | 'ascend';
    timer: number;
    targetPed: PedestrianEntity | null;
    pickupX: number;
    pickupY: number;
    pickupZ: number;
    craftX: number;
    craftY: number;
    craftZ: number;
  } | null = null;

  // Hero Power System (5 Superheroes in Smartphone App)
  private ownedHeroPowers: HeroPowerId[] = ['none'];
  private equippedHeroPower: HeroPowerId = 'none';
  private isFlyingHero = false;
  private heroPowerCooldown = 0;
  private heroFlyAscend = false;
  private heroFlyDescend = false;
  private heroWebZipTimer = 0;
  private heroWebZipVel = new THREE.Vector3();
  private hulkSmashPending = false;
  private hulkSmashRings: Array<{ mesh: THREE.Mesh; life: number; maxLife: number }> = [];

  private activeMission: {
    def: MissionDef;
    stepIndex: number;
    timeLeftSec: number;
  } | null = null;
  private missionWaypointMesh: THREE.Group;

  private wantedLevel = 0;
  private wantedCooldown = 0;
  private wantedPursuitTimer = 0;
  private cash = 2500;
  private missionsCompleted = 0;
  private bestDriftCash = 0;
  private currentDriftScore = 0;

  private ownedWeapons: WeaponId[] = ['fists', 'pistol', 'smg', 'shotgun', 'carbine'];
  private ownedVehicles: VehicleKind[] = ['supercar', 'muscle', 'suv', 'coupe', 'police', 'speedboat', 'jetski'];
  private ownedOutfits: OutfitId[] = ['shadow_cloak', 'vice_coral'];
  private currentOutfit: OutfitId = 'shadow_cloak';

  private timeOfDay: TimeOfDay = 'sunset';
  private dayCycleSec = 272; // 0..300s = 5 min Day, 300..600s = 5 min Night (starts golden sunset)
  private cameraMode: CameraMode = 'chase';
  private radioStation: RadioStation = 'off';

  private keys = new Set<string>();
  private touchControls = { forward: false, backward: false, left: false, right: false, drift: false };
  private analogMove = { x: 0, y: 0 };
  private jumpQueued = false;
  private currentWeapon: WeaponId = 'pistol';
  private isFiring = false;
  private fireCooldown = 0;
  private muzzleTimer = 0;
  private punchTimer = 0;
  private hitInvulnTimer = 0;
  private tracers: TracerItem[] = [];
  private tracerMat = new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 });

  private cameraYawOffset = 0;
  private cameraPitchOffset = 0.28;
  private cameraZoom = 1.0;
  private isDraggingCam = false;
  private camPointerId: number | null = null;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private toast: HudSnapshot['toast'] = null;
  private toastTimer = 0;
  private stuntBonusText: string | null = null;
  private stuntBannerTimer = 0;

  private lastHudEmit = 0;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onContextStatus: (lost: boolean) => void;
  private onOpenShop?: (shop: ShopDef) => void;

  private envTexture: THREE.Texture | null = null;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    onContextStatus: (lost: boolean) => void,
    onOpenShop?: (shop: ShopDef) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextStatus = onContextStatus;
    this.onOpenShop = onOpenShop;

    // 1. Software WebGL probe (from Three.js skill)
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer configuration
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd97d72, 0.0012);
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.25,
      1600,
    );

    // 4. Studio Environment Reflections (RoomEnvironment + PMREMGenerator)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // 5. Three-Point + Hemisphere Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xffb4a2, 0x3b2d54, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffc994, 1.85);
    this.sunLight.position.set(85, 68, -90);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 280;
    const d = 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 2.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    this.rimLight.position.set(-70, 45, 80);
    this.scene.add(this.rimLight);

    this.headlightSpot = new THREE.SpotLight(0xfff5d6, 0, 52, Math.PI / 5, 0.45, 1.4);
    this.headlightSpot.castShadow = false;
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightSpot.target);

    // 6. Procedural Textures & World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.world = buildViceWorld(this.textures);
    this.scene.add(this.world.worldGroup);

    // 7. Particle pool assets
    this.particleSmokeGeo = new THREE.SphereGeometry(0.32, 6, 6);
    this.particleSmokeMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.particleSparkMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });

    // 8. Active Mission Waypoint Beacon
    this.missionWaypointMesh = new THREE.Group();
    const wpRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.6, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    );
    wpRing.rotation.x = -Math.PI / 2;
    wpRing.position.y = 0.14;
    const wpBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.2, 26, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    wpBeam.position.y = 13;
    this.missionWaypointMesh.add(wpRing, wpBeam);
    this.missionWaypointMesh.visible = false;
    this.scene.add(this.missionWaypointMesh);

    // 9. Player Character (custom 3D stylized hero with wavy black hair, cape & personal Woofer)
    this.playerRig = buildCharacterMesh(0x18181b, 0x0f172a, 0xe8bfa0, this.textures, true, { isPlayer: true });
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = this.playerRotY;
    this.fishingRig = buildFishingRodRig();
    this.fishingRig.rodGroup.position.set(0, -0.44, 0.14);
    this.playerRig.rightArm.add(this.fishingRig.rodGroup);
    this.scene.add(this.fishingRig.bobberMesh, this.fishingRig.lineMesh);
    this.syncEquippedWeaponMesh();
    this.scene.add(this.playerRig.root);

    // 9B. Job Beacon + Waiting Passenger Figure
    this.jobBeaconGroup = new THREE.Group();
    const jobRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.1, 28),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    );
    jobRing.rotation.x = -Math.PI / 2;
    jobRing.position.y = 0.15;
    const jobBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.7, 22, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    jobBeam.position.y = 11;
    this.jobNpcRig = buildCharacterMesh(0x38bdf8, 0x0f172a, 0xe8bfa0, this.textures, false, { npcVariant: 3 });
    this.jobBeaconGroup.add(jobRing, jobBeam, this.jobNpcRig.root);
    this.jobBeaconGroup.visible = false;
    this.scene.add(this.jobBeaconGroup);

    // 10. Spawn Signature Hero Vehicles + Traffic + Pedestrians + Large NPC Ships + Living Ecosystem + Flyover Airliner & UFO
    this.spawnInitialFleet();
    this.spawnPedestrians();
    this.spawnInitialShips();
    this.spawnInitialGangChoppers();
    this.initEcosystem();
    this.initChristmasSnow();
    this.airplaneRig = buildAirplaneMesh();
    this.airplaneRig.root.visible = false;
    this.scene.add(this.airplaneRig.root);
    this.ufoRig = buildUfoMesh();
    this.ufoRig.root.visible = false;
    this.scene.add(this.ufoRig.root);
    this.bheriyanAbductorRig = buildBheriyanAbductorMesh();
    this.bheriyanAbductorRig.root.visible = false;
    this.scene.add(this.bheriyanAbductorRig.root);
    this.spawnIndianSkyCitizens();

    // 11. Restore Local Save Data & initialize continuous 5m/5m day-night cycle
    this.loadSaveData();
    this.applyPlayerOutfit(this.currentOutfit);
    this.applyHeroPowerVisuals();
    this.syncShowroomSignVisual();
    this.dayCycleSec = this.timeOfDay === 'day' ? 135 : this.timeOfDay === 'night' ? 450 : 272;
    this.updateDayNightCycle(0, this.playerX, this.playerZ);

    // 12. Initial Camera Placement & Shader Pre-Warm
    this.playerY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.camera.position.set(
      this.playerX - Math.sin(this.playerRotY) * 6.5,
      5.0,
      this.playerZ - Math.cos(this.playerRotY) * 6.5,
    );
    this.camera.lookAt(this.playerX, 1.5, this.playerZ);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 13. Event Listeners
    this.bindEvents();

    // 14. Welcome Toast
    this.showToast('Home Sweet Home · Palm Villa', 'Your ride is in the driveway · Visit Shops, Airport & Police Precinct', 'neutral', 5.5);

    // 15. Start Frame Loop
    this.clock.start();
    this.tick();
  }

  private loadSaveData(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<SaveData>;
      if (typeof saved.cash === 'number') this.cash = saved.cash;
      if (typeof saved.missionsCompleted === 'number') this.missionsCompleted = saved.missionsCompleted;
      if (typeof saved.bestDriftCash === 'number') this.bestDriftCash = saved.bestDriftCash;
      if (saved.timeOfDay === 'sunset' || saved.timeOfDay === 'day' || saved.timeOfDay === 'night') {
        this.timeOfDay = saved.timeOfDay;
      }
      if (Array.isArray(saved.ownedWeapons)) {
        for (const w of saved.ownedWeapons) {
          if (w in WEAPONS && !this.ownedWeapons.includes(w)) this.ownedWeapons.push(w);
        }
      }
      if (Array.isArray(saved.ownedVehicles)) {
        for (const v of saved.ownedVehicles) {
          if (v in VEHICLE_SPECS && !this.ownedVehicles.includes(v)) this.ownedVehicles.push(v);
        }
      }
      const hadShadowCloak =
        Array.isArray(saved.ownedOutfits) && saved.ownedOutfits.includes('shadow_cloak');
      if (Array.isArray(saved.ownedOutfits)) {
        for (const o of saved.ownedOutfits) {
          if (OUTFITS.some((def) => def.id === o) && !this.ownedOutfits.includes(o)) {
            this.ownedOutfits.push(o);
          }
        }
      }
      if (!hadShadowCloak && (!saved.currentOutfit || saved.currentOutfit === 'vice_coral')) {
        this.currentOutfit = 'shadow_cloak';
      } else if (saved.currentOutfit && this.ownedOutfits.includes(saved.currentOutfit)) {
        this.currentOutfit = saved.currentOutfit;
      }
      if (typeof saved.mayorSupport === 'number') {
        const clamped = THREE.MathUtils.clamp(saved.mayorSupport, 0, 95);
        this.mayorSupport = clamped;
      }
      // Player must always earn/buy Mayor in-session (never auto-start as Mayor)
      this.isMayor = false;
      this.mayorTimeLeft = 0;
      if (this.playerRig.mayorCrown) {
        this.playerRig.mayorCrown.visible = false;
      }
      if (typeof saved.showroomOpen === 'boolean') {
        this.showroomOpen = saved.showroomOpen;
      }
      if (typeof saved.showroomSalesCount === 'number') {
        this.showroomSalesCount = saved.showroomSalesCount;
      }
      if (Array.isArray(saved.ownedHeroPowers)) {
        for (const hp of saved.ownedHeroPowers) {
          if (HERO_POWERS.some((spec) => spec.id === hp) && !this.ownedHeroPowers.includes(hp)) {
            this.ownedHeroPowers.push(hp);
          }
        }
      }
      if (saved.equippedHeroPower && this.ownedHeroPowers.includes(saved.equippedHeroPower)) {
        this.equippedHeroPower = saved.equippedHeroPower;
      }
      if (Array.isArray(saved.collectedIds)) {
        for (const item of this.world.collectibles) {
          if (saved.collectedIds.includes(item.id)) {
            item.collected = true;
            const mesh = this.world.collectibleMeshes.get(item.id);
            if (mesh) mesh.visible = false;
          }
        }
      }
    } catch {
      // ignore malformed storage
    }
  }

  private persistSaveData(): void {
    try {
      const data: SaveData = {
        cash: Math.round(this.cash),
        missionsCompleted: this.missionsCompleted,
        bestDriftCash: Math.round(this.bestDriftCash),
        collectedIds: this.world.collectibles.filter((c) => c.collected).map((c) => c.id),
        timeOfDay: this.timeOfDay,
        radioStation: this.radioStation,
        ownedWeapons: this.ownedWeapons,
        ownedVehicles: this.ownedVehicles,
        ownedOutfits: this.ownedOutfits,
        currentOutfit: this.currentOutfit,
        ownedHeroPowers: this.ownedHeroPowers,
        equippedHeroPower: this.equippedHeroPower,
        mayorSupport: Math.round(this.mayorSupport),
        isMayor: this.isMayor,
        mayorTimeLeft: Math.round(this.mayorTimeLeft),
        showroomOpen: this.showroomOpen,
        showroomSalesCount: this.showroomSalesCount,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }

  private applyPlayerOutfit(id: OutfitId): void {
    const def = OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
    this.currentOutfit = def.id;
    this.playerRig.shirtMat.color.setHex(def.shirtHex);
    this.playerRig.pantsMat.color.setHex(def.pantsHex);
    this.playerRig.shoeMat.color.setHex(def.shoeHex);
    for (const v of this.vehicles) {
      if (v.rig.playerDriverShirtMat) {
        v.rig.playerDriverShirtMat.color.setHex(def.shirtHex);
      }
    }
  }

  private spawnVehicle(
    kind: VehicleKind,
    colorHex: number,
    x: number,
    z: number,
    rotY: number,
    isTraffic: boolean,
    aiAxis: 'x' | 'z' = 'z',
    aiDir: 1 | -1 = 1,
  ): VehicleEntity {
    const spec = VEHICLE_SPECS[kind];
    const isBoat = Boolean(spec.isBoat);
    const isTank = Boolean(spec.isTank);
    const isHeli = Boolean(spec.isHeli);
    const rig = buildVehicleMesh(kind, colorHex, this.textures, this.isSoftwareGl);
    const y = isBoat
      ? Math.max(WATER_LEVEL - 0.08, islandTerrainHeightAt(x, z))
      : this.world.groundHeightAt(x, z, this.world.ramps);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    rig.npcDriverGroup.visible = isTraffic;
    rig.playerDriverGroup.visible = false;
    this.scene.add(rig.root);

    const entity: VehicleEntity = {
      id: `veh_${Math.random().toString(36).slice(2, 9)}`,
      kind,
      isBoat,
      isTank,
      isHeli,
      rig,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY,
      steerAngle: 0,
      wheelSpin: 0,
      turretYaw: rotY,
      grounded: true,
      airTime: 0,
      isTraffic,
      isPolice: kind === 'police',
      aiAxis,
      aiDir,
      aiLaneOffset: aiDir * 4.2,
      aiSpeed: isBoat ? 12 + Math.random() * 4 : kind === 'police' ? 16 : 13 + Math.random() * 5,
      hasNpcDriver: isTraffic,
      chasing: false,
      hp: spec.hp,
      maxHp: spec.hp,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnInitialFleet(): void {
    // Parked exotic cars + Taxi + VCPD Cruiser + Rhino Tank + Valkyrie Choppers
    this.spawnVehicle(
      'supercar',
      0xf8fafc,
      PLAYER_HOME_POS.carX,
      PLAYER_HOME_POS.carZ,
      PLAYER_HOME_POS.carRotY,
      false,
    );
    this.spawnVehicle('hypercar', 0xc026d3, 85.2, -24, 0, false);
    this.spawnVehicle('offroad', 0x18181b, 85.2, 34, Math.PI, false);
    this.spawnVehicle('sportbike', 0x16a34a, 28, 20, Math.PI / 2, false);
    this.spawnVehicle('reno_mecha', 0xdc2626, -36, -18, 0, false);
    this.spawnVehicle('angel_wing', 0xf472b6, -4, 24, Math.PI / 2, false);
    this.spawnVehicle('tank', 0x3f6212, POLICE_STATION_POS.x + 14, POLICE_STATION_POS.entranceZ + 4, 0, false);
    this.spawnVehicle('chopper', 0x0f172a, AIRPORT_BOUNDS.runwayX + 18, 24, Math.PI / 2, false);
    this.spawnVehicle('chopper', 0x0284c7, -12, 16, 0, false);

    // Moored boats & jet skis docked beside all 4 marina piers around the enlarged island
    this.spawnVehicle('speedboat', 0x0ea5e9, 226, 20, Math.PI / 2, false);
    this.spawnVehicle('jetski', 0xf43f5e, 216, 4, Math.PI / 2, false);
    this.spawnVehicle('speedboat', 0xf8fafc, 31, 214, 0, false);
    this.spawnVehicle('jetski', 0xfacc15, 17, 206, 0, false);
    this.spawnVehicle('speedboat', 0x10b981, -85, 214, 0, false);
    this.spawnVehicle('jetski', 0xf97316, -99, 206, 0, false);
    this.spawnVehicle('speedboat', 0x38bdf8, -41, -242, Math.PI, false);
    this.spawnVehicle('jetski', 0xec4899, -55, -234, Math.PI, false);

    // Parked Yellow Taxi Cab right on Ocean Drive beside Player's block
    this.spawnVehicle('taxi', 0xfacc15, 85.2, -7.2, 0, false);

    // 1 Parked Police Cruiser outside VCPD Police Precinct
    this.spawnVehicle('police', 0x111827, POLICE_STATION_POS.x, POLICE_STATION_POS.entranceZ + 3, 0, false);

    // 2 AI Boats cruising around the enlarged island coast
    const patrolBoat1 = this.spawnVehicle('speedboat', 0xfef08a, ISLAND_CENTER_X + 305, ISLAND_CENTER_Z, 0, true);
    patrolBoat1.aiLoopAngle = 0;
    patrolBoat1.aiLoopRadius = 305;
    patrolBoat1.aiLoopDir = 1;

    const patrolBoat2 = this.spawnVehicle('jetski', 0x22d3ee, ISLAND_CENTER_X - 325, ISLAND_CENTER_Z, Math.PI, true);
    patrolBoat2.aiLoopAngle = Math.PI;
    patrolBoat2.aiLoopRadius = 325;
    patrolBoat2.aiLoopDir = -1;

    // Moving traffic along the 6x6 avenue grid
    const trafficPalette = [0xc026d3, 0xf8fafc, 0xdc2626, 0x16a34a, 0x18181b, 0xf472b6, 0xfacc15];
    const kinds: VehicleKind[] = [
      'coupe',
      'taxi',
      'muscle',
      'suv',
      'supercar',
      'hypercar',
      'reno_mecha',
      'angel_wing',
      'sportbike',
      'offroad',
    ];
    let idx = 0;

    for (const rx of ROAD_XS) {
      for (const dir of [1, -1] as const) {
        const z = (dir * (42 + idx * 19)) % 175;
        const kind = kinds[idx % kinds.length];
        this.spawnVehicle(
          kind,
          trafficPalette[idx % trafficPalette.length],
          rx - dir * 4.2,
          z,
          dir > 0 ? 0 : Math.PI,
          true,
          'z',
          dir,
        );
        idx++;
      }
    }
    for (const rz of ROAD_ZS) {
      const dir = idx % 2 === 0 ? 1 : -1;
      const kind = kinds[(idx + 1) % kinds.length];
      this.spawnVehicle(
        kind,
        trafficPalette[idx % trafficPalette.length],
        dir * 85,
        rz + dir * 4.2,
        dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        true,
        'x',
        dir,
      );
      idx++;
    }

    // 2 Patrolling Police Cruisers
    this.spawnVehicle('police', 0x111827, 24 - 4.2, -65, 0, true, 'z', 1);
    this.spawnVehicle('police', 0x111827, -48 + 4.2, 65, Math.PI, true, 'z', -1);
  }

  private spawnInitialShips(): void {
    const lanes: Array<{ kind: ShipKind; radius: number; angle: number; speed: number; dir: 1 | -1 }> = [
      { kind: 'cruise', radius: 348, angle: 0.14, speed: 6.4, dir: 1 },
      { kind: 'yacht', radius: 332, angle: 0.92, speed: 8.6, dir: -1 },
      { kind: 'coastguard', radius: 340, angle: 2.15, speed: 9.2, dir: 1 },
      { kind: 'cargo', radius: 375, angle: 3.1, speed: 5.6, dir: 1 },
      { kind: 'tanker', radius: 405, angle: 4.45, speed: 5.0, dir: -1 },
      { kind: 'trawler', radius: 330, angle: 5.38, speed: 7.2, dir: 1 },
    ];

    lanes.forEach((lane, i) => {
      const rig = buildLargeShipMesh(lane.kind, this.textures, this.isSoftwareGl);
      const x = ISLAND_CENTER_X + Math.cos(lane.angle) * lane.radius;
      const z = ISLAND_CENTER_Z + Math.sin(lane.angle) * lane.radius;
      const rotY = Math.atan2(-Math.sin(lane.angle) * lane.dir, Math.cos(lane.angle) * lane.dir);
      rig.root.position.set(x, WATER_LEVEL, z);
      rig.root.rotation.y = rotY;
      this.scene.add(rig.root);

      this.ships.push({
        id: `ship_${i}`,
        kind: lane.kind,
        rig,
        x,
        y: WATER_LEVEL,
        z,
        vx: 0,
        vz: 0,
        rotY,
        loopAngle: lane.angle,
        loopRadius: lane.radius,
        loopDir: lane.dir,
        speed: lane.speed,
        manualControl: false,
        passengerCount: 0,
      });
    });
  }

  private spawnInitialGangChoppers(): void {
    const defs: Array<{ gangId: Exclude<GangId, 'player'>; angle: number; radius: number }> = [
      { gangId: 'skulls', angle: 0.6, radius: 135 },
      { gangId: 'yakuza', angle: 3.7, radius: 150 },
    ];
    defs.forEach((def, idx) => {
      const cfg = GANG_CONFIG[def.gangId];
      const rig = buildChopperVehicleMesh(cfg.colorHex, this.textures, this.isSoftwareGl);
      rig.npcDriverGroup.visible = true;
      const x = ISLAND_CENTER_X + Math.cos(def.angle) * def.radius;
      const z = ISLAND_CENTER_Z + Math.sin(def.angle) * def.radius;
      const y = 28 + idx * 4;
      rig.root.position.set(x, y, z);
      this.scene.add(rig.root);
      this.gangChoppers.push({
        id: `gang_heli_${idx}`,
        gangId: def.gangId,
        rig,
        x,
        y,
        z,
        rotY: 0,
        angle: def.angle,
        radius: def.radius,
        hp: 500,
        maxHp: 500,
        fireCooldown: 1.5,
        respawnTimer: 0,
      });
    });
  }

  private initEcosystem(): void {
    // 1. Flying Bird Flock (28 instanced birds circling overhead & beaches)
    const birdCount = 28;
    const flock = buildBirdFlockMesh(birdCount);
    this.scene.add(flock.group);
    this.birdFlock = flock;
    for (let i = 0; i < birdCount; i++) {
      this.birdStates.push({
        cx: ISLAND_CENTER_X + ((i % 5) - 2) * 85,
        cz: ISLAND_CENTER_Z + (Math.floor(i / 5) - 2.5) * 75,
        radius: 28 + (i % 6) * 14,
        alt: 22 + (i % 7) * 4.5,
        angle: (i * Math.PI * 2) / birdCount,
        speed: 9.5 + (i % 5) * 1.6,
        flapOffset: i * 0.65,
      });
    }

    // 2. Roaming Animals (dogs, cats, deer) in parks & sidewalks
    const animalKinds: Array<'dog' | 'cat' | 'deer'> = [
      'dog', 'cat', 'deer', 'dog', 'cat', 'deer', 'dog', 'cat', 'deer',
    ];
    animalKinds.forEach((kind, idx) => {
      const rig = buildAnimalMesh(kind);
      const ax = ROAD_XS[idx % ROAD_XS.length] + (idx % 2 === 0 ? 11 : -11);
      const az = -140 + idx * 35;
      const col = this.resolveBuildingCollision(ax, az, 0.7);
      const ay = Math.max(0, this.world.groundHeightAt(col.x, col.z, this.world.ramps));
      rig.root.position.set(col.x, ay, col.z);
      this.scene.add(rig.root);
      this.animals.push({
        kind,
        rig,
        x: col.x,
        y: ay,
        z: col.z,
        rotY: Math.random() * Math.PI * 2,
        speed: kind === 'deer' ? 2.4 : kind === 'dog' ? 2.0 : 1.5,
        walkPhase: Math.random() * Math.PI * 2,
        timer: 4 + Math.random() * 5,
      });
    });

    // 3. School Children (start small at 0.56 scale with schoolBag, walk to Vice School, study, grow taller & graduate!)
    for (let i = 0; i < 6; i++) {
      this.spawnSchoolChild(i);
    }
  }

  private spawnSchoolChild(seed: number): void {
    const shirts = [0x38bdf8, 0xf472b6, 0xfacc15, 0x34d399, 0xfb923c, 0xa78bfa];
    const skins = [0xe8bfa0, 0x8d5524, 0xf1c27d, 0xc68642];
    const sx = -180 + ((seed * 47) % 240);
    const sz = -60 + ((seed * 37) % 190);
    const col = this.resolveBuildingCollision(sx, sz, 0.8);
    const child = this.createPedEntity(
      col.x,
      col.z,
      Math.random() * Math.PI * 2,
      'walk_school',
      shirts[seed % shirts.length],
      0x1e293b,
      skins[seed % skins.length],
      1.85,
      seed + 10,
    );
    child.lifeStage = 'child';
    child.ageScale = 0.56;
    child.studyTimer = 0;
    child.rig.root.scale.setScalar(0.56);
    if (child.rig.schoolBag) {
      child.rig.schoolBag.visible = true;
    }
  }

  private createPedEntity(
    x: number,
    z: number,
    rotY: number,
    behavior: PedBehavior,
    shirt: number,
    pants: number,
    skin: number,
    speed: number,
    npcVariant?: number,
  ): PedestrianEntity {
    const rig = buildCharacterMesh(shirt, pants, skin, this.textures, false, { npcVariant });
    const y = Math.max(0, this.world.groundHeightAt(x, z, this.world.ramps));
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    this.scene.add(rig.root);
    const entity: PedestrianEntity = {
      id: `ped_${Math.random().toString(36).slice(2, 9)}`,
      rig,
      x,
      y,
      z,
      rotY,
      speed,
      walkPhase: Math.random() * Math.PI * 2,
      behavior,
      behaviorTimer: 10 + Math.random() * 14,
      partner: null,
      attackCooldown: 0.4 + Math.random() * 0.7,
      punchAnim: 0,
      staggerTimer: 0,
      hp: 100,
      fleeTimer: 0,
      gratefulTimer: 0,
      deadTimer: 0,
      giveCooldown: 0,
      recruitDeclinedTimer: 0,
    };
    this.pedestrians.push(entity);
    return entity;
  }

  private applyGangVisuals(ped: PedestrianEntity, gangId: GangId | undefined, weapon?: WeaponId): void {
    ped.gangId = gangId;
    if (weapon) {
      ped.weaponId = weapon;
    }
    if (ped.rig.gangBadge && ped.rig.gangBadgeMat) {
      if (!gangId) {
        ped.rig.gangBadge.visible = false;
      } else {
        const hex = gangId === 'player' ? 0x06b6d4 : GANG_CONFIG[gangId].colorHex;
        ped.rig.gangBadgeMat.color.setHex(hex);
        ped.rig.gangBadgeMat.emissive.setHex(hex);
        ped.rig.gangBadge.visible = true;
      }
    }
    for (const id of WEAPON_ORDER) {
      const m = ped.rig.weaponMeshes[id];
      if (m) {
        m.visible = Boolean(gangId && (ped.weaponId ?? 'pistol') === id);
      }
    }
  }

  private spawnGangSquad(
    gangId: Exclude<GangId, 'player'>,
    squadId: string,
    anchorX: number,
    anchorZ: number,
    variantSeed: number,
  ): void {
    const skins = [0xe8bfa0, 0x8d5524, 0xf1c27d, 0xc68642];
    const gangShirt =
      gangId === 'vipers'
        ? 0x3b0764
        : gangId === 'syndicate'
        ? 0x450a0a
        : gangId === 'jackals'
        ? 0x451a03
        : gangId === 'skulls'
        ? 0x064e3b
        : 0x7c2d12;
    const wave = this.squadWaves.get(squadId) ?? 1;
    const count = Math.min(8, 3 + (wave - 1));
    this.squadPatrolTargets.set(squadId, {
      x: anchorX + (Math.random() - 0.5) * 18,
      z: anchorZ + (Math.random() - 0.5) * 18,
      timer: 6 + Math.random() * 5,
      gangId,
      anchorX,
      anchorZ,
    });
    for (let m = 0; m < count; m++) {
      const angle = (m / count) * Math.PI * 2;
      const ox = anchorX + Math.cos(angle) * (1.2 + Math.floor(m / 3) * 0.9);
      const oz = anchorZ + Math.sin(angle) * (1.2 + Math.floor(m / 3) * 0.9);
      const col = this.resolveBuildingCollision(ox, oz, 0.85);
      const ped = this.createPedEntity(
        col.x,
        col.z,
        Math.random() * Math.PI * 2,
        'gang_patrol',
        gangShirt,
        0x090d16,
        skins[(variantSeed + m) % skins.length],
        2.15,
        variantSeed + m,
      );
      const isBoss = m === 0;
      ped.isBoss = isBoss;
      ped.squadId = squadId;
      ped.gangAnchorX = anchorX;
      ped.gangAnchorZ = anchorZ;
      ped.hp = isBoss ? 280 + (wave - 1) * 35 : 125 + (wave - 1) * 12;
      if (isBoss && ped.rig.bossCrown) {
        ped.rig.bossCrown.visible = true;
      }
      const weapon: WeaponId = isBoss
        ? wave >= 2
          ? 'minigun'
          : 'carbine'
        : m % 2 === 0
        ? 'smg'
        : 'pistol';
      this.applyGangVisuals(ped, gangId, weapon);
    }
  }

  private spawnPedestrians(): void {
    const shirts = [0x38bdf8, 0xf472b6, 0xfacc15, 0x34d399, 0xfb923c, 0xf8fafc, 0xa78bfa, 0x22d3ee];
    const pants = [0x1e293b, 0x334155, 0x475569, 0x0f172a];
    const skins = [0xe8bfa0, 0x8d5524, 0xf1c27d, 0xc68642];
    let npcVariantSeq = 0;

    // 1. Walking pedestrians along sidewalks & residential streets (20 NPCs across 5x5 city)
    for (let i = 0; i < 20; i++) {
      const alongX = i % 3 === 0;
      const rx = alongX
        ? -180 + ((i * 41) % 340)
        : ROAD_XS[i % ROAD_XS.length] + (i % 2 === 0 ? 11.4 : -11.4);
      const rz = alongX
        ? ROAD_ZS[i % ROAD_ZS.length] + (i % 2 === 0 ? 11.4 : -11.4)
        : -180 + ((i * 37) % 340);
      const col = this.resolveBuildingCollision(rx, rz, 0.9);
      this.createPedEntity(
        col.x,
        col.z,
        alongX ? (i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2) : i % 2 === 0 ? 0 : Math.PI,
        'walk',
        shirts[i % shirts.length],
        pants[i % pants.length],
        skins[i % skins.length],
        1.65 + (i % 4) * 0.25,
        npcVariantSeq++,
      );
    }

    // 2. Talking NPC pairs standing & gesturing along sidewalks, parks & Ocean Drive (5 pairs = 10 NPCs)
    const talkSpots: Array<[number, number, number]> = [
      [84.5, -18, 0.2],       // Outside Player's neighborhood on Ocean Drive
      [84.5, 22, 1.1],        // South Ocean Drive sidewalk
      [-4.0, -4.0, 0.6],      // Midtown Palm Park fountain plaza
      [-36.5, -18, -0.4],     // Downtown sidewalk
      [12.5, 58, 0.9],        // Residential neighborhood sidewalk
    ];
    talkSpots.forEach(([tx, tz, ang], idx) => {
      const gap = 0.65;
      const dx = Math.sin(ang) * gap;
      const dz = Math.cos(ang) * gap;
      const a = this.createPedEntity(
        tx - dx,
        tz - dz,
        ang,
        'talk',
        shirts[(idx * 2) % shirts.length],
        pants[idx % pants.length],
        skins[idx % skins.length],
        1.75,
        npcVariantSeq++,
      );
      const b = this.createPedEntity(
        tx + dx,
        tz + dz,
        ang + Math.PI,
        'talk',
        shirts[(idx * 2 + 3) % shirts.length],
        pants[(idx + 1) % pants.length],
        skins[(idx + 2) % skins.length],
        1.75,
        npcVariantSeq++,
      );
      a.partner = b;
      b.partner = a;
      a.behaviorTimer = 14 + idx * 3;
      b.behaviorTimer = a.behaviorTimer;
    });

    // 3. Street-fighting NPC pairs brawling on sidewalks & parks (5 pairs = 10 NPCs)
    const fightSpots: Array<[number, number, number]> = [
      [84.5, 6.5, 0.3],       // Down the sidewalk near Player's block
      [-20.0, -18.0, 1.0],    // Midtown Palm Park corner
      [-59.5, -16.0, -0.5],   // Downtown Financial sidewalk
      [12.5, -62.0, 0.8],     // North residential corner
      [35.5, 62.0, 0.1],      // Southside sidewalk
    ];
    fightSpots.forEach(([fx, fz, ang], idx) => {
      const gap = 0.64;
      const dx = Math.sin(ang) * gap;
      const dz = Math.cos(ang) * gap;
      const a = this.createPedEntity(
        fx - dx,
        fz - dz,
        ang,
        'fight',
        shirts[(idx * 3 + 1) % shirts.length],
        pants[idx % pants.length],
        skins[idx % skins.length],
        2.0,
        npcVariantSeq++,
      );
      const b = this.createPedEntity(
        fx + dx,
        fz + dz,
        ang + Math.PI,
        'fight',
        shirts[(idx * 3 + 4) % shirts.length],
        pants[(idx + 2) % pants.length],
        skins[(idx + 1) % skins.length],
        2.0,
        npcVariantSeq++,
      );
      a.partner = b;
      b.partner = a;
      a.behaviorTimer = 16 + idx * 3;
      b.behaviorTimer = a.behaviorTimer;
    });

    // 4. Street-begging NPCs with woven mat, coin bowl & cardboard sign (5 NPCs)
    const beggarSpots: Array<[number, number, number]> = [
      [84.5, -10.5, -Math.PI * 0.5],  // Ocean Drive near Player's Palm Villa
      [84.5, 38.0, -Math.PI * 0.5],   // South Ocean Drive sidewalk
      [-3.5, -21.5, 0],               // Midtown Palm Park walkway
      [-58.5, -6.0, Math.PI * 0.5],   // Downtown Financial sidewalk
      [12.0, -66.0, Math.PI],         // North residential corner
    ];
    beggarSpots.forEach(([bx, bz, ang], idx) => {
      const col = this.resolveBuildingCollision(bx, bz, 0.85);
      const ped = this.createPedEntity(
        col.x,
        col.z,
        ang,
        'beg',
        shirts[(idx * 2 + 5) % shirts.length],
        pants[(idx + 1) % pants.length],
        skins[(idx + 2) % skins.length],
        1.4,
        npcVariantSeq++,
      );
      const props = buildBeggarPropsMesh();
      props.position.set(
        col.x + Math.sin(ang) * 0.55,
        ped.y,
        col.z + Math.cos(ang) * 0.55,
      );
      props.rotation.y = ang;
      this.scene.add(props);
      ped.begProps = props;
    });

    // 5. Roadside Music-Playing Sitting NPCs with Stereo Boomboxes (3 spots, 1 uploaded song each)
    const djSpots: Array<{ x: number; z: number; ang: number; trackIndex: number; variant: number }> = [
      { x: 84.5, z: -24.5, ang: -Math.PI * 0.5, trackIndex: 0, variant: 9 }, // Ocean Drive near Palm Villa (Headphones DJ)
      { x: -12.0, z: 4.0, ang: 0, trackIndex: 1, variant: 2 },              // Midtown Palm Park Christmas Tree Plaza (Pink twin-tails)
      { x: 36.5, z: 34.0, ang: -Math.PI * 0.5, trackIndex: 2, variant: 6 },  // Downtown / South Avenue Sidewalk (Cyan headband)
    ];
    djSpots.forEach((spot, idx) => {
      const col = this.resolveBuildingCollision(spot.x, spot.z, 0.85);
      const ped = this.createPedEntity(
        col.x,
        col.z,
        spot.ang,
        'music_sit',
        idx === 0 ? 0xef4444 : idx === 1 ? 0x10b981 : 0xf59e0b, // Festive holiday outfits
        0x0f172a,
        skins[(idx + 1) % skins.length],
        1.4,
        spot.variant,
      );
      const boombox = buildBoomboxPropsMesh();
      const bx = col.x + Math.sin(spot.ang) * 0.65;
      const bz = col.z + Math.cos(spot.ang) * 0.65;
      boombox.group.position.set(bx, ped.y, bz);
      boombox.group.rotation.y = spot.ang;
      this.scene.add(boombox.group);
      ped.boombox = boombox;
      ped.trackIndex = spot.trackIndex;
      ped.songTitle = STREET_SONGS[spot.trackIndex]?.title ?? 'Street Beat';
      ped.boomboxPos = { x: bx, y: ped.y + 0.5, z: bz };
    });

    // 6. Initially seated NPCs relaxing on Valentine Heart Plaza, Midtown Park & Ocean Drive chairs
    const initialChairIndices = [0, 1, 4, 11];
    initialChairIndices.forEach((cIdx, idx) => {
      const chair = this.world.chairs[cIdx];
      if (!chair || this.chairOccupants.has(chair.id)) return;
      const ped = this.createPedEntity(
        chair.x + Math.sin(chair.rotY) * 0.06,
        chair.z + Math.cos(chair.rotY) * 0.06,
        chair.rotY,
        'sit',
        shirts[(idx * 3 + 2) % shirts.length],
        pants[idx % pants.length],
        skins[idx % skins.length],
        1.65,
        npcVariantSeq++,
      );
      ped.sitChair = chair;
      ped.behaviorTimer = 18 + idx * 5;
      this.chairOccupants.set(chair.id, ped.id);
    });

    // 7. Contractor / Client NPCs who walk up and offer paid jobs to the player
    const jobOffers: Array<{
      x: number;
      z: number;
      kind: JobKind;
      title: string;
      subtitle: string;
      reward: number;
      targetX: number;
      targetZ: number;
      targetLabel: string;
    }> = [
      {
        x: 84.0,
        z: 14.0,
        kind: 'delivery',
        title: 'VIP Rush Package',
        subtitle: 'Deliver urgent briefcase to Vice Airport Terminal',
        reward: 1150,
        targetX: AIRPORT_BOUNDS.terminalX + 8,
        targetZ: AIRPORT_BOUNDS.terminalZ,
        targetLabel: 'Vice Airport Terminal',
      },
      {
        x: -14.0,
        z: 18.0,
        kind: 'taxi',
        title: 'Executive City Ride',
        subtitle: 'Drive VIP client safely to Palm Villa Estate',
        reward: 950,
        targetX: 84,
        targetZ: -12,
        targetLabel: 'Ocean Drive Palm Villa',
      },
      {
        x: 118.0,
        z: 8.0,
        kind: 'boat_ferry',
        title: 'Island Charter Cargo',
        subtitle: 'Sail supply crate across Vice Bay to Palm Key Island',
        reward: 1550,
        targetX: OUTER_ISLANDS[0].dockX,
        targetZ: OUTER_ISLANDS[0].dockZ,
        targetLabel: `${OUTER_ISLANDS[0].name} Dock`,
      },
      {
        x: 84.0,
        z: 56.0,
        kind: 'delivery',
        title: 'Auto Parts Express',
        subtitle: 'Deliver dealership parts to North Harbor Pier',
        reward: 1050,
        targetX: PIERS[3].x,
        targetZ: PIERS[3].z + 8,
        targetLabel: 'North Harbor Pier',
      },
    ];
    jobOffers.forEach((offer, idx) => {
      const col = this.resolveBuildingCollision(offer.x, offer.z, 0.85);
      const ped = this.createPedEntity(
        col.x,
        col.z,
        0,
        'job_offer',
        0x0f172a,
        0x334155,
        skins[idx % skins.length],
        1.85,
        npcVariantSeq++,
      );
      if (ped.rig.jobBriefcase) {
        ped.rig.jobBriefcase.visible = true;
      }
      ped.jobOffer = {
        npcId: ped.id,
        kind: offer.kind,
        title: offer.title,
        subtitle: offer.subtitle,
        reward: offer.reward,
        targetX: offer.targetX,
        targetZ: offer.targetZ,
        targetLabel: offer.targetLabel,
      };
    });

    // 8. Roaming Rival NPC Gangster Squads across all 5 rival gangs (10 squads, Bosses + growing waves)
    let squadIdx = 0;
    (['vipers', 'syndicate', 'jackals', 'skulls', 'yakuza'] as const).forEach((gangId) => {
      GANG_CONFIG[gangId].squadCenters.forEach(([sx, sz], subIdx) => {
        const squadId = `${gangId}_${subIdx + 1}`;
        this.squadWaves.set(squadId, 1);
        this.spawnGangSquad(gangId, squadId, sx, sz, npcVariantSeq + squadIdx * 4);
        squadIdx++;
      });
    });
  }

  private spawnIndianSkyCitizens(): void {
    const indianColors = [
      { shirt: 0xf97316, pants: 0xfef3c7 }, // Saffron Kurta & Cream Dhoti
      { shirt: 0xec4899, pants: 0xfde047 }, // Rani Pink Saree/Kurta & Gold
      { shirt: 0x059669, pants: 0xf8fafc }, // Emerald Kurta & White Churidar
      { shirt: 0x4f46e5, pants: 0xf59e0b }, // Royal Indigo & Marigold
      { shirt: 0xdc2626, pants: 0xfef08a }, // Crimson Festive & Gold
      { shirt: 0x0284c7, pants: 0xf8fafc }, // Peacock Blue & Ivory
      { shirt: 0x9333ea, pants: 0xfde68a }, // Amethyst & Silk Cream
    ];
    const skins = [0xc68642, 0xb8763b, 0xd49b78, 0x8d5524];

    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.25;
      const dist = 16 + (i % 4) * 9.5;
      const sx = SKY_PLANET_POS.x + Math.cos(ang) * dist;
      const sz = SKY_PLANET_POS.z + Math.sin(ang) * dist;
      const col = this.resolveBuildingCollision(sx, sz, 0.9, SKY_PLANET_POS.deckY);
      const pal = indianColors[i % indianColors.length];
      const rig = buildCharacterMesh(pal.shirt, pal.pants, skins[i % skins.length], this.textures, false, {
        npcVariant: i,
        indianStyle: true,
      });
      rig.root.position.set(col.x, SKY_PLANET_POS.deckY, col.z);
      rig.root.rotation.y = ang + Math.PI * 0.5;
      this.scene.add(rig.root);

      this.pedestrians.push({
        id: `bheriyan_${Math.random().toString(36).slice(2, 9)}`,
        rig,
        x: col.x,
        y: SKY_PLANET_POS.deckY,
        z: col.z,
        rotY: ang + Math.PI * 0.5,
        speed: 1.55 + (i % 3) * 0.25,
        walkPhase: Math.random() * Math.PI * 2,
        behavior: 'walk',
        behaviorTimer: 6 + Math.random() * 8,
        partner: null,
        attackCooldown: 0.5,
        punchAnim: 0,
        staggerTimer: 0,
        hp: 110,
        fleeTimer: 0,
        gratefulTimer: 0,
        deadTimer: 0,
        giveCooldown: 0,
        recruitDeclinedTimer: 0,
        onSkyPlanet: true,
      });
    }
  }

  private initChristmasSnow(): void {
    const count = this.isSoftwareGl ? 240 : 620;
    const positions = new Float32Array(count * 3);
    const vels = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = this.playerX + (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 34;
      positions[i * 3 + 2] = this.playerZ + (Math.random() - 0.5) * 90;
      vels[i * 2] = 2.6 + Math.random() * 2.2; // fall speed
      vels[i * 2 + 1] = Math.random() * Math.PI * 2; // sway phase
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.24,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.snowGeo = geo;
    this.snowMat = mat;
    this.snowPoints = pts;
    this.snowVelocities = vels;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextStatus(true);
  };

  private handleContextRestored = (): void => {
    this.onContextStatus(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    this.keys.add(e.code);

    if (e.code === 'KeyF' || e.code === 'KeyE') {
      this.handleInteractAction();
    } else if (e.code === 'KeyC') {
      this.cycleCameraMode();
    } else if (e.code === 'KeyR') {
      this.cameraYawOffset = 0;
      this.cameraPitchOffset = 0.28;
      this.cameraZoom = 1.0;
    } else if (e.code === 'KeyG') {
      this.toggleDance();
    } else if (e.code === 'KeyV') {
      this.toggleBegging();
    } else if (e.code === 'KeyT') {
      this.toggleTaxiMode();
    } else if (e.code === 'KeyB') {
      this.cyclePlayerWoofer(1);
    } else if (e.code === 'KeyK') {
      this.startFishing();
    } else if (e.code === 'KeyY') {
      this.recruitNearbyNpc(true);
    } else if (e.code === 'KeyN') {
      this.recruitNearbyNpc(false);
    } else if (e.code === 'KeyX') {
      if (this.activeVehicle?.isHeli) {
        this.heliDescend = true;
      } else if (this.isFlyingHero) {
        this.heroFlyDescend = true;
      } else {
        this.startNearbyGangFight();
      }
    } else if (e.code === 'KeyZ') {
      this.useHeroPower();
    } else if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
      if (this.activeVehicle?.isHeli) {
        this.heliDescend = true;
      } else if (this.isFlyingHero) {
        this.heroFlyDescend = true;
      }
    } else if (e.code === 'KeyQ') {
      this.cycleWeapon(1);
    } else if (e.code === 'Digit1') {
      this.switchWeapon('fists');
    } else if (e.code === 'Digit2') {
      this.switchWeapon('pistol');
    } else if (e.code === 'Digit3') {
      this.switchWeapon('smg');
    } else if (e.code === 'Digit4') {
      this.switchWeapon('shotgun');
    } else if (e.code === 'Digit5') {
      this.switchWeapon('carbine');
    } else if (e.code === 'Digit6' && this.ownedWeapons.includes('gold_deagle')) {
      this.switchWeapon('gold_deagle');
    } else if (e.code === 'Digit7' && this.ownedWeapons.includes('sniper')) {
      this.switchWeapon('sniper');
    } else if (e.code === 'Digit8' && this.ownedWeapons.includes('minigun')) {
      this.switchWeapon('minigun');
    } else if (e.code === 'KeyJ' || e.code === 'Enter') {
      this.isFiring = true;
      if (this.activeVehicle && (this.activeVehicle.isTank || this.activeVehicle.isHeli)) {
        this.fireVehicleWeapon();
      } else if (!WEAPONS[this.currentWeapon].automatic) {
        this.fireWeapon();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyJ' || e.code === 'Enter') {
      this.isFiring = false;
    }
    if (e.code === 'KeyX' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
      this.heliDescend = false;
      this.heroFlyDescend = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.cameraZoom = THREE.MathUtils.clamp(this.cameraZoom + e.deltaY * 0.0011, 0.65, 2.35);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.camPointerId !== null) return;
    this.audio.unlock();
    this.camPointerId = e.pointerId;
    this.isDraggingCam = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingCam || e.pointerId !== this.camPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const isRightOrMiddle = (e.buttons & 2) !== 0 || (e.buttons & 4) !== 0;
    const useOrbit360 =
      this.cameraMode === 'orbit360' ||
      isRightOrMiddle ||
      Boolean(this.activeVehicle) ||
      Boolean(this.pilotingShip) ||
      Boolean(this.seatedChair) ||
      this.isDancing ||
      this.isFlyingHero;
    const sens = e.pointerType === 'touch' ? 0.0092 : 0.0072;
    if (useOrbit360) {
      // Full 360-degree free orbit around player, chair, dancer, flying hero, or vehicle
      this.cameraYawOffset -= dx * sens;
    } else {
      // Standard Chase mode on foot: drag screen to rotate player by hand
      this.playerRotY -= dx * sens;
      this.cameraYawOffset = 0;
    }
    this.cameraPitchOffset = THREE.MathUtils.clamp(this.cameraPitchOffset + dy * 0.0052, -0.88, 1.25);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.camPointerId) return;
    if (
      this.isDraggingCam &&
      !this.pilotingShip &&
      !this.seatedChair &&
      e.button === 0 &&
      e.type === 'pointerup'
    ) {
      const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
      if (moved < 6) {
        if (this.activeVehicle && (this.activeVehicle.isTank || this.activeVehicle.isHeli)) {
          this.fireVehicleWeapon();
        } else if (!this.activeVehicle) {
          this.fireWeapon();
        }
      }
    }
    this.isDraggingCam = false;
    this.camPointerId = null;
  };

  public setTouchControl(
    control: 'forward' | 'backward' | 'left' | 'right' | 'drift',
    active: boolean,
  ): void {
    this.audio.unlock();
    this.touchControls[control] = active;
  }

  public setAnalogMove(x: number, y: number): void {
    if (Math.abs(x) > 0.01 || Math.abs(y) > 0.01) {
      this.audio.unlock();
    }
    this.analogMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.analogMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public triggerJump(): void {
    this.audio.unlock();
    this.jumpQueued = true;
  }

  public setHeliAscend(active: boolean): void {
    this.audio.unlock();
    this.heliAscend = active;
  }

  public setHeliDescend(active: boolean): void {
    this.audio.unlock();
    this.heliDescend = active;
  }

  public setHeroFlyAscend(active: boolean): void {
    this.audio.unlock();
    this.heroFlyAscend = active;
    if (active && this.equippedHeroPower !== 'none') {
      const spec = HERO_POWERS.find((h) => h.id === this.equippedHeroPower);
      if (spec?.canFly) {
        this.isFlyingHero = true;
        this.playerGrounded = false;
      }
    }
  }

  public setHeroFlyDescend(active: boolean): void {
    this.audio.unlock();
    this.heroFlyDescend = active;
  }

  public setFiring(active: boolean): void {
    this.audio.unlock();
    this.isFiring = active;
    if (active) {
      if (this.activeVehicle && (this.activeVehicle.isTank || this.activeVehicle.isHeli)) {
        this.fireVehicleWeapon();
      } else if (!WEAPONS[this.currentWeapon].automatic) {
        this.fireWeapon();
      }
    }
  }

  public switchWeapon(weapon: WeaponId): void {
    this.audio.unlock();
    if (!this.ownedWeapons.includes(weapon)) {
      this.showToast(`Locked: ${WEAPONS[weapon].name}`, 'Visit Ammu-Vice Armory to purchase', 'warning', 2.4);
      return;
    }
    this.currentWeapon = weapon;
    this.syncEquippedWeaponMesh();
    this.showToast(`Equipped ${WEAPONS[weapon].name}`, undefined, 'neutral', 1.8);
  }

  public cycleWeapon(dir: 1 | -1 = 1): WeaponId {
    const unlocked = WEAPON_ORDER.filter((id) => this.ownedWeapons.includes(id));
    const idx = unlocked.indexOf(this.currentWeapon);
    const next = unlocked[(idx + dir + unlocked.length) % unlocked.length] ?? 'fists';
    this.switchWeapon(next);
    return next;
  }

  private syncEquippedWeaponMesh(): void {
    for (const id of WEAPON_ORDER) {
      const m = this.playerRig.weaponMeshes[id];
      if (m) {
        m.visible =
          !this.inWater &&
          !this.isDancing &&
          !this.isBegging &&
          !this.seatedChair &&
          !this.isFishing &&
          id === this.currentWeapon;
      }
    }
  }

  public toggleDance(): boolean {
    this.audio.unlock();
    if (this.activeVehicle || this.pilotingShip || this.inWater || this.activeLiftRide || this.wastedTimer > 0) {
      this.isDancing = false;
      this.syncEquippedWeaponMesh();
      return false;
    }
    if (this.seatedChair) {
      this.standUpFromChair();
    }
    this.isDancing = !this.isDancing;
    if (this.isDancing) {
      this.dancePhase = 0;
      this.isFiring = false;
    }
    this.syncEquippedWeaponMesh();
    return this.isDancing;
  }

  public setPlayerWooferTrack(trackIndex: number): void {
    this.audio.unlock();
    if (trackIndex < -1 || trackIndex >= STREET_SONGS.length) {
      trackIndex = -1;
    }
    this.playerWooferTrack = trackIndex;
    this.audio.setPlayerWooferTrack(trackIndex);
    if (trackIndex >= 0) {
      this.showToast(`Woofer: ${STREET_SONGS[trackIndex].title}`, 'Press B to switch track', 'reward', 2.4);
    } else {
      this.showToast('Personal Woofer Off', undefined, 'neutral', 1.8);
    }
  }

  public cyclePlayerWoofer(dir: 1 | -1 = 1): number {
    const total = STREET_SONGS.length + 1;
    const curSlot = this.playerWooferTrack + 1;
    const nextSlot = (curSlot + dir + total) % total;
    const nextTrack = nextSlot - 1;
    this.setPlayerWooferTrack(nextTrack);
    return nextTrack;
  }

  public triggerInteract(): void {
    this.audio.unlock();
    this.handleInteractAction();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    this.dayCycleSec = tod === 'day' ? 135 : tod === 'night' ? 450 : 272;
    const focusX = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const focusZ = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    this.updateDayNightCycle(0, focusX, focusZ);
    this.persistSaveData();
  }

  private getClockLabel(): string {
    const totalHours = ((this.dayCycleSec / DAY_NIGHT_FULL_CYCLE_SEC) * 24 + 6) % 24;
    const hh = Math.floor(totalHours);
    const mm = Math.floor((totalHours - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  // Continuous 5-minute Day (0..300s) & 5-minute Night (300..600s) atmospheric cycle
  private updateDayNightCycle(dt: number, focusX: number, focusZ: number): void {
    this.dayCycleSec = (this.dayCycleSec + dt) % DAY_NIGHT_FULL_CYCLE_SEC;
    const phase = this.dayCycleSec / DAY_NIGHT_FULL_CYCLE_SEC; // 0..0.5 = Day, 0.5..1.0 = Night

    // Smooth solar elevation across [0..1] cycle
    const sunAngle = phase * Math.PI * 2;
    const rawElev = Math.sin(sunAngle); // +1 at noon (0.25), 0 at dusk (0.5), -1 at midnight (0.75)
    const nightFactor = THREE.MathUtils.smoothstep(-rawElev, -0.06, 0.22);

    // Sky palette blending across Dawn -> Day -> Sunset -> Night
    if (phase < 0.08) {
      const k = phase / 0.08;
      _skyTop.lerpColors(C_DAWN_TOP, C_DAY_TOP, k);
      _skyHoriz.lerpColors(C_DAWN_HORIZ, C_DAY_HORIZ, k);
      _sunCol.lerpColors(C_SUN_GOLD, C_SUN_DAY, k);
      _oceanCol.lerpColors(C_OCEAN_SUNSET, C_OCEAN_DAY, k);
    } else if (phase < 0.4) {
      _skyTop.copy(C_DAY_TOP);
      _skyHoriz.copy(C_DAY_HORIZ);
      _sunCol.copy(C_SUN_DAY);
      _oceanCol.copy(C_OCEAN_DAY);
    } else if (phase < 0.5) {
      const k = (phase - 0.4) / 0.1;
      _skyTop.lerpColors(C_DAY_TOP, C_SUNSET_TOP, k);
      _skyHoriz.lerpColors(C_DAY_HORIZ, C_SUNSET_HORIZ, k);
      _sunCol.lerpColors(C_SUN_DAY, C_SUN_GOLD, k);
      _oceanCol.lerpColors(C_OCEAN_DAY, C_OCEAN_SUNSET, k);
    } else if (phase < 0.57) {
      const k = (phase - 0.5) / 0.07;
      _skyTop.lerpColors(C_SUNSET_TOP, C_NIGHT_TOP, k);
      _skyHoriz.lerpColors(C_SUNSET_HORIZ, C_NIGHT_HORIZ, k);
      _sunCol.lerpColors(C_SUN_GOLD, C_MOON, k);
      _oceanCol.lerpColors(C_OCEAN_SUNSET, C_OCEAN_NIGHT, k);
    } else if (phase < 0.93) {
      _skyTop.copy(C_NIGHT_TOP);
      _skyHoriz.copy(C_NIGHT_HORIZ);
      _sunCol.copy(C_MOON);
      _oceanCol.copy(C_OCEAN_NIGHT);
    } else {
      const k = (phase - 0.93) / 0.07;
      _skyTop.lerpColors(C_NIGHT_TOP, C_DAWN_TOP, k);
      _skyHoriz.lerpColors(C_NIGHT_HORIZ, C_DAWN_HORIZ, k);
      _sunCol.lerpColors(C_MOON, C_SUN_GOLD, k);
      _oceanCol.lerpColors(C_OCEAN_NIGHT, C_OCEAN_SUNSET, k);
    }

    // Track discrete TimeOfDay label for HUD & lights
    if (nightFactor > 0.55) {
      this.timeOfDay = 'night';
    } else if (phase < 0.075 || (phase >= 0.41 && phase <= 0.54) || phase >= 0.94) {
      this.timeOfDay = 'sunset';
    } else {
      this.timeOfDay = 'day';
    }

    // Sun / Moon orbital vectors
    const activeSin = rawElev >= 0 ? rawElev : -rawElev;
    _sunDir.set(Math.cos(sunAngle) * 0.85, Math.max(0.14, activeSin * 0.92), -0.48).normalize();
    _moonDir.set(-Math.cos(sunAngle) * 0.78, Math.max(0.24, activeSin * 0.88), -0.44).normalize();

    // Update Sky Dome Shader
    this.world.skyDome.position.set(focusX, 0, focusZ);
    this.world.skyUniforms.uTopColor.value.copy(_skyTop);
    this.world.skyUniforms.uHorizonColor.value.copy(_skyHoriz);
    this.world.skyUniforms.uSunColor.value.copy(_sunCol);
    this.world.skyUniforms.uSunDir.value.copy(_sunDir);
    this.world.skyUniforms.uMoonDir.value.copy(_moonDir);
    this.world.skyUniforms.uNightFactor.value = nightFactor;
    this.world.skyUniforms.uTime.value = this.clock.elapsedTime;

    // Update Fog seamlessly with horizon (kept clear enough for outer islands & snow-capped peaks)
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyHoriz);
      this.scene.fog.density = THREE.MathUtils.lerp(0.00095, 0.00165, nightFactor);
    }

    // Update Three-Point + Hemisphere Lighting
    _hemiSky.copy(_skyTop).lerp(_skyHoriz, 0.55);
    _hemiGround.setHex(0x6b5c49).lerp(_oceanCol, nightFactor * 0.8);
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.62, nightFactor);

    _sunLightCol.copy(_sunCol);
    this.sunLight.color.copy(_sunLightCol);
    this.sunLight.intensity = THREE.MathUtils.lerp(2.15, 0.92, nightFactor);
    this.sunLight.target.position.set(focusX, 0, focusZ);
    this.sunLight.position.set(
      focusX + _sunDir.x * 130,
      Math.max(46, _sunDir.y * 135),
      focusZ + _sunDir.z * 130,
    );

    _rimCol.setHex(0xdbeafe).lerp(new THREE.Color(0xf472b6), nightFactor * 0.72);
    this.rimLight.color.copy(_rimCol);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.45, 0.52, nightFactor);

    // Update Ocean PBR base & atmospheric water uniforms
    this.world.oceanMaterial.color.copy(_oceanCol);
    this.world.oceanUniforms.uNightFactor.value = nightFactor;
    this.world.oceanUniforms.uSunDir.value.copy(_sunDir);
    this.world.oceanUniforms.uMoonDir.value.copy(_moonDir);
    this.world.oceanUniforms.uSunColor.value.copy(_sunCol);
    this.world.oceanUniforms.uHorizonColor.value.copy(_skyHoriz);

    // Night illumination on streetlamps, warm light pools, skyscraper windows, and ship bridges
    const sunsetWarmth = Math.max(nightFactor, this.timeOfDay === 'sunset' ? 0.45 : 0);
    this.world.streetLampMat.emissiveIntensity = THREE.MathUtils.lerp(0.08, 2.2, sunsetWarmth);
    this.world.streetLampGlowMat.opacity = THREE.MathUtils.lerp(0.03, 0.44, sunsetWarmth);
    const windowGlow = THREE.MathUtils.lerp(0.04, 1.0, nightFactor + (this.timeOfDay === 'sunset' ? 0.22 : 0));
    for (const m of this.world.buildingNightMaterials) {
      m.emissiveIntensity = windowGlow;
    }
    for (const ship of this.ships) {
      ship.rig.cabinGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.25, 1.85, sunsetWarmth);
    }

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 1.18, nightFactor);
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'orbit360', 'hood', 'aerial', 'sky'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.setCameraMode(next);
    return next;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'chase' && !this.seatedChair && !this.isDancing) {
      this.cameraYawOffset = 0;
    }
    if (mode === 'sky') {
      this.cameraPitchOffset = -0.78;
      this.showToast('Sky View Camera', 'Look up at stars, shooting stars, planes & alien UFOs', 'neutral', 2.6);
    } else if (this.cameraPitchOffset < -0.25) {
      this.cameraPitchOffset = 0.28;
    }
    if (mode === 'orbit360') {
      this.showToast('360° Free Camera', 'Drag screen up to look at sky · Scroll to zoom', 'neutral', 2.4);
    }
  }

  public setRadioStation(station: RadioStation): void {
    this.radioStation = station;
    this.audio.setRadioStation(station);
    this.persistSaveData();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    return next;
  }

  public spawnPlayerRide(kind: VehicleKind): void {
    this.audio.unlock();
    const colors: Record<VehicleKind, number> = {
      supercar: 0xf8fafc,
      hypercar: 0xc026d3,
      reno_mecha: 0xdc2626,
      angel_wing: 0xf472b6,
      sportbike: 0x16a34a,
      offroad: 0x18181b,
      muscle: 0x111827,
      police: 0x111827,
      taxi: 0xfacc15,
      suv: 0xf8fafc,
      coupe: 0x3b82f6,
      tank: 0x3f6212,
      chopper: 0x0f172a,
      speedboat: 0x0ea5e9,
      jetski: 0xf43f5e,
    };
    const spec = VEHICLE_SPECS[kind];
    const isBoat = Boolean(spec.isBoat);
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    let rot = this.activeVehicle ? this.activeVehicle.rotY : this.playerRotY;

    let spawnX = THREE.MathUtils.clamp(
      px + Math.cos(rot) * 4.6,
      ISLAND_CENTER_X - WORLD_PLAY_BOUND + 6,
      ISLAND_CENTER_X + WORLD_PLAY_BOUND - 6,
    );
    let spawnZ = THREE.MathUtils.clamp(
      pz - Math.sin(rot) * 4.6,
      ISLAND_CENTER_Z - WORLD_PLAY_BOUND + 6,
      ISLAND_CENTER_Z + WORLD_PLAY_BOUND - 6,
    );

    if (isBoat) {
      // If player is inland, launch boat right next to the East Vice Marina Pier
      if (islandTerrainHeightAt(spawnX, spawnZ) > WATER_LEVEL - 0.15) {
        spawnX = 228;
        spawnZ = 21;
        rot = Math.PI / 2;
      }
      const v = this.spawnVehicle(kind, colors[kind], spawnX, spawnZ, rot, false);
      this.enterVehicle(v);
      this.showToast(`Launched ${spec.name}`, 'Throttle with W / Joystick · Turn out to Vice Bay', 'neutral', 3.5);
      return;
    }

    const onSkyPlanet = this.playerY >= SKY_PLANET_POS.deckY - 4.5 && skyPlanetHeightAt(px, pz) > 0;

    // If spawning a land vehicle/heli while out swimming/boating, place it back on Ocean Drive (unless on Sky Planet)
    if (!onSkyPlanet && islandTerrainHeightAt(spawnX, spawnZ) < WATER_LEVEL) {
      spawnX = 96;
      spawnZ = 6;
      rot = Math.PI;
    }
    const safeCol = this.resolveBuildingCollision(
      spawnX,
      spawnZ,
      spec.halfWidth + 0.8,
      onSkyPlanet ? SKY_PLANET_POS.deckY : 0,
    );
    spawnX = safeCol.x;
    spawnZ = safeCol.z;

    const v = this.spawnVehicle(kind, colors[kind], spawnX, spawnZ, rot, false);
    if (onSkyPlanet) {
      v.y = SKY_PLANET_POS.deckY;
      v.rig.root.position.set(v.x, v.y, v.z);
    }
    this.enterVehicle(v);
    if (v.isHeli) {
      this.showToast(`Launched ${spec.name}`, 'Space Fly Up · X/Ctrl Descend · Tap/J Fire Guns', 'neutral', 3.8);
    } else if (v.isTank) {
      this.showToast(`Deployed ${spec.name}`, 'Click / J Fire Explosive Cannon · 1500 Armor HP', 'neutral', 3.8);
    } else {
      this.showToast(`Delivered ${spec.name}`, 'Hold Space to drift · Shift for turbo boost', 'neutral', 3.5);
    }
  }

  public startMissionById(missionId: string): void {
    this.audio.unlock();
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    this.beginMission(def);
  }

  private beginMission(def: MissionDef): void {
    this.activeMission = {
      def,
      stepIndex: 0,
      timeLeftSec: def.timeLimitSec,
    };
    if (def.wantedStarsOnStart > 0) {
      this.raiseWantedLevel(def.wantedStarsOnStart);
    }
    this.updateMissionBeaconVisual();
    this.showToast(`Contract Active: ${def.title}`, def.subtitle, 'neutral', 4.5);
  }

  private updateMissionBeaconVisual(): void {
    if (!this.activeMission) {
      this.missionWaypointMesh.visible = false;
      return;
    }
    const wp = this.activeMission.def.waypoints[this.activeMission.stepIndex];
    const y = this.world.groundHeightAt(wp.x, wp.z, this.world.ramps);
    this.missionWaypointMesh.position.set(wp.x, y, wp.z);
    this.missionWaypointMesh.visible = true;
  }

  private handleInteractAction(): void {
    if (this.wastedTimer > 0) return;

    // 0. If currently sitting on a chair, stand up cleanly
    if (this.seatedChair) {
      this.standUpFromChair();
      return;
    }

    // 1. If currently steering a large ship, step back onto its walkable deck
    if (this.pilotingShip) {
      const s = this.pilotingShip;
      this.pilotingShip = null;
      this.boardedShip = s;
      const cosY = Math.cos(s.rotY);
      const sinY = Math.sin(s.rotY);
      this.playerX = s.x + s.rig.boardPos.x * cosY + s.rig.boardPos.z * sinY;
      this.playerZ = s.z - s.rig.boardPos.x * sinY + s.rig.boardPos.z * cosY;
      this.playerY = s.y + s.rig.deckY;
      this.playerVx = 0;
      this.playerVy = 0;
      this.playerVz = 0;
      this.playerGrounded = true;
      this.cameraYawOffset = 0;
      this.syncEquippedWeaponMesh();
      this.showToast(`Left Helm of ${s.rig.name}`, 'Walk deck freely or dive overboard to swim', 'neutral', 3.0);
      return;
    }

    // 2. If driving a boat right next to a large ship, board the ship directly
    if (this.activeVehicle) {
      if (this.activeVehicle.isBoat) {
        const nearbyShip = this.findNearestShip(6.0);
        if (nearbyShip) {
          this.boardShip(nearbyShip);
          return;
        }
      }

      // Exit car/boat/tank/chopper to driver's left side
      const v = this.activeVehicle;
      v.rig.playerDriverGroup.visible = false;
      this.activeVehicle = null;
      this.heliAscend = false;
      this.heliDescend = false;
      this.taxiMode = false;
      this.taxiPassengerCount = 0;
      this.syncVehiclePassengerMeshes();
      this.playerX = v.x + Math.cos(v.rotY) * (v.isBoat ? 2.4 : v.isTank || v.isHeli ? 2.8 : 2.1);
      this.playerZ = v.z - Math.sin(v.rotY) * (v.isBoat ? 2.4 : v.isTank || v.isHeli ? 2.8 : 2.1);
      const groundY = this.getFloorHeightForEntity(this.playerX, this.playerZ, v.y);
      this.inWater = groundY < WATER_LEVEL - 0.14 && v.y < WATER_LEVEL + 2;
      this.playerY = this.inWater ? WATER_LEVEL - 0.5 : Math.max(groundY, v.isHeli ? v.y : groundY);
      this.playerRotY = v.rotY;
      this.cameraYawOffset = 0;
      this.playerVx = v.vx * 0.2;
      this.playerVz = v.vz * 0.2;
      this.playerVy = 0;
      this.syncEquippedWeaponMesh();
      this.playerRig.root.visible = true;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.audio.playDoorSlam();
      return;
    }

    // 3. If standing on a large ship deck, take the helm to captain it!
    if (this.boardedShip) {
      this.pilotingShip = this.boardedShip;
      this.pilotingShip.manualControl = true;
      this.cameraYawOffset = 0;
      this.syncEquippedWeaponMesh();
      this.showToast(
        `Captaining ${this.pilotingShip.rig.name}`,
        'WASD / Joystick to steer · Press F to return to deck',
        'neutral',
        3.5,
      );
      return;
    }

    // 4. Check nearby large ship when swimming in the ocean
    const nearestShip = this.findNearestShip(5.8);
    if (nearestShip) {
      this.boardShip(nearestShip);
      return;
    }

    // 5. Check nearby car / boat (checked with centerline spine distance so all doors/bumpers work reliably)
    const nearest = this.findNearestVehicle(5.8);
    if (nearest) {
      this.enterVehicle(nearest);
      return;
    }

    // 6. Check nearby mission beacon
    if (!this.activeMission) {
      for (const m of MISSIONS) {
        const dist = Math.hypot(this.playerX - m.startX, this.playerZ - m.startZ);
        if (dist < 4.5) {
          this.beginMission(m);
          return;
        }
      }
    }

    // 6B. Check nearby Skyscraper Glass Lift (Street or Rooftop call pad)
    const liftMatch = this.findNearestLift(3.5);
    if (liftMatch && !this.activeLiftRide) {
      const { lift, atTop } = liftMatch;
      this.isDancing = false;
      this.syncEquippedWeaponMesh();
      const targetY = atTop ? 0.15 : lift.roofY;
      this.activeLiftRide = { lift, targetY, goingUp: !atTop };
      this.playerX = lift.shaftX;
      this.playerZ = lift.shaftZ;
      this.playerY = atTop ? lift.roofY : 0.15;
      lift.cabY = this.playerY;
      lift.rig.cab.position.y = lift.cabY;
      this.playerVx = 0;
      this.playerVy = 0;
      this.playerVz = 0;
      this.audio.playDoorSlam();
      this.showToast(
        atTop ? `Descending ${lift.label}` : `Ascending ${lift.label}`,
        atTop ? 'Returning to Street Level' : 'Riding to Sky Observation Deck',
        'neutral',
        2.5,
      );
      return;
    }

    // 7. Check nearby roadside shop (Auto / Weapon Armory / Clothes Boutique)
    const shop = this.findNearestShop(4.8);
    if (shop) {
      this.onOpenShop?.(shop);
      return;
    }

    // 7B. Check nearby NPC contractor offering a paid job
    const jobOfferNpc = this.findNearestJobOfferNpc(4.6);
    if (jobOfferNpc) {
      this.acceptNearbyJobOffer();
      return;
    }

    // 8. Check nearby Chair / Bench to sit down
    const chair = this.findNearestChair(2.6);
    if (chair) {
      this.sitOnChair(chair);
    }
  }

  private findNearestChair(maxDist = 2.6): ChairDef | null {
    if (
      this.activeVehicle ||
      this.boardedShip ||
      this.pilotingShip ||
      this.inWater ||
      this.activeLiftRide ||
      this.seatedChair
    ) {
      return null;
    }
    let best: ChairDef | null = null;
    let bestDist = maxDist;
    for (const chair of this.world.chairs) {
      if (this.chairOccupants.has(chair.id)) continue;
      const d = Math.hypot(this.playerX - chair.x, this.playerZ - chair.z);
      if (d < bestDist) {
        bestDist = d;
        best = chair;
      }
    }
    return best;
  }

  private sitOnChair(chair: ChairDef): void {
    this.isDancing = false;
    this.isFiring = false;
    this.seatedChair = chair;
    this.chairOccupants.set(chair.id, 'player');
    this.playerX = chair.x + Math.sin(chair.rotY) * 0.06;
    this.playerZ = chair.z + Math.cos(chair.rotY) * 0.06;
    const groundY = Math.max(0.02, this.world.groundHeightAt(chair.x, chair.z, this.world.ramps));
    this.playerY = groundY + chair.seatY - 0.72;
    this.playerRotY = chair.rotY;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerGrounded = true;
    this.syncEquippedWeaponMesh();
    this.showToast(
      chair.style === 'valentine' ? 'Relaxing at Valentine Heart Plaza' : 'Sitting Down',
      'Drag screen for 360° view · Press F or move to stand',
      'neutral',
      2.6,
    );
  }

  private standUpFromChair(): void {
    const chair = this.seatedChair;
    if (!chair) return;
    if (this.chairOccupants.get(chair.id) === 'player') {
      this.chairOccupants.delete(chair.id);
    }
    this.seatedChair = null;
    const stepX = chair.x + Math.sin(chair.rotY) * 0.88;
    const stepZ = chair.z + Math.cos(chair.rotY) * 0.88;
    const col = this.resolveBuildingCollision(stepX, stepZ, 0.55);
    this.playerX = col.x;
    this.playerZ = col.z;
    this.playerY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerGrounded = true;
    if (this.cameraMode === 'chase') {
      this.cameraYawOffset = 0;
    }
    this.syncEquippedWeaponMesh();
  }

  private findNearestLift(maxDist = 3.5): { lift: ElevatorDef; atTop: boolean } | null {
    if (this.activeVehicle || this.boardedShip || this.pilotingShip || this.inWater || this.activeLiftRide) {
      return null;
    }
    for (const lift of this.world.elevators) {
      if (this.playerY < 3.2) {
        const d = Math.hypot(this.playerX - lift.streetCallX, this.playerZ - lift.streetCallZ);
        if (d < maxDist) return { lift, atTop: false };
      } else if (Math.abs(this.playerY - lift.roofY) < 2.5) {
        const d = Math.hypot(this.playerX - lift.roofCallX, this.playerZ - lift.roofCallZ);
        if (d < maxDist) return { lift, atTop: true };
      }
    }
    return null;
  }

  private getFloorHeightForEntity(x: number, z: number, curY: number): number {
    let floorY = this.world.groundHeightAt(x, z, this.world.ramps);
    if (curY >= SKY_PLANET_POS.deckY - 4.5) {
      const skyY = skyPlanetHeightAt(x, z);
      if (skyY > floorY) {
        floorY = skyY;
      }
    }
    for (const lift of this.world.elevators) {
      if (curY >= lift.roofY - 1.8 && curY <= lift.roofY + 28) {
        const onRoof =
          Math.abs(x - lift.roofX) <= lift.roofHalfW &&
          Math.abs(z - lift.roofZ) <= lift.roofHalfD;
        const onBridge =
          x >= lift.roofX + lift.roofHalfW - 0.8 &&
          x <= lift.shaftX + 1.2 &&
          Math.abs(z - lift.shaftZ) <= 1.8;
        if ((onRoof || onBridge) && lift.roofY > floorY) {
          floorY = lift.roofY;
        }
      }
    }
    return floorY;
  }

  private boardShip(s: NauticShipEntity): void {
    if (this.activeVehicle) {
      this.activeVehicle.rig.playerDriverGroup.visible = false;
      this.activeVehicle = null;
    }
    this.boardedShip = s;
    this.pilotingShip = null;
    this.inWater = false;
    const cosY = Math.cos(s.rotY);
    const sinY = Math.sin(s.rotY);
    this.playerX = s.x + s.rig.boardPos.x * cosY + s.rig.boardPos.z * sinY;
    this.playerZ = s.z - s.rig.boardPos.x * sinY + s.rig.boardPos.z * cosY;
    this.playerY = s.y + s.rig.deckY;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerGrounded = true;
    this.playerRotY = s.rotY;
    this.cameraYawOffset = 0;
    this.syncEquippedWeaponMesh();
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerRotY;
    this.audio.playDoorSlam();
    this.showToast(`Boarded ${s.rig.name}`, 'Walk deck with NPC crew · Press F to steer ship', 'neutral', 3.5);
  }

  private findNearestShip(pad: number): NauticShipEntity | null {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    let best: NauticShipEntity | null = null;
    let bestDist = Infinity;

    for (const s of this.ships) {
      const dx = px - s.x;
      const dz = pz - s.z;
      if (Math.abs(dx) > s.rig.halfLength + pad + 2 || Math.abs(dz) > s.rig.halfLength + pad + 2) {
        continue;
      }
      const cos = Math.cos(s.rotY);
      const sin = Math.sin(s.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= s.rig.halfWidth + pad && Math.abs(lz) <= s.rig.halfLength + pad) {
        const d = Math.hypot(dx, dz);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
    }
    return best;
  }

  private enterVehicle(v: VehicleEntity): void {
    // Hijacking a police car raises wanted level; hijacking civilian traffic alerts nearby witnesses unless Mayor!
    if (v.isPolice && this.wantedLevel < 2 && !this.isMayor) {
      this.raiseWantedLevel(2);
    } else if (v.hasNpcDriver && !v.isPolice && !this.isMayor) {
      this.reportCrime(v.x, v.z, 1);
    }
    if (v.hasNpcDriver) {
      v.hasNpcDriver = false;
      v.rig.npcDriverGroup.visible = false;
      if (!v.isBoat && this.pedestrians.length < 55) {
        const exitX = v.x - Math.cos(v.rotY) * 2.0;
        const exitZ = v.z + Math.sin(v.rotY) * 2.0;
        const hijacked = this.createPedEntity(
          exitX,
          exitZ,
          Math.atan2(exitX - v.x, exitZ - v.z),
          'flee',
          v.isPolice ? 0x1e3a8a : 0x38bdf8,
          0x1e293b,
          0xd49b78,
          2.1,
        );
        hijacked.fleeTimer = 4.5;
      }
    }
    this.boardedShip = null;
    this.pilotingShip = null;
    this.heliAscend = false;
    this.heliDescend = false;
    this.isDancing = false;
    this.isBegging = false;
    if (this.playerRig.begProps) {
      this.playerRig.begProps.visible = false;
    }
    if (this.isFishing) {
      this.stopFishing();
    }
    if (this.seatedChair) this.standUpFromChair();
    this.syncEquippedWeaponMesh();
    v.isTraffic = false;
    v.chasing = false;
    const outfitDef = OUTFITS.find((o) => o.id === this.currentOutfit) ?? OUTFITS[0];
    if (v.rig.playerDriverShirtMat) {
      v.rig.playerDriverShirtMat.color.setHex(outfitDef.shirtHex);
    }
    v.rig.playerDriverGroup.visible = true;
    this.activeVehicle = v;
    this.taxiPassengerCount = 0;
    if (v.kind === 'taxi') {
      this.taxiMode = true;
      this.showToast('Vice Yellow Cab Ready', 'Slow down near street NPCs to pick up passengers!', 'neutral', 3.5);
    } else if (v.isTank) {
      this.taxiMode = false;
      this.showToast('Rhino Tank Armed', 'Rotate camera to aim turret · Click / J to fire cannon!', 'neutral', 3.6);
    } else if (v.isHeli) {
      this.taxiMode = false;
      this.showToast('Valkyrie Sky Chopper Ready', 'Space Fly Up · X/Ctrl Descend · Click / J Fire Guns!', 'neutral', 3.6);
    } else if (v.isBoat) {
      this.taxiMode = false;
      this.showToast('Marine Craft Ready', 'Pull near piers or island docks to board NPC passengers', 'neutral', 3.4);
    }
    this.cameraYawOffset = 0;
    this.playerRig.root.visible = false;
    this.audio.playDoorSlam();
    this.syncVehiclePassengerMeshes();
  }

  private findNearestVehicle(maxDist = 5.8): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);
      const halfSpine = v.kind === 'sportbike' ? 0.9 : v.isBoat ? 1.85 : 1.5;
      // Closest distance from player to vehicle centerline spine segment [-halfSpine, +halfSpine]
      const relX = this.playerX - v.x;
      const relZ = this.playerZ - v.z;
      const proj = THREE.MathUtils.clamp(relX * fwdX + relZ * fwdZ, -halfSpine, halfSpine);
      const closestX = v.x + fwdX * proj;
      const closestZ = v.z + fwdZ * proj;
      const d = Math.hypot(this.playerX - closestX, this.playerZ - closestZ);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private findNearestShop(maxDist = 4.8): ShopDef | null {
    if (this.activeVehicle || this.boardedShip || this.pilotingShip || this.inWater) return null;
    let best: ShopDef | null = null;
    let bestD = maxDist;
    for (const s of SHOPS) {
      const d = Math.hypot(s.entranceX - this.playerX, s.entranceZ - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  public buyVehicle(kind: VehicleKind): void {
    this.audio.unlock();
    const spec = VEHICLE_SPECS[kind];
    if (!this.ownedVehicles.includes(kind)) {
      if (this.cash < spec.price) {
        this.showToast('Insufficient Cash', `Need $${spec.price.toLocaleString()} for ${spec.name}`, 'warning', 2.5);
        return;
      }
      this.cash -= spec.price;
      this.ownedVehicles.push(kind);
      this.audio.playCashPickup();
      this.persistSaveData();
    }
    this.spawnPlayerRide(kind);
  }

  public buyWeapon(id: WeaponId): void {
    this.audio.unlock();
    const spec = WEAPONS[id];
    if (!this.ownedWeapons.includes(id)) {
      if (this.cash < spec.price) {
        this.showToast('Insufficient Cash', `Need $${spec.price.toLocaleString()} for ${spec.name}`, 'warning', 2.5);
        return;
      }
      this.cash -= spec.price;
      this.ownedWeapons.push(id);
      this.audio.playCashPickup();
      this.persistSaveData();
      this.showToast(`Purchased ${spec.name}`, 'Equipped & ready to fire', 'reward', 2.8);
    }
    this.currentWeapon = id;
    this.syncEquippedWeaponMesh();
  }

  public buyOutfit(id: OutfitId): void {
    this.audio.unlock();
    const def = OUTFITS.find((o) => o.id === id);
    if (!def) return;
    if (!this.ownedOutfits.includes(id)) {
      if (this.cash < def.price) {
        this.showToast('Insufficient Cash', `Need $${def.price.toLocaleString()} for ${def.name}`, 'warning', 2.5);
        return;
      }
      this.cash -= def.price;
      this.ownedOutfits.push(id);
      this.audio.playCashPickup();
      this.showToast(`Bought ${def.name}`, 'New Vice Coast style equipped', 'reward', 2.8);
    } else {
      this.showToast(`Wearing ${def.name}`, undefined, 'neutral', 2.0);
    }
    this.applyPlayerOutfit(id);
    this.applyHeroPowerVisuals();
    this.persistSaveData();
  }

  public buyHeroPower(id: Exclude<HeroPowerId, 'none'>): boolean {
    this.audio.unlock();
    const spec = HERO_POWERS.find((h) => h.id === id);
    if (!spec) return false;
    if (!this.ownedHeroPowers.includes(id)) {
      if (this.cash < spec.price) {
        this.showToast('Insufficient Cash', `Need $${spec.price.toLocaleString()} for ${spec.name}`, 'warning', 2.5);
        return false;
      }
      this.cash -= spec.price;
      this.ownedHeroPowers.push(id);
      this.audio.playCashPickup();
      this.showToast(`${spec.name} Unlocked!`, spec.powerDesc, 'reward', 3.4);
    }
    this.equipHeroPower(id);
    this.persistSaveData();
    return true;
  }

  public equipHeroPower(id: HeroPowerId): void {
    this.audio.unlock();
    if (id !== 'none' && !this.ownedHeroPowers.includes(id)) {
      const spec = HERO_POWERS.find((h) => h.id === id);
      this.showToast('Hero Power Locked', `Open Phone -> Hero Power to unlock ${spec?.name ?? id}`, 'warning', 2.4);
      return;
    }
    this.equippedHeroPower = id;
    this.isFlyingHero = false;
    this.heroFlyAscend = false;
    this.heroFlyDescend = false;
    this.applyHeroPowerVisuals();
    this.persistSaveData();
    if (id === 'none') {
      this.showToast('Hero Power Deactivated', 'Back to standard street outfit', 'neutral', 2.2);
    } else {
      const spec = HERO_POWERS.find((h) => h.id === id);
      if (spec) {
        this.audio.playHeroPower(id);
        this.showToast(`${spec.name} Equipped!`, spec.moveDesc, 'reward', 3.0);
      }
    }
  }

  private applyHeroPowerVisuals(): void {
    const p = this.equippedHeroPower;
    const outfitDef = OUTFITS.find((o) => o.id === this.currentOutfit) ?? OUTFITS[0];

    if (this.playerRig.heroArcReactor) this.playerRig.heroArcReactor.visible = p === 'ironman';
    if (this.playerRig.heroMandalaShield) this.playerRig.heroMandalaShield.visible = p === 'strange';
    if (this.playerRig.heroSpiderGear) this.playerRig.heroSpiderGear.visible = p === 'spiderman';
    if (this.playerRig.heroSupermanEmblem) this.playerRig.heroSupermanEmblem.visible = p === 'superman';
    if (this.playerRig.heroHulkAura) this.playerRig.heroHulkAura.visible = p === 'hulk';

    if (p === 'hulk') {
      this.playerRig.root.scale.set(1.36, 1.32, 1.36);
      this.playerRig.shirtMat.color.setHex(0x16a34a);
      this.playerRig.pantsMat.color.setHex(0x6d28d9);
      this.playerRig.shoeMat.color.setHex(0x15803d);
      if (this.playerRig.capeOuterMat) this.playerRig.capeOuterMat.color.setHex(0x14532d);
    } else {
      this.playerRig.root.scale.setScalar(1);
      if (p === 'spiderman') {
        this.playerRig.shirtMat.color.setHex(0xdc2626);
        this.playerRig.pantsMat.color.setHex(0x1d4ed8);
        this.playerRig.shoeMat.color.setHex(0xdc2626);
        if (this.playerRig.capeOuterMat) this.playerRig.capeOuterMat.color.setHex(0x991b1b);
      } else if (p === 'superman') {
        this.playerRig.shirtMat.color.setHex(0x1d4ed8);
        this.playerRig.pantsMat.color.setHex(0x1e40af);
        this.playerRig.shoeMat.color.setHex(0xdc2626);
        if (this.playerRig.capeOuterMat) this.playerRig.capeOuterMat.color.setHex(0xdc2626);
      } else if (p === 'ironman') {
        this.playerRig.shirtMat.color.setHex(0xb91c1c);
        this.playerRig.pantsMat.color.setHex(0x991b1b);
        this.playerRig.shoeMat.color.setHex(0xf59e0b);
        if (this.playerRig.capeOuterMat) this.playerRig.capeOuterMat.color.setHex(0x7f1d1d);
      } else if (p === 'strange') {
        this.playerRig.shirtMat.color.setHex(0x1e3a8a);
        this.playerRig.pantsMat.color.setHex(0x0f172a);
        this.playerRig.shoeMat.color.setHex(0x451a03);
        if (this.playerRig.capeOuterMat) this.playerRig.capeOuterMat.color.setHex(0xb91c1c);
      } else {
        this.playerRig.shirtMat.color.setHex(outfitDef.shirtHex);
        this.playerRig.pantsMat.color.setHex(outfitDef.pantsHex);
        this.playerRig.shoeMat.color.setHex(outfitDef.shoeHex);
        if (this.playerRig.capeOuterMat) this.playerRig.capeOuterMat.color.setHex(0x0f172a);
      }
    }
  }

  public useHeroPower(): void {
    this.audio.unlock();
    if (this.wastedTimer > 0 || this.activeVehicle || this.pilotingShip) return;
    if (this.equippedHeroPower === 'none') {
      this.showToast('No Hero Power Equipped', 'Open Phone -> Hero Power app to buy & equip', 'warning', 2.4);
      return;
    }
    if (this.heroPowerCooldown > 0) return;

    const power = this.equippedHeroPower;
    this.audio.playHeroPower(power);
    this.punchTimer = 0.28;

    const dirX = Math.sin(this.playerRotY);
    const dirZ = Math.cos(this.playerRotY);
    const originX = this.playerX + dirX * 0.65;
    const originY = this.playerY + (power === 'hulk' ? 1.7 : 1.38);
    const originZ = this.playerZ + dirZ * 0.65;

    if (power === 'hulk') {
      this.heroPowerCooldown = 1.15;
      if (this.playerGrounded) {
        this.triggerHulkSmash(this.playerX, this.playerY, this.playerZ);
      } else {
        this.hulkSmashPending = true;
        this.playerVy = Math.min(this.playerVy, -26);
      }
      return;
    }

    if (power === 'spiderman') {
      this.heroPowerCooldown = 0.65;
      // High-speed Web-Zip surge + white web line snare
      this.heroWebZipVel.set(dirX * 32, 6.5, dirZ * 32);
      this.heroWebZipTimer = 0.28;
      this.playerGrounded = false;
      this.fireHeroEnergyRay(originX, originY, originZ, dirX, dirZ, 48, 65, 0xf8fafc, true);
      return;
    }

    if (power === 'superman') {
      this.heroPowerCooldown = 0.35;
      // Twin crimson Heat Vision beams from eyes
      const rx = Math.cos(this.playerRotY) * 0.14;
      const rz = -Math.sin(this.playerRotY) * 0.14;
      this.fireHeroEnergyRay(this.playerX + rx, this.playerY + 1.62, this.playerZ + rz, dirX, dirZ, 78, 80, 0xef4444, false);
      this.fireHeroEnergyRay(this.playerX - rx, this.playerY + 1.62, this.playerZ - rz, dirX, dirZ, 78, 80, 0xf97316, false);
      return;
    }

    if (power === 'ironman') {
      this.heroPowerCooldown = 0.32;
      // Twin cyan Repulsor plasma blasts
      const rx = Math.cos(this.playerRotY) * 0.42;
      const rz = -Math.sin(this.playerRotY) * 0.42;
      this.fireHeroEnergyRay(this.playerX + rx, originY, this.playerZ + rz, dirX, dirZ, 70, 75, 0x38bdf8, false);
      this.fireHeroEnergyRay(this.playerX - rx, originY, this.playerZ - rz, dirX, dirZ, 70, 75, 0x22d3ee, false);
      return;
    }

    if (power === 'strange') {
      this.heroPowerCooldown = 0.45;
      // Fan of 3 golden Eldritch Mandala bolts + heal +8 HP
      this.health = Math.min(this.maxHealth, this.health + 8);
      for (const offset of [-0.14, 0, 0.14]) {
        const yaw = this.playerRotY + offset;
        this.fireHeroEnergyRay(originX, originY, originZ, Math.sin(yaw), Math.cos(yaw), 62, 65, 0xf59e0b, false);
      }
    }
  }

  private fireHeroEnergyRay(
    originX: number,
    originY: number,
    originZ: number,
    dirX: number,
    dirZ: number,
    range: number,
    damage: number,
    colorHex: number,
    pullEnemy: boolean,
  ): void {
    let hitDist = range;
    let hitVehicle: VehicleEntity | null = null;
    let hitPed: PedestrianEntity | null = null;
    let hitMonster = false;
    let hitChopper: GangChopperEntity | null = null;

    for (let d = 1; d <= range; d += 1.4) {
      if (this.isPointBlocked(originX + dirX * d, originZ + dirZ * d, 0.12, originY)) {
        hitDist = d;
        break;
      }
    }
    if (this.activeMonster) {
      const mx = this.activeMonster.x - originX;
      const mz = this.activeMonster.z - originZ;
      const proj = mx * dirX + mz * dirZ;
      if (proj > 0 && proj < hitDist && Math.abs(mx * dirZ - mz * dirX) < 4.5) {
        hitDist = proj;
        hitMonster = true;
      }
    }
    for (const ch of this.gangChoppers) {
      if (ch.respawnTimer > 0) continue;
      const cx = ch.x - originX;
      const cz = ch.z - originZ;
      const proj = cx * dirX + cz * dirZ;
      if (proj > 0 && proj < hitDist && Math.abs(cx * dirZ - cz * dirX) < 3.8) {
        hitDist = proj;
        hitChopper = ch;
        hitMonster = false;
      }
    }
    for (const v of this.vehicles) {
      const vx = v.x - originX;
      const vz = v.z - originZ;
      const proj = vx * dirX + vz * dirZ;
      if (proj > 0 && proj < hitDist && Math.abs(vx * dirZ - vz * dirX) < 1.8) {
        hitDist = proj;
        hitVehicle = v;
        hitMonster = false;
        hitChopper = null;
      }
    }
    for (const ped of this.pedestrians) {
      if (ped.behavior === 'dead' || ped.gangId === 'player') continue;
      if (Math.abs(ped.y - this.playerY) > 12) continue;
      const dx = ped.x - originX;
      const dz = ped.z - originZ;
      const proj = dx * dirX + dz * dirZ;
      if (proj > 0 && proj < hitDist && Math.abs(dx * dirZ - dz * dirX) < 1.15) {
        hitDist = proj;
        hitPed = ped;
        hitVehicle = null;
        hitMonster = false;
        hitChopper = null;
      }
    }

    const endX = originX + dirX * hitDist;
    const endY = hitChopper
      ? hitChopper.y
      : hitMonster && this.activeMonster
      ? this.activeMonster.y + 3.5
      : hitPed
      ? hitPed.y + 1.25
      : originY;
    const endZ = originZ + dirZ * hitDist;

    const beamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(originX, originY, originZ),
      new THREE.Vector3(endX, endY, endZ),
    ]);
    const beamMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.96 });
    const line = new THREE.Line(beamGeo, beamMat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0, maxLife: 0.16 });

    if (hitPed) {
      this.playerAttackedTarget = { kind: 'ped', ped: hitPed, timer: 12.0 };
      this.spawnParticle(endX, endY, endZ, dirX * 2.5, 2.0, dirZ * 2.5, true);
      hitPed.hp -= damage;
      hitPed.staggerTimer = pullEnemy ? 2.4 : 0.6;
      if (pullEnemy) {
        hitPed.x -= dirX * Math.min(hitDist * 0.45, 5.5);
        hitPed.z -= dirZ * Math.min(hitDist * 0.45, 5.5);
      } else {
        hitPed.x += dirX * 1.4;
        hitPed.z += dirZ * 1.4;
      }
      if (hitPed.rig.phoneMesh) hitPed.rig.phoneMesh.visible = false;
      this.detachPedPartner(hitPed, 'flee');
      this.releasePedChair(hitPed);

      const isRivalGang = Boolean(hitPed.gangId && hitPed.gangId !== 'player');
      if (isRivalGang && hitPed.squadId && (!this.activeGangWar || this.activeGangWar.squadId !== hitPed.squadId)) {
        this.startNearbyGangFight(hitPed.squadId);
      }
      if (hitPed.hp <= 0) {
        hitPed.hp = 0;
        hitPed.behavior = 'dead';
        hitPed.deadTimer = 18.0;
        const reward = isRivalGang ? (hitPed.isBoss ? 1000 : 250) : 75;
        this.cash += reward;
        this.audio.playCashPickup();
        this.persistSaveData();
        if (isRivalGang) {
          this.handleRivalGangsterDefeated(hitPed);
        } else {
          this.reportCrime(hitPed.x, hitPed.z, 1);
        }
      } else if (isRivalGang) {
        hitPed.behavior = 'gang_fight';
        hitPed.behaviorTimer = 30;
      }
    } else if (hitMonster) {
      this.damageMonster(damage, true);
    } else if (hitChopper) {
      this.damageGangHeli(hitChopper, damage, true);
    } else if (hitVehicle) {
      this.damageVehicle(hitVehicle, damage, dirX, dirZ, true);
    }
  }

  private triggerHulkSmash(cx: number, cy: number, cz: number): void {
    this.audio.playHeroPower('hulk');
    const ringGeo = new THREE.RingGeometry(0.9, 2.1, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(cx, cy + 0.18, cz);
    this.scene.add(ringMesh);
    this.hulkSmashRings.push({ mesh: ringMesh, life: 0, maxLife: 0.45 });

    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2;
      this.spawnParticle(cx + Math.cos(a) * 1.4, cy + 0.5, cz + Math.sin(a) * 1.4, Math.cos(a) * 8, 4.5, Math.sin(a) * 8, false);
    }

    for (const ped of this.pedestrians) {
      if (ped.behavior === 'dead' || ped.gangId === 'player') continue;
      const dx = ped.x - cx;
      const dz = ped.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < 13 && Math.abs(ped.y - cy) < 6) {
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        ped.x += nx * 5.2;
        ped.z += nz * 5.2;
        ped.hp -= 95;
        ped.staggerTimer = 1.2;
        if (ped.hp <= 0) {
          ped.hp = 0;
          ped.behavior = 'dead';
          ped.deadTimer = 18.0;
          if (ped.gangId) {
            this.cash += ped.isBoss ? 1000 : 250;
            this.handleRivalGangsterDefeated(ped);
          } else {
            this.cash += 75;
            this.reportCrime(ped.x, ped.z, 1);
          }
          this.persistSaveData();
        }
      }
    }
    for (const v of this.vehicles) {
      const dx = v.x - cx;
      const dz = v.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < 14 && Math.abs(v.y - cy) < 6) {
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        v.vx += nx * 24;
        v.vz += nz * 24;
        v.vy = Math.max(v.vy, 7.5);
        this.damageVehicle(v, 55, nx, nz, true);
      }
    }
    if (this.activeMonster && Math.hypot(this.activeMonster.x - cx, this.activeMonster.z - cz) < 16) {
      this.damageMonster(140, true);
    }
  }

  private updateHulkSmashRings(dt: number): void {
    for (let i = this.hulkSmashRings.length - 1; i >= 0; i--) {
      const r = this.hulkSmashRings[i];
      r.life += dt;
      const t = r.life / r.maxLife;
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.hulkSmashRings.splice(i, 1);
      } else {
        r.mesh.scale.setScalar(1 + t * 5.5);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
      }
    }
  }

  private findNearestBeggar(maxDist = 4.2): PedestrianEntity | null {
    let best: PedestrianEntity | null = null;
    let bestD = maxDist;
    for (const p of this.pedestrians) {
      if (p.behavior !== 'beg') continue;
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  public donateToNearbyBeggar(amount: 5 | 10 | 15): void {
    this.audio.unlock();
    if (this.wastedTimer > 0 || this.activeVehicle || this.boardedShip || this.pilotingShip) return;
    const beggar = this.findNearestBeggar(4.5);
    if (!beggar) return;
    if (this.cash < amount) {
      this.showToast('Not Enough Cash', `Need $${amount} to donate`, 'warning', 2.2);
      return;
    }
    this.cash -= amount;
    this.health = Math.min(this.maxHealth, this.health + 5);
    beggar.gratefulTimer = 4.5;
    this.addMayorSupport(10);
    this.audio.playCashPickup();
    this.spawnParticle(beggar.x, beggar.y + 1.4, beggar.z, 0, 2.2, 0, false);
    this.persistSaveData();
    this.showToast(
      `Donated $${amount}`,
      this.isMayor ? 'Citizen waves gratefully · +5 HP Karma' : 'Citizen waves gratefully · +10% Mayor Support',
      'reward',
      3.0,
    );
  }

  public toggleBegging(): boolean {
    this.audio.unlock();
    if (
      this.activeVehicle ||
      this.pilotingShip ||
      this.inWater ||
      this.activeLiftRide ||
      this.wastedTimer > 0
    ) {
      this.isBegging = false;
      if (this.playerRig.begProps) this.playerRig.begProps.visible = false;
      this.syncEquippedWeaponMesh();
      return false;
    }
    if (this.seatedChair) this.standUpFromChair();
    if (this.isFishing) this.stopFishing();
    this.isDancing = false;
    this.isFiring = false;
    this.isBegging = !this.isBegging;
    if (this.playerRig.begProps) {
      this.playerRig.begProps.visible = this.isBegging;
    }
    this.syncEquippedWeaponMesh();
    if (this.isBegging) {
      this.showToast('Begging on Sidewalk', 'Wait near NPCs — citizens will donate cash to you!', 'neutral', 3.4);
    } else {
      this.showToast('Stopped Begging', undefined, 'neutral', 1.8);
    }
    return this.isBegging;
  }

  public toggleTaxiMode(): boolean {
    this.audio.unlock();
    if (!this.activeVehicle || this.activeVehicle.isBoat) {
      this.showToast('Enter a Land Car First', 'Turn on Taxi Mode inside any car or Yellow Cab', 'warning', 2.4);
      return false;
    }
    this.taxiMode = !this.taxiMode;
    this.showToast(
      this.taxiMode ? 'Taxi Mode ON' : 'Taxi Mode OFF',
      this.taxiMode ? 'Slow down near sidewalk NPCs to pick up paying riders' : undefined,
      'neutral',
      2.6,
    );
    return this.taxiMode;
  }

  private findNearestJobOfferNpc(maxDist = 4.6): PedestrianEntity | null {
    if (this.activeJob || this.activeVehicle || this.pilotingShip || this.inWater || this.wastedTimer > 0) {
      return null;
    }
    let best: PedestrianEntity | null = null;
    let bestD = maxDist;
    for (const p of this.pedestrians) {
      if (p.behavior !== 'job_offer' || !p.jobOffer) continue;
      if (this.declinedJobNpcs.has(p.id)) continue;
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  public acceptNearbyJobOffer(): void {
    this.audio.unlock();
    const ped = this.findNearestJobOfferNpc(5.2);
    if (!ped || !ped.jobOffer) return;
    const offer = ped.jobOffer;
    ped.gratefulTimer = 3.2;
    this.activeJob = {
      kind: offer.kind,
      title: offer.title,
      stage: 'dropoff',
      objective: `Deliver to ${offer.targetLabel}`,
      reward: offer.reward,
      targetX: offer.targetX,
      targetZ: offer.targetZ,
      passengerCount: offer.kind === 'taxi' ? 1 : 0,
    };
    this.boatPassengerCount = 0;
    this.shipPassengerCount = 0;
    this.taxiPassengerCount = 0;
    this.syncVehiclePassengerMeshes();
    this.audio.playCashPickup();
    this.showToast(`Accepted: ${offer.title}`, `${offer.subtitle} (+$${offer.reward})`, 'reward', 4.0);
  }

  public declineNearbyJobOffer(): void {
    const ped = this.findNearestJobOfferNpc(5.2);
    if (!ped) return;
    this.declinedJobNpcs.set(ped.id, 18.0);
    ped.rotY += Math.PI;
    this.showToast('Declined Job Offer', undefined, 'neutral', 1.8);
  }

  private findNearestCampaignNpc(maxDist = 4.2): PedestrianEntity | null {
    if (
      this.isMayor ||
      this.activeVehicle ||
      this.boardedShip ||
      this.pilotingShip ||
      this.inWater ||
      this.wastedTimer > 0
    ) {
      return null;
    }
    let best: PedestrianEntity | null = null;
    let bestD = maxDist;
    for (const p of this.pedestrians) {
      if (p.behavior === 'dead' || p.behavior === 'beg' || p.behavior === 'flee') continue;
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  public giveCampaignCashToNearbyNpc(amount: 100 | 500): boolean {
    this.audio.unlock();
    if (this.isMayor) {
      this.showToast('Already Mayor of Vice Horizon', 'Police & citizens already protect you', 'reward', 2.4);
      return false;
    }
    const npc = this.findNearestCampaignNpc(4.6);
    if (!npc) return false;
    if (this.cash < amount) {
      this.showToast('Not Enough Cash', `Need $${amount} to campaign`, 'warning', 2.4);
      return false;
    }
    this.cash -= amount;
    npc.gratefulTimer = 3.5;
    npc.rotY = Math.atan2(this.playerX - npc.x, this.playerZ - npc.z);
    const boost = amount === 500 ? 60 : 20;
    this.addMayorSupport(boost);
    this.audio.playCashPickup();
    this.spawnParticle(npc.x, npc.y + 1.4, npc.z, 0, 2.4, 0, true);
    this.persistSaveData();
    if (!this.isMayor) {
      this.showToast(
        `Gave $${amount} Campaign Gift`,
        `Mayor Support +${boost}% (Now ${Math.round(this.mayorSupport)}%)`,
        'reward',
        3.0,
      );
    }
    return true;
  }

  public boostMayorSupportWithCash(amount: 100 | 500): boolean {
    this.audio.unlock();
    if (this.isMayor) {
      this.showToast('Already Mayor', 'You rule Vice Horizon with total immunity!', 'reward', 2.5);
      return false;
    }
    if (this.cash < amount) {
      this.showToast('Insufficient Cash', `Need $${amount} for campaign rally`, 'warning', 2.4);
      return false;
    }
    this.cash -= amount;
    const boost = amount === 500 ? 60 : 20;
    this.addMayorSupport(boost);
    this.audio.playCashPickup();
    this.persistSaveData();
    if (!this.isMayor) {
      this.showToast('Campaign Rally Boosted!', `Mayor Support now ${Math.round(this.mayorSupport)}%`, 'reward', 3.0);
    }
    return true;
  }

  private addMayorSupport(pct: number): void {
    if (this.isMayor) return;
    this.mayorSupport = Math.min(100, this.mayorSupport + pct);
    if (this.mayorSupport >= 100) {
      this.isMayor = true;
      this.mayorTimeLeft = 50;
      this.wantedLevel = 0;
      this.wantedPursuitTimer = 0;
      this.wantedCooldown = 0;
      for (const p of this.pedestrians) {
        if (p.behavior === 'calling_police') {
          p.behavior = 'walk';
          p.callTimer = 0;
          if (p.rig.phoneMesh) p.rig.phoneMesh.visible = false;
        }
      }
      for (const v of this.vehicles) {
        if (v.isPolice) {
          v.chasing = false;
        }
      }
      if (this.playerRig.mayorCrown) {
        this.playerRig.mayorCrown.visible = true;
      }
      this.audio.playMissionSuccess();
      this.persistSaveData();
      this.showToast(
        'Elected Mayor (50-Second Term)!',
        'Gold Crown unlocked · Police & NPCs protect you for 50s!',
        'reward',
        5.5,
      );
    }
  }

  private findNearestRecruitNpc(maxDist = 4.2): PedestrianEntity | null {
    if (
      this.activeVehicle ||
      this.boardedShip ||
      this.pilotingShip ||
      this.inWater ||
      this.wastedTimer > 0
    ) {
      return null;
    }
    let best: PedestrianEntity | null = null;
    let bestD = maxDist;
    for (const p of this.pedestrians) {
      if (p.gangId || p.lifeStage === 'child') continue;
      if (p.behavior !== 'walk' && p.behavior !== 'talk' && p.behavior !== 'sit') continue;
      if ((p.recruitDeclinedTimer ?? 0) > 0) continue;
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  public recruitNearbyNpc(join: boolean): boolean {
    this.audio.unlock();
    const npc = this.findNearestRecruitNpc(4.6);
    if (!npc) return false;
    if (join) {
      // Autonomous NPC choice: citizen decides for themselves (~65% chance, ~85% if Mayor)
      const acceptChance = this.isMayor ? 0.85 : 0.65;
      if (Math.random() > acceptChance) {
        npc.recruitDeclinedTimer = 25;
        npc.rotY = Math.atan2(npc.x - this.playerX, npc.z - this.playerZ);
        this.showToast('Citizen Refused!', 'They chose not to join your gang', 'warning', 2.4);
        return false;
      }
      this.detachPedPartner(npc, 'walk');
      this.releasePedChair(npc);
      npc.behavior = 'gang_ally';
      npc.squadId = 'player_gang';
      npc.hp = 155;
      npc.speed = 2.85;
      const weapon: WeaponId = Math.random() < 0.45 ? 'smg' : 'pistol';
      this.applyGangVisuals(npc, 'player', weapon);
      this.audio.playCashPickup();
      this.spawnParticle(npc.x, npc.y + 1.4, npc.z, 0, 2.2, 0, true);
      const allies = this.pedestrians.filter(
        (p) => p.gangId === 'player' && p.behavior !== 'dead',
      ).length;
      this.showToast(
        `Joined Your Gang! (${allies} Allies)`,
        'Shoot any target & your whole gang opens fire on them!',
        'reward',
        3.5,
      );
      return true;
    } else {
      npc.recruitDeclinedTimer = 25;
      npc.rotY += Math.PI;
      this.showToast('Not Recruited', 'Citizen walked away', 'neutral', 1.8);
      return true;
    }
  }

  private findNearestRivalGang(maxDist = 16): {
    gangId: Exclude<GangId, 'player'>;
    squadId: string;
    gangName: string;
    count: number;
    colorCss: string;
  } | null {
    if (this.wastedTimer > 0) return null;
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    let bestPed: PedestrianEntity | null = null;
    let bestD = maxDist;
    for (const p of this.pedestrians) {
      if (!p.gangId || p.gangId === 'player' || !p.squadId) continue;
      if (p.behavior === 'dead' || p.behavior === 'gang_flee') continue;
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < bestD) {
        bestD = d;
        bestPed = p;
      }
    }
    if (!bestPed || !bestPed.gangId || bestPed.gangId === 'player' || !bestPed.squadId) return null;
    const count = this.pedestrians.filter(
      (p) => p.squadId === bestPed!.squadId && p.behavior !== 'dead' && p.behavior !== 'gang_flee',
    ).length;
    if (count <= 0) return null;
    const cfg = GANG_CONFIG[bestPed.gangId];
    return {
      gangId: bestPed.gangId,
      squadId: bestPed.squadId,
      gangName: cfg.name,
      count,
      colorCss: cfg.colorCss,
    };
  }

  public startNearbyGangFight(forcedSquadId?: string): boolean {
    this.audio.unlock();
    let squadId = forcedSquadId;
    let rivalGangId: Exclude<GangId, 'player'> | undefined;
    if (!squadId) {
      const near = this.findNearestRivalGang(18);
      if (!near) return false;
      squadId = near.squadId;
      rivalGangId = near.gangId;
    } else {
      const first = this.pedestrians.find((p) => p.squadId === squadId && p.gangId && p.gangId !== 'player');
      if (first && first.gangId && first.gangId !== 'player') {
        rivalGangId = first.gangId;
      }
    }
    if (!squadId || !rivalGangId) return false;

    const enemies = this.pedestrians.filter(
      (p) => p.squadId === squadId && p.behavior !== 'dead',
    );
    if (enemies.length === 0) return false;
    const cfg = GANG_CONFIG[rivalGangId];

    this.activeGangWar = {
      squadId,
      rivalGangId,
      rivalName: cfg.name,
      totalEnemies: enemies.length,
    };
    for (const e of enemies) {
      e.robTarget = null;
      e.behavior = 'gang_fight';
      e.behaviorTimer = 35;
      e.gangTarget = null;
    }
    this.showToast(
      `Gang War vs ${cfg.name}!`,
      `Eliminate all ${enemies.length} enemies with your gang to win $10,000!`,
      'warning',
      4.2,
    );
    return true;
  }

  private handleRivalGangsterDefeated(ped: PedestrianEntity): void {
    const squadId = ped.squadId;
    if (!squadId || !ped.gangId || ped.gangId === 'player') return;
    const gangId = ped.gangId;
    const remaining = this.pedestrians.filter(
      (p) => p.squadId === squadId && p.behavior !== 'dead',
    ).length;
    if (remaining === 0 && !this.squadRespawnTimers.has(squadId)) {
      const nextWave = (this.squadWaves.get(squadId) ?? 1) + 1;
      this.squadWaves.set(squadId, nextWave);
      const nextCount = Math.min(8, 3 + (nextWave - 1));

      // Pick a new random road/avenue turf across the enlarged 5x5 city
      let anchorX = GANG_CONFIG[gangId].squadCenters[0][0];
      let anchorZ = GANG_CONFIG[gangId].squadCenters[0][1];
      for (let tries = 0; tries < 14; tries++) {
        const rx = ROAD_XS[Math.floor(Math.random() * ROAD_XS.length)] + (Math.random() < 0.5 ? 12 : -12);
        const rz = -170 + Math.random() * 315;
        if (!this.isPointBlocked(rx, rz, 2.6)) {
          anchorX = rx;
          anchorZ = rz;
          break;
        }
      }
      this.squadRespawnTimers.set(squadId, {
        gangId,
        timer: 20,
        anchorX,
        anchorZ,
      });

      if (this.activeGangWar && this.activeGangWar.squadId === squadId) {
        const rivalName = this.activeGangWar.rivalName;
        this.activeGangWar = null;
        this.cash += 10000;
        this.audio.playMissionSuccess();
        this.persistSaveData();
        this.showToast(
          `Gang War Won! +$10,000!`,
          `Wiped out ${rivalName} · ${nextCount}-man wave spawns at new turf in 20s!`,
          'reward',
          5.5,
        );
      } else {
        this.showToast(
          `${GANG_CONFIG[gangId].name} Squad Eliminated!`,
          `Larger ${nextCount}-member gang spawns in 20s at a new block`,
          'reward',
          4.2,
        );
      }
    }
  }

  private syncShowroomSignVisual(): void {
    if (!this.world.showroomStatusMat) return;
    if (this.showroomOpen) {
      this.world.showroomStatusMat.color.setHex(0x34d399);
      this.world.showroomStatusMat.emissive.setHex(0x10b981);
      this.world.showroomStatusMat.emissiveIntensity = 2.0;
    } else {
      this.world.showroomStatusMat.color.setHex(0x64748b);
      this.world.showroomStatusMat.emissive.setHex(0x1e293b);
      this.world.showroomStatusMat.emissiveIntensity = 0.35;
    }
  }

  private isNearShowroom(): boolean {
    if (this.activeVehicle?.isBoat || this.boardedShip || this.pilotingShip) return false;
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    return Math.hypot(px - PLAYER_SHOWROOM_POS.entranceX, pz - PLAYER_SHOWROOM_POS.entranceZ) < 16.5;
  }

  public toggleShowroomOpen(): boolean {
    this.audio.unlock();
    this.showroomOpen = !this.showroomOpen;
    this.syncShowroomSignVisual();
    this.persistSaveData();
    this.showToast(
      this.showroomOpen ? 'Your Car Showroom is OPEN!' : 'Car Showroom Closed',
      this.showroomOpen ? 'NPC buyers will walk in and buy stocked cars' : undefined,
      this.showroomOpen ? 'reward' : 'neutral',
      3.2,
    );
    return this.showroomOpen;
  }

  public sellCurrentVehicleAtShowroom(): boolean {
    this.audio.unlock();
    const v = this.activeVehicle;
    if (!v || v.isBoat || !this.isNearShowroom()) {
      this.showToast('Drive a Car to Your Showroom', 'Pull into Your Car Showroom on Ocean Drive to sell', 'warning', 2.6);
      return false;
    }
    const spec = VEHICLE_SPECS[v.kind];
    const payout = Math.max(750, Math.round(spec.price * 0.8 + 250));
    v.rig.playerDriverGroup.visible = false;
    this.activeVehicle = null;
    this.taxiMode = false;
    this.taxiPassengerCount = 0;
    this.syncVehiclePassengerMeshes();
    this.scene.remove(v.rig.root);
    const idx = this.vehicles.indexOf(v);
    if (idx >= 0) this.vehicles.splice(idx, 1);

    this.playerX = PLAYER_SHOWROOM_POS.entranceX;
    this.playerZ = PLAYER_SHOWROOM_POS.entranceZ;
    this.playerY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.syncEquippedWeaponMesh();

    this.cash += payout;
    this.showroomSalesCount++;
    this.audio.playMissionSuccess();
    this.persistSaveData();
    this.showToast(
      `Sold ${spec.name} +$${payout.toLocaleString()}!`,
      'Instant dealer buyout at Your Showroom',
      'reward',
      3.6,
    );
    return true;
  }

  public stockVehicleInShowroom(kind: VehicleKind, fromDrivenCar = false): boolean {
    this.audio.unlock();
    const actualKind = fromDrivenCar && this.activeVehicle ? this.activeVehicle.kind : kind;
    const spec = VEHICLE_SPECS[actualKind];
    if (spec.isBoat) {
      this.showToast('Land Vehicles Only', 'Showroom bays display street cars & bikes', 'warning', 2.4);
      return false;
    }
    if (this.showroomSlots.length >= 3) {
      this.showToast('All 3 Showroom Bays Full', 'Wait for an NPC buyer or instant-sell a bay', 'warning', 2.6);
      return false;
    }

    const used = new Set(this.showroomSlots.map((s) => s.slotIndex));
    const slotIndex = [0, 1, 2].find((i) => !used.has(i));
    if (slotIndex === undefined) return false;

    const palette: Record<VehicleKind, number> = {
      supercar: 0xf8fafc,
      hypercar: 0xc026d3,
      reno_mecha: 0xdc2626,
      angel_wing: 0xf472b6,
      sportbike: 0x16a34a,
      offroad: 0x18181b,
      muscle: 0x111827,
      police: 0x111827,
      taxi: 0xfacc15,
      suv: 0xf8fafc,
      coupe: 0x3b82f6,
      tank: 0x3f6212,
      chopper: 0x0f172a,
      speedboat: 0x0ea5e9,
      jetski: 0xf43f5e,
    };

    let askPrice = Math.round(spec.price * 0.95 + 450);
    if (fromDrivenCar) {
      const v = this.activeVehicle;
      if (!v || v.isBoat) return false;
      v.rig.playerDriverGroup.visible = false;
      this.activeVehicle = null;
      this.taxiMode = false;
      this.taxiPassengerCount = 0;
      this.syncVehiclePassengerMeshes();
      this.scene.remove(v.rig.root);
      const vIdx = this.vehicles.indexOf(v);
      if (vIdx >= 0) this.vehicles.splice(vIdx, 1);

      this.playerX = PLAYER_SHOWROOM_POS.entranceX;
      this.playerZ = PLAYER_SHOWROOM_POS.entranceZ;
      this.playerY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
      this.playerVx = 0;
      this.playerVy = 0;
      this.playerVz = 0;
      this.playerRig.root.visible = true;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.syncEquippedWeaponMesh();
      askPrice = Math.round(spec.price * 1.1 + 450);
    } else {
      const owned = this.ownedVehicles.includes(actualKind);
      const wholesaleCost = owned ? 250 : Math.round(spec.price * 0.65);
      if (this.cash < wholesaleCost) {
        this.showToast('Insufficient Cash', `Need $${wholesaleCost.toLocaleString()} to stock ${spec.name}`, 'warning', 2.6);
        return false;
      }
      this.cash -= wholesaleCost;
      askPrice = owned ? Math.round(spec.price * 0.9 + 550) : Math.round(spec.price * 1.15 + 400);
    }

    const colorHex = palette[actualKind] ?? 0x38bdf8;
    const bay = PLAYER_SHOWROOM_POS.bays[slotIndex];
    const rig = buildVehicleMesh(actualKind, colorHex, this.textures, this.isSoftwareGl);
    rig.npcDriverGroup.visible = false;
    rig.playerDriverGroup.visible = false;
    rig.root.scale.setScalar(0.84);
    rig.root.position.set(bay.x, 0.24, bay.z);
    rig.root.rotation.y = Math.PI / 2;
    this.scene.add(rig.root);

    this.showroomSlots.push({
      slotIndex,
      kind: actualKind,
      name: spec.name,
      price: askPrice,
      colorHex,
      mesh: rig.root,
    });
    if (!this.showroomOpen) {
      this.showroomOpen = true;
      this.syncShowroomSignVisual();
    }
    this.audio.playCashPickup();
    this.persistSaveData();
    this.showToast(
      `Stocked ${spec.name} in Bay ${slotIndex + 1}`,
      `Listed for $${askPrice.toLocaleString()} · Showroom OPEN for NPC buyers!`,
      'reward',
      3.4,
    );
    return true;
  }

  public sellShowroomSlotNow(slotIndex: number): boolean {
    this.audio.unlock();
    const idx = this.showroomSlots.findIndex((s) => s.slotIndex === slotIndex);
    if (idx < 0) return false;
    const slot = this.showroomSlots[idx];
    this.scene.remove(slot.mesh);
    this.showroomSlots.splice(idx, 1);
    const payout = Math.round(slot.price * 0.85);
    this.cash += payout;
    this.showroomSalesCount++;
    this.audio.playCashPickup();
    this.persistSaveData();
    this.showToast(`Instant Sold ${slot.name}`, `+$${payout.toLocaleString()}`, 'reward', 2.8);
    return true;
  }

  private raiseWantedLevel(targetLevel: number, refreshTimer = true): void {
    if (this.isMayor) {
      this.wantedLevel = 0;
      this.wantedPursuitTimer = 0;
      return;
    }
    const next = Math.min(5, Math.max(this.wantedLevel, targetLevel));
    const raised = next > this.wantedLevel;
    this.wantedLevel = next;
    if (refreshTimer || raised) {
      this.wantedPursuitTimer = 20.0;
      this.wantedCooldown = 0;
    }
    if (raised) {
      this.showToast(`Wanted Level ${next} Star${next > 1 ? 's' : ''}`, 'Police pursuit active for 20 seconds', 'warning', 3.5);
    }

    // Ensure enough police cruisers are active and chasing
    const activeCops = this.vehicles.filter((v) => v.isPolice && v !== this.activeVehicle);
    const needed = Math.min(4, next + 1);
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    for (const cop of activeCops) {
      cop.chasing = true;
    }
    for (let i = activeCops.length; i < needed; i++) {
      const rx = ROAD_XS[i % ROAD_XS.length];
      const rz = THREE.MathUtils.clamp(pz + (i % 2 === 0 ? 55 : -55), -195, 170);
      const cop = this.spawnVehicle('police', 0x111827, rx, rz, 0, true);
      cop.chasing = true;
      if (Math.hypot(rx - px, rz - pz) < 28) {
        cop.z = THREE.MathUtils.clamp(pz - 70, -195, 170);
      }
    }
  }

  private reportCrime(cx: number, cz: number, stars: number): void {
    if (this.isMayor) return;
    if (this.wantedLevel > 0) {
      this.raiseWantedLevel(Math.max(stars, this.wantedLevel), true);
      return;
    }
    let alerted = 0;
    for (const ped of this.pedestrians) {
      if (alerted >= 2) break;
      if (ped.gangId || ped.lifeStage === 'child') continue;
      if (ped.behavior !== 'walk' && ped.behavior !== 'talk' && ped.behavior !== 'sit') continue;
      if (Math.hypot(ped.x - cx, ped.z - cz) < 28) {
        this.detachPedPartner(ped, 'walk');
        this.releasePedChair(ped);
        ped.behavior = 'calling_police';
        ped.callTimer = 3.8;
        ped.callStars = stars;
        if (ped.rig.phoneMesh) {
          ped.rig.phoneMesh.visible = true;
        }
        alerted++;
      }
    }
    if (alerted > 0) {
      this.showToast(
        'Witness Calling Police!',
        'Stop the witness holding a phone within 3.8s to avoid stars!',
        'warning',
        3.2,
      );
    }
  }

  private destroyVehicle(v: VehicleEntity): void {
    const idx = this.vehicles.indexOf(v);
    if (idx < 0) return;

    this.audio.playExplosion();
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const spd = 4 + Math.random() * 10;
      this.spawnParticle(
        v.x + Math.cos(ang) * 0.8,
        v.y + 0.8 + Math.random() * 1.1,
        v.z + Math.sin(ang) * 0.8,
        Math.cos(ang) * spd,
        3.5 + Math.random() * 7.5,
        Math.sin(ang) * spd,
        i % 2 === 0,
      );
    }

    // Eject player safely if driving this vehicle when it explodes
    if (this.activeVehicle === v) {
      v.rig.playerDriverGroup.visible = false;
      this.activeVehicle = null;
      this.heliAscend = false;
      this.heliDescend = false;
      this.taxiMode = false;
      this.taxiPassengerCount = 0;
      this.syncVehiclePassengerMeshes();
      this.playerX = v.x + Math.cos(v.rotY) * 2.8;
      this.playerZ = v.z - Math.sin(v.rotY) * 2.8;
      const groundY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
      this.inWater = groundY < WATER_LEVEL - 0.14;
      this.playerY = this.inWater ? WATER_LEVEL - 0.5 : groundY;
      this.playerVx = Math.cos(v.rotY) * 6;
      this.playerVy = 5.5;
      this.playerVz = -Math.sin(v.rotY) * 6;
      this.playerGrounded = false;
      this.playerRig.root.visible = true;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.syncEquippedWeaponMesh();
      this.damagePlayer(32);
    }

    // Blast nearby pedestrians
    for (const ped of this.pedestrians) {
      if (ped.behavior === 'dead') continue;
      const d = Math.hypot(ped.x - v.x, ped.z - v.z);
      if (d < 6.5) {
        ped.hp = 0;
        ped.behavior = 'dead';
        ped.deadTimer = 18.0;
        if (ped.rig.phoneMesh) ped.rig.phoneMesh.visible = false;
        if (ped.gangId && ped.gangId !== 'player') {
          this.handleRivalGangsterDefeated(ped);
        }
      }
    }

    if (v.isPolice) {
      this.cash += 500;
      this.persistSaveData();
      this.showToast('Police Cruiser Destroyed +$500', undefined, 'reward', 2.6);
    } else {
      this.showToast(`${VEHICLE_SPECS[v.kind].name} Destroyed!`, undefined, 'warning', 2.4);
    }

    this.scene.remove(v.rig.root);
    this.vehicles.splice(idx, 1);
  }

  private damageVehicle(
    v: VehicleEntity,
    dmg: number,
    dirX: number,
    dirZ: number,
    attackerIsPlayer: boolean,
  ): void {
    v.hp -= dmg;
    v.vx += dirX * (v.isTank ? 0.5 : 2.5);
    v.vz += dirZ * (v.isTank ? 0.5 : 2.5);
    if (attackerIsPlayer) {
      this.playerAttackedTarget = { kind: 'veh', veh: v, timer: 12.0 };
      if (v.isPolice) {
        this.raiseWantedLevel(Math.max(2, this.wantedLevel), true);
      } else {
        this.reportCrime(v.x, v.z, 1);
      }
    }
    if (v.hp <= 0) {
      this.destroyVehicle(v);
    }
  }

  private damageMonster(dmg: number, attackerIsPlayer: boolean): void {
    const m = this.activeMonster;
    if (!m) return;
    m.hp -= dmg;
    if (attackerIsPlayer) {
      this.playerAttackedTarget = { kind: 'monster', timer: 12.0 };
    }
    for (let s = 0; s < 3; s++) {
      this.spawnParticle(
        m.x + (Math.random() - 0.5) * 2.2,
        m.y + 3.5 + Math.random() * 2.0,
        m.z + (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 5,
        2.5 + Math.random() * 3,
        (Math.random() - 0.5) * 5,
        true,
      );
    }
    if (m.hp <= 0) {
      this.audio.playExplosion();
      this.audio.playMissionSuccess();
      for (let i = 0; i < 20; i++) {
        this.spawnParticle(
          m.x + (Math.random() - 0.5) * 3,
          m.y + 3 + Math.random() * 4,
          m.z + (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 14,
          4 + Math.random() * 8,
          (Math.random() - 0.5) * 14,
          true,
        );
      }
      const killedName = m.name;
      this.scene.remove(m.rig.root);
      this.activeMonster = null;
      this.monsterSpawnTimer = 42.0;
      if (this.playerAttackedTarget?.kind === 'monster') {
        this.playerAttackedTarget = null;
      }
      this.cash += 100000;
      this.persistSaveData();
      this.showToast(
        `${killedName} Slain! +$100,000!`,
        'Legendary monster bounty deposited to your account!',
        'reward',
        6.0,
      );
    }
  }

  private damageGangHeli(chopper: GangChopperEntity, dmg: number, attackerIsPlayer: boolean): void {
    if (chopper.respawnTimer > 0) return;
    chopper.hp -= dmg;
    if (attackerIsPlayer) {
      this.playerAttackedTarget = { kind: 'gang_heli', gangHeliId: chopper.id, timer: 12.0 };
    }
    for (let s = 0; s < 3; s++) {
      this.spawnParticle(
        chopper.x + (Math.random() - 0.5) * 1.6,
        chopper.y,
        chopper.z + (Math.random() - 0.5) * 1.6,
        (Math.random() - 0.5) * 5,
        1.5 + Math.random() * 3,
        (Math.random() - 0.5) * 5,
        true,
      );
    }
    if (chopper.hp <= 0) {
      this.audio.playExplosion();
      for (let i = 0; i < 16; i++) {
        this.spawnParticle(
          chopper.x,
          chopper.y,
          chopper.z,
          (Math.random() - 0.5) * 12,
          2 + Math.random() * 7,
          (Math.random() - 0.5) * 12,
          true,
        );
      }
      chopper.respawnTimer = 35.0;
      chopper.rig.root.visible = false;
      this.cash += 2500;
      this.persistSaveData();
      if (this.playerAttackedTarget?.gangHeliId === chopper.id) {
        this.playerAttackedTarget = null;
      }
      this.showToast(
        `${GANG_CONFIG[chopper.gangId].name} Chopper Shot Down +$2,500!`,
        'Replacement gunship arrives in 35s',
        'reward',
        4.2,
      );
    }
  }

  private fireVehicleWeapon(): void {
    const v = this.activeVehicle;
    if (!v || (!v.isTank && !v.isHeli) || this.wastedTimer > 0 || this.fireCooldown > 0) return;

    const isTank = v.isTank;
    this.fireCooldown = isTank ? 0.95 : 0.13;
    const aimYaw = isTank ? v.turretYaw : v.rotY;
    const dirX = Math.sin(aimYaw);
    const dirZ = Math.cos(aimYaw);
    const dirY = v.isHeli ? -0.14 : 0;
    const normLen = Math.hypot(dirX, dirY, dirZ) || 1;
    const rx = dirX / normLen;
    const ry = dirY / normLen;
    const rz = dirZ / normLen;

    const originX = v.x + dirX * (isTank ? 3.9 : 2.6);
    const originY = v.y + (isTank ? 2.05 : 1.15);
    const originZ = v.z + dirZ * (isTank ? 3.9 : 2.6);
    const maxRange = isTank ? 125 : 115;

    if (isTank) {
      this.audio.playTankFire();
    } else {
      this.audio.playWeaponFire('minigun');
    }

    let hitDist = maxRange;
    let hitPed: PedestrianEntity | null = null;
    let hitVeh: VehicleEntity | null = null;
    let hitMonster = false;
    let hitChopper: GangChopperEntity | null = null;

    for (let d = 2; d <= maxRange; d += 1.6) {
      const sy = originY + ry * d;
      if (sy < 0.1) {
        hitDist = d;
        break;
      }
      if (this.isPointBlocked(originX + rx * d, originZ + rz * d, 0.25)) {
        // Check building height before stopping on rooftop clearance
        let tallHit = false;
        for (const b of this.world.buildings) {
          if (
            Math.abs(originX + rx * d - b.x) < b.halfW + 0.25 &&
            Math.abs(originZ + rz * d - b.z) < b.halfD + 0.25 &&
            sy < b.height
          ) {
            tallHit = true;
            break;
          }
        }
        if (tallHit) {
          hitDist = d;
          break;
        }
      }
    }

    if (this.activeMonster) {
      const mx = this.activeMonster.x - originX;
      const my = this.activeMonster.y + 4.2 - originY;
      const mz = this.activeMonster.z - originZ;
      const proj = mx * rx + my * ry + mz * rz;
      if (proj > 0 && proj < hitDist) {
        const px = mx - rx * proj;
        const py = my - ry * proj;
        const pz = mz - rz * proj;
        if (Math.hypot(px, py, pz) < 4.5) {
          hitDist = proj;
          hitMonster = true;
        }
      }
    }

    for (const ch of this.gangChoppers) {
      if (ch.respawnTimer > 0) continue;
      const cx = ch.x - originX;
      const cy = ch.y - originY;
      const cz = ch.z - originZ;
      const proj = cx * rx + cy * ry + cz * rz;
      if (proj > 0 && proj < hitDist) {
        const px = cx - rx * proj;
        const py = cy - ry * proj;
        const pz = cz - rz * proj;
        if (Math.hypot(px, py, pz) < 3.6) {
          hitDist = proj;
          hitChopper = ch;
          hitMonster = false;
        }
      }
    }

    for (const other of this.vehicles) {
      if (other === v) continue;
      const vx = other.x - originX;
      const vz = other.z - originZ;
      const proj = vx * rx + vz * rz;
      if (proj < 0 || proj > hitDist) continue;
      const ey = originY + ry * proj;
      if (Math.abs(ey - (other.y + 1.1)) > 2.4) continue;
      const perp = Math.abs(vx * rz - vz * rx);
      if (perp < 2.2) {
        hitDist = proj;
        hitVeh = other;
        hitMonster = false;
        hitChopper = null;
      }
    }

    for (const ped of this.pedestrians) {
      if (ped.behavior === 'dead' || ped.gangId === 'player') continue;
      const px = ped.x - originX;
      const pz = ped.z - originZ;
      const proj = px * rx + pz * rz;
      if (proj < 0 || proj > hitDist) continue;
      const ey = originY + ry * proj;
      if (Math.abs(ey - (ped.y + 1.1)) > 2.2) continue;
      const perp = Math.abs(px * rz - pz * rx);
      if (perp < 1.2) {
        hitDist = proj;
        hitPed = ped;
        hitVeh = null;
        hitMonster = false;
        hitChopper = null;
      }
    }

    const endX = originX + rx * hitDist;
    const endY = Math.max(0.2, originY + ry * hitDist);
    const endZ = originZ + rz * hitDist;

    const pts = [new THREE.Vector3(originX, originY, originZ), new THREE.Vector3(endX, endY, endZ)];
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.tracerMat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0, maxLife: isTank ? 0.2 : 0.11 });

    if (isTank) {
      // Tank cannon blast explosion & splash damage
      for (let i = 0; i < 10; i++) {
        this.spawnParticle(
          endX + (Math.random() - 0.5) * 1.5,
          endY + 0.5,
          endZ + (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 9,
          3 + Math.random() * 5,
          (Math.random() - 0.5) * 9,
          true,
        );
      }
      if (this.activeMonster && (hitMonster || Math.hypot(this.activeMonster.x - endX, this.activeMonster.z - endZ) < 8)) {
        this.damageMonster(210, true);
      }
      if (hitChopper) {
        this.damageGangHeli(hitChopper, 190, true);
      }
      for (let i = this.vehicles.length - 1; i >= 0; i--) {
        const other = this.vehicles[i];
        if (other === v) continue;
        if (other === hitVeh || Math.hypot(other.x - endX, other.z - endZ) < 6.5) {
          this.damageVehicle(other, 145, rx, rz, true);
        }
      }
      for (const ped of this.pedestrians) {
        if (ped.behavior === 'dead' || ped.gangId === 'player') continue;
        if (ped === hitPed || Math.hypot(ped.x - endX, ped.z - endZ) < 6.2) {
          ped.hp -= 180;
          if (ped.rig.phoneMesh) ped.rig.phoneMesh.visible = false;
          const isRival = Boolean(ped.gangId);
          if (ped.hp <= 0) {
            ped.hp = 0;
            ped.behavior = 'dead';
            ped.deadTimer = 18.0;
            this.cash += isRival ? (ped.isBoss ? 1000 : 250) : 75;
            if (isRival) this.handleRivalGangsterDefeated(ped);
          }
        }
      }
      this.reportCrime(endX, endZ, 2);
      return;
    }

    // Chopper twin machine gun hit
    const dmg = 36;
    if (hitMonster) {
      this.damageMonster(dmg, true);
    } else if (hitChopper) {
      this.damageGangHeli(hitChopper, dmg, true);
    } else if (hitVeh) {
      this.damageVehicle(hitVeh, dmg, rx, rz, true);
    } else if (hitPed) {
      this.playerAttackedTarget = { kind: 'ped', ped: hitPed, timer: 12.0 };
      hitPed.hp -= dmg;
      if (hitPed.rig.phoneMesh) hitPed.rig.phoneMesh.visible = false;
      const isRival = Boolean(hitPed.gangId && hitPed.gangId !== 'player');
      if (hitPed.hp <= 0) {
        hitPed.hp = 0;
        hitPed.behavior = 'dead';
        hitPed.deadTimer = 18.0;
        this.cash += isRival ? (hitPed.isBoss ? 1000 : 250) : 75;
        if (isRival) this.handleRivalGangsterDefeated(hitPed);
        else this.reportCrime(hitPed.x, hitPed.z, 1);
      } else if (isRival) {
        hitPed.behavior = 'gang_fight';
        hitPed.behaviorTimer = 30;
      } else {
        hitPed.behavior = 'flee';
        hitPed.fleeTimer = 5.5;
        this.reportCrime(hitPed.x, hitPed.z, 1);
      }
    }
  }

  private showToast(
    text: string,
    subtext: string | undefined,
    tone: 'neutral' | 'reward' | 'warning',
    duration = 3.5,
  ): void {
    this.toast = { text, subtext, tone };
    this.toastTimer = duration;
  }

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, isSpark: boolean): void {
    if (this.particles.length > (this.isSoftwareGl ? 32 : 75)) return;
    const mesh = new THREE.Mesh(
      this.particleSmokeGeo,
      isSpark ? this.particleSparkMat : this.particleSmokeMat,
    );
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(isSpark ? 0.35 : 0.75);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx,
      vy,
      vz,
      life: 0,
      maxLife: isSpark ? 0.36 : 0.65,
    });
  }

  private isPointBlocked(x: number, z: number, pad: number, entityY = 0): boolean {
    const minX = ISLAND_CENTER_X - WORLD_PLAY_BOUND;
    const maxX = ISLAND_CENTER_X + WORLD_PLAY_BOUND;
    const minZ = ISLAND_CENTER_Z - WORLD_PLAY_BOUND;
    const maxZ = ISLAND_CENTER_Z + WORLD_PLAY_BOUND;
    if (x < minX + pad || x > maxX - pad || z < minZ + pad || z > maxZ - pad) {
      return true;
    }
    for (const b of this.world.buildings) {
      if (entityY >= b.height - 1.2) continue;
      if (b.minY !== undefined && entityY < b.minY) continue;
      if (Math.abs(x - b.x) < b.halfW + pad && Math.abs(z - b.z) < b.halfD + pad) {
        return true;
      }
    }
    return false;
  }

  private resolveBuildingCollision(
    x: number,
    z: number,
    radius: number,
    entityY = 0,
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    let outX = x;
    let outZ = z;
    let hit = false;
    let nx = 0;
    let nz = 0;

    for (const b of this.world.buildings) {
      if (entityY >= b.height - 1.2) continue;
      if (b.minY !== undefined && entityY < b.minY) continue;
      const dx = outX - b.x;
      const dz = outZ - b.z;
      const overlapX = b.halfW + radius - Math.abs(dx);
      const overlapZ = b.halfD + radius - Math.abs(dz);
      if (overlapX > 0 && overlapZ > 0) {
        hit = true;
        if (overlapX < overlapZ) {
          const sign = dx >= 0 ? 1 : -1;
          outX += sign * overlapX;
          nx = sign;
          nz = 0;
        } else {
          const sign = dz >= 0 ? 1 : -1;
          outZ += sign * overlapZ;
          nx = 0;
          nz = sign;
        }
      }
    }

    // 360-degree ocean outer perimeter bounds
    const minX = ISLAND_CENTER_X - WORLD_PLAY_BOUND;
    const maxX = ISLAND_CENTER_X + WORLD_PLAY_BOUND;
    const minZ = ISLAND_CENTER_Z - WORLD_PLAY_BOUND;
    const maxZ = ISLAND_CENTER_Z + WORLD_PLAY_BOUND;
    if (outX < minX) {
      outX = minX;
      hit = true;
      nx = 1;
    } else if (outX > maxX) {
      outX = maxX;
      hit = true;
      nx = -1;
    }
    if (outZ < minZ) {
      outZ = minZ;
      hit = true;
      nz = 1;
    } else if (outZ > maxZ) {
      outZ = maxZ;
      hit = true;
      nz = -1;
    }

    return { x: outX, z: outZ, hit, nx, nz };
  }

  // Keep boats off wooden piers and inland/island dry land
  private resolveBoatConstraints(v: VehicleEntity): { hit: boolean; nx: number; nz: number } {
    let hit = false;
    let nx = 0;
    let nz = 0;
    const radius = v.kind === 'jetski' ? 0.95 : 1.35;

    // 1. Push boats outside wooden marina & outer island pier AABBs
    for (const p of [...PIERS, ...OUTER_ISLAND_PIERS]) {
      const dx = v.x - p.x;
      const dz = v.z - p.z;
      const overlapX = p.halfW + radius - Math.abs(dx);
      const overlapZ = p.halfD + radius - Math.abs(dz);
      if (overlapX > 0 && overlapZ > 0) {
        hit = true;
        if (overlapX < overlapZ) {
          const sign = dx >= 0 ? 1 : -1;
          v.x += sign * overlapX;
          nx = sign;
          nz = 0;
        } else {
          const sign = dz >= 0 ? 1 : -1;
          v.z += sign * overlapZ;
          nx = 0;
          nz = sign;
        }
      }
    }

    // 2. Prevent boats from sliding onto solid dry land above beach waterline
    const landY = islandTerrainHeightAt(v.x, v.z);
    if (landY > WATER_LEVEL + 0.1) {
      hit = true;
      let centerX = ISLAND_CENTER_X;
      let centerZ = ISLAND_CENTER_Z;
      for (const isl of OUTER_ISLANDS) {
        if (Math.hypot(v.x - isl.x, v.z - isl.z) < isl.radius + 14) {
          centerX = isl.x;
          centerZ = isl.z;
          break;
        }
      }
      const dx = v.x - centerX;
      const dz = v.z - centerZ;
      const len = Math.hypot(dx, dz) || 1;
      nx = dx / len;
      nz = dz / len;
      v.x += nx * 0.45;
      v.z += nz * 0.45;
      v.vx *= 0.65;
      v.vz *= 0.65;
    }

    return { hit, nx, nz };
  }

  // Dual-sphere vehicle vs building/perimeter collision (prevents corner clipping)
  private resolveVehicleVsBuildings(v: VehicleEntity): { hit: boolean; nx: number; nz: number } {
    const fwdX = Math.sin(v.rotY) * 1.25;
    const fwdZ = Math.cos(v.rotY) * 1.25;
    const sphereRadius = 1.12;
    let hit = false;
    let hitNx = 0;
    let hitNz = 0;

    for (const offset of [1, -1]) {
      const sx = v.x + fwdX * offset;
      const sz = v.z + fwdZ * offset;
      const res = this.resolveBuildingCollision(sx, sz, sphereRadius);
      if (res.hit) {
        v.x += res.x - sx;
        v.z += res.z - sz;
        hit = true;
        hitNx = res.nx;
        hitNz = res.nz;
      }
    }

    if (v.isBoat) {
      const boatCol = this.resolveBoatConstraints(v);
      if (boatCol.hit) {
        hit = true;
        hitNx = boatCol.nx;
        hitNz = boatCol.nz;
      }
    }

    return { hit, nx: hitNx, nz: hitNz };
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.world.oceanUniforms.uTime.value = elapsed;
    this.textures.waterNormal.offset.set(elapsed * 0.018, elapsed * 0.012);

    // Timers
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.stuntBannerTimer > 0) {
      this.stuntBannerTimer -= dt;
      if (this.stuntBannerTimer <= 0) this.stuntBonusText = null;
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.currentWeapon === 'minigun' && this.playerRig.minigunBarrels && (this.isFiring || this.fireCooldown > 0)) {
      this.playerRig.minigunBarrels.rotation.z += dt * 24;
    }
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.playerRig.muzzleFlash.visible = false;
    }
    if (this.punchTimer > 0) this.punchTimer -= dt;
    if (this.hitInvulnTimer > 0) this.hitInvulnTimer -= dt;
    if (this.homeHealCooldown > 0) this.homeHealCooldown -= dt;
    if (this.isMayor) {
      this.mayorTimeLeft = Math.max(0, this.mayorTimeLeft - dt);
      if (this.mayorTimeLeft <= 0) {
        this.isMayor = false;
        this.mayorSupport = 0;
        this.mayorTimeLeft = 0;
        if (this.playerRig.mayorCrown) {
          this.playerRig.mayorCrown.visible = false;
        }
        this.persistSaveData();
        this.showToast(
          'Mayor Term Ended (50s)',
          'Your 50-second Mayor term expired · Campaign again to win!',
          'warning',
          4.5,
        );
      }
    }
    if (this.playerAttackedTarget) {
      this.playerAttackedTarget.timer -= dt;
      const t = this.playerAttackedTarget;
      const invalid =
        t.timer <= 0 ||
        (t.kind === 'ped' && (!t.ped || t.ped.behavior === 'dead')) ||
        (t.kind === 'veh' && (!t.veh || !this.vehicles.includes(t.veh))) ||
        (t.kind === 'monster' && !this.activeMonster) ||
        (t.kind === 'gang_heli' && !this.gangChoppers.some((c) => c.id === t.gangHeliId && c.respawnTimer <= 0));
      if (invalid) {
        this.playerAttackedTarget = null;
      }
    }
    if (this.gangBustTarget) {
      this.gangBustTarget.timer -= dt;
      if (this.gangBustTarget.timer <= 0) {
        this.gangBustTarget = null;
      }
    }
    for (const [squadId, info] of this.squadRespawnTimers.entries()) {
      info.timer -= dt;
      if (info.timer <= 0) {
        this.squadRespawnTimers.delete(squadId);
        // Remove old dead squad corpses cleanly and respawn larger squad at new random place
        for (let k = this.pedestrians.length - 1; k >= 0; k--) {
          const deadPed = this.pedestrians[k];
          if (deadPed.squadId === squadId && deadPed.behavior === 'dead') {
            this.scene.remove(deadPed.rig.root);
            this.pedestrians.splice(k, 1);
          }
        }
        this.spawnGangSquad(info.gangId, squadId, info.anchorX, info.anchorZ, Math.floor(Math.random() * 14));
      }
    }
    for (const [npcId, left] of this.declinedJobNpcs.entries()) {
      const next = left - dt;
      if (next <= 0) this.declinedJobNpcs.delete(npcId);
      else this.declinedJobNpcs.set(npcId, next);
    }

    // Spin airport ATC radar dish, pulse runway guide beacons, twinkle Christmas lights & rotate shop props
    this.world.airportRadar.rotation.y += dt * 1.45;
    this.world.airportRunwayLightsMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 4.2) * 0.85;
    for (const prop of this.world.shopDisplayProps) {
      prop.rotation.y += dt * 1.1;
    }
    this.world.christmasLightMats.forEach((mat, idx) => {
      mat.emissiveIntensity = 1.4 + Math.sin(elapsed * 4.2 + idx * 1.55) * 0.9;
    });
    this.world.lanternGlowMats.forEach((mat, idx) => {
      const baseGlow = this.timeOfDay === 'day' ? 1.15 : 2.65;
      mat.emissiveIntensity = baseGlow + Math.sin(elapsed * 2.5 + idx * 1.65) * 0.45;
    });
    this.world.valentineFloatingHeart.rotation.y += dt * 1.15;
    this.world.valentineFloatingHeart.position.y = 2.05 + Math.sin(elapsed * 2.4) * 0.14;

    // Pulse Player's 3D Woofer speaker cones & LED bar when active
    if (this.playerRig.wooferCones && this.playerRig.wooferLedMat) {
      const wooferActive = this.playerWooferTrack >= 0 && !this.audio.isMuted();
      if (wooferActive) {
        const beat = Math.pow(Math.max(0, Math.sin(elapsed * 12.6)), 2);
        const pulse = 1 + beat * 0.22;
        for (const cone of this.playerRig.wooferCones) {
          cone.scale.set(pulse, pulse, 1 + beat * 0.35);
        }
        this.playerRig.wooferLedMat.emissiveIntensity = 1.1 + beat * 1.9;
        this.playerRig.wooferLedMat.emissive.setHSL((elapsed * 0.28) % 1, 0.92, 0.55);
      } else {
        for (const cone of this.playerRig.wooferCones) {
          cone.scale.set(1, 1, 1);
        }
        this.playerRig.wooferLedMat.emissiveIntensity = 0.25;
        this.playerRig.wooferLedMat.emissive.setHex(0x0ea5e9);
      }
    }

    // Update Skyscraper Glass Lift ride if active
    if (this.activeLiftRide) {
      const ride = this.activeLiftRide;
      const speed = 13.5;
      const diff = ride.targetY - ride.lift.cabY;
      if (Math.abs(diff) <= speed * dt) {
        ride.lift.cabY = ride.targetY;
        ride.lift.rig.cab.position.y = ride.targetY;
        if (ride.goingUp) {
          this.playerX = ride.lift.roofCallX;
          this.playerZ = ride.lift.roofCallZ;
          this.playerY = ride.lift.roofY;
          this.showToast('Sky Observation Deck', 'Enjoy the Christmas skyline · Press F at ring to descend', 'reward', 3.4);
        } else {
          this.playerX = ride.lift.streetCallX;
          this.playerZ = ride.lift.streetCallZ;
          this.playerY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
          this.showToast('Street Level', 'Exited panoramic lift', 'neutral', 2.4);
        }
        this.playerGrounded = true;
        this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.activeLiftRide = null;
      } else {
        ride.lift.cabY += Math.sign(diff) * speed * dt;
        ride.lift.rig.cab.position.y = ride.lift.cabY;
        this.playerX = ride.lift.shaftX;
        this.playerZ = ride.lift.shaftZ;
        this.playerY = ride.lift.cabY + 0.16;
        this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.root.rotation.y = this.playerRotY;
      }
    }

    // Rest & heal at Player's Palm Villa front porch beacon
    if (!this.activeVehicle && !this.boardedShip && !this.pilotingShip && this.wastedTimer <= 0) {
      const distHome = Math.hypot(
        this.playerX - PLAYER_HOME_POS.porchX,
        this.playerZ - PLAYER_HOME_POS.porchZ,
      );
      if (distHome < 2.3 && this.health < this.maxHealth && this.homeHealCooldown <= 0) {
        this.health = this.maxHealth;
        this.homeHealCooldown = 6.0;
        this.audio.playCashPickup();
        this.showToast('Rested at Home · Health Full', 'Palm Villa Safehouse', 'reward', 2.8);
      }
    }

    if (this.heroPowerCooldown > 0) this.heroPowerCooldown = Math.max(0, this.heroPowerCooldown - dt);
    if (this.heroWebZipTimer > 0) this.heroWebZipTimer = Math.max(0, this.heroWebZipTimer - dt);

    if (this.wastedTimer > 0) {
      this.wastedTimer -= dt;
      if (this.wastedTimer <= 0) {
        this.respawnPlayer();
      }
    } else if (!this.activeLiftRide) {
      if (this.pilotingShip) {
        this.updatePilotedShip(dt);
      } else if (this.activeVehicle) {
        this.updatePlayerVehicle(dt, elapsed);
        if (this.isFiring && (this.activeVehicle.isTank || this.activeVehicle.isHeli)) {
          this.fireVehicleWeapon();
        }
      } else {
        this.updatePlayerOnFoot(dt, elapsed);
        if (this.isFiring && !this.inWater && WEAPONS[this.currentWeapon].automatic) {
          this.fireWeapon();
        }
      }
    }

    this.updateTrafficAndPolice(dt, elapsed);
    this.updateNauticShips(dt, elapsed);
    this.updateAirplane(dt, elapsed);
    this.updateUfo(dt, elapsed);
    this.updateBheriyanAbduction(dt, elapsed);
    this.world.skyPlanetOrbitRing.rotation.z += dt * 0.25;
    this.updateMonsters(dt, elapsed);
    this.updateGangChoppers(dt, elapsed);
    this.updateEcosystem(dt, elapsed);
    this.updateFishing(dt, elapsed);
    this.updateJobsAndBoatFerry(dt, elapsed);
    this.updateShowroomSales(dt);
    this.updateWeaponDeliveryDrop(dt, elapsed);
    this.resolveAllVehicleCollisions();
    this.resolveShipCollisions();
    this.resolveVehicleVsOnFootPlayer(dt);
    this.updatePedestrians(dt, elapsed);
    this.updateCollectiblesAndMissions(dt, elapsed);
    this.updateWantedSystem(dt);
    this.updateParticles(dt);
    this.updateHulkSmashRings(dt);
    this.updateTracers(dt);
    this.updateCamera(dt);

    // Advance 5-min Day / 5-min Night cycle and sync sky, lighting, and shadow frustum
    const focusX = this.pilotingShip
      ? this.pilotingShip.x
      : this.activeVehicle
      ? this.activeVehicle.x
      : this.playerX;
    const focusY = this.pilotingShip
      ? this.pilotingShip.y
      : this.activeVehicle
      ? this.activeVehicle.y
      : this.playerY;
    const focusZ = this.pilotingShip
      ? this.pilotingShip.z
      : this.activeVehicle
      ? this.activeVehicle.z
      : this.playerZ;
    this.updateDayNightCycle(dt, focusX, focusZ);
    this.updateShootingStars(dt, focusX, focusZ);
    this.updateChristmasSnow(dt, elapsed, focusX, focusY, focusZ);

    // Spatial roadside street music (distance-based volume attenuation: loud near, quiet mid, 0 when far)
    const musicSources: SpatialSourceState[] = [];
    for (const p of this.pedestrians) {
      if (p.boomboxPos && typeof p.trackIndex === 'number') {
        musicSources.push({
          trackIndex: p.trackIndex,
          x: p.boomboxPos.x,
          y: p.boomboxPos.y,
          z: p.boomboxPos.z,
          active: p.behavior === 'music_sit',
        });
      }
    }
    this.nearMusic = this.audio.updateSpatialMusic(focusX, focusY, focusZ, musicSources);

    // Audio telemetry
    const speedMag = this.pilotingShip
      ? Math.hypot(this.pilotingShip.vx, this.pilotingShip.vz)
      : this.activeVehicle
      ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz)
      : 0;
    const spec = this.activeVehicle ? VEHICLE_SPECS[this.activeVehicle.kind] : null;
    const speedNorm = this.pilotingShip
      ? Math.min(1, speedMag / 18)
      : spec
      ? Math.min(1, speedMag / spec.maxSpeed)
      : 0;
    const isDrifting =
      Boolean(this.activeVehicle) &&
      (this.keys.has('Space') || this.touchControls.drift) &&
      speedMag > 10;
    this.audio.updateVehicleTelemetry(
      Boolean(this.activeVehicle || this.pilotingShip),
      speedNorm,
      isDrifting,
      this.wantedLevel,
      elapsed,
    );

    this.renderer.render(this.scene, this.camera);

    // Throttled HUD callback (~20 Hz)
    if (elapsed - this.lastHudEmit >= 0.05) {
      this.lastHudEmit = elapsed;
      this.emitHudSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private respawnPlayer(): void {
    if (this.activeVehicle) {
      this.activeVehicle.rig.playerDriverGroup.visible = false;
      this.activeVehicle = null;
    }
    if (this.seatedChair) {
      this.chairOccupants.delete(this.seatedChair.id);
      this.seatedChair = null;
    }
    this.boardedShip = null;
    this.pilotingShip = null;
    this.heliAscend = false;
    this.heliDescend = false;
    this.playerAttackedTarget = null;
    this.activeGangWar = null;
    this.playerRig.root.visible = true;
    this.health = this.maxHealth;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.wantedPursuitTimer = 0;
    this.playerX = PLAYER_HOME_POS.spawnX;
    this.playerZ = PLAYER_HOME_POS.spawnZ;
    this.playerRotY = PLAYER_HOME_POS.spawnRotY;
    this.playerY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.cash = Math.max(0, this.cash - 500);
    this.persistSaveData();
    this.showToast('Woke Up at Home', '-$500 recovery · Back at Palm Villa', 'neutral', 3.5);
  }

  private updatePilotedShip(dt: number): void {
    const s = this.pilotingShip;
    if (!s) return;

    const keyThrottle =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.forward ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchControls.backward ? 1 : 0);
    const keySteer =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchControls.left ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchControls.right ? 1 : 0);

    const throttle = Math.abs(this.analogMove.y) > 0.12 ? this.analogMove.y : keyThrottle;
    const steerInput = Math.abs(this.analogMove.x) > 0.08 ? -this.analogMove.x : keySteer;
    const brake = this.keys.has('Space') || this.touchControls.drift || this.jumpQueued;
    this.jumpQueued = false;

    const maxSpd = s.kind === 'coastguard' ? 22 : s.kind === 'yacht' ? 19 : 14;
    const accel = 9.5;
    const turnRate = s.kind === 'coastguard' || s.kind === 'trawler' ? 0.68 : 0.45;

    const fwdX = Math.sin(s.rotY);
    const fwdZ = Math.cos(s.rotY);
    let forwardSpeed = s.vx * fwdX + s.vz * fwdZ;

    if (brake) {
      forwardSpeed = THREE.MathUtils.damp(forwardSpeed, 0, 2.8, dt);
    } else if (throttle > 0) {
      forwardSpeed += accel * throttle * dt;
    } else if (throttle < 0) {
      forwardSpeed += accel * 0.7 * throttle * dt;
    } else {
      forwardSpeed = THREE.MathUtils.damp(forwardSpeed, 0, 0.9, dt);
    }
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -7, maxSpd);

    const steerFactor = Math.max(0.35, Math.min(1, Math.abs(forwardSpeed) / 4));
    const dirSign = forwardSpeed >= -0.3 ? 1 : -1;
    s.rotY += steerInput * turnRate * steerFactor * dirSign * dt;

    s.vx = Math.sin(s.rotY) * forwardSpeed;
    s.vz = Math.cos(s.rotY) * forwardSpeed;
    s.x += s.vx * dt;
    s.z += s.vz * dt;

    // Keep large ship safely out of shallow shore, airport peninsula & enlarged island city
    const minBound = ISLAND_CENTER_X - WORLD_PLAY_BOUND + 16;
    const maxBound = ISLAND_CENTER_X + WORLD_PLAY_BOUND - 16;
    s.x = THREE.MathUtils.clamp(s.x, minBound, maxBound);
    s.z = THREE.MathUtils.clamp(s.z, ISLAND_CENTER_Z - WORLD_PLAY_BOUND + 16, ISLAND_CENTER_Z + WORLD_PLAY_BOUND - 16);

    const safeHalf = 235 + s.rig.halfWidth;
    const dx = s.x - ISLAND_CENTER_X;
    const dz = s.z - ISLAND_CENTER_Z;
    if (Math.abs(dx) < safeHalf && Math.abs(dz) < safeHalf) {
      if (safeHalf - Math.abs(dx) < safeHalf - Math.abs(dz)) {
        s.x = ISLAND_CENTER_X + (dx >= 0 ? safeHalf : -safeHalf);
        s.vx = 0;
      } else {
        s.z = ISLAND_CENTER_Z + (dz >= 0 ? safeHalf : -safeHalf);
        s.vz = 0;
      }
    }

    const apPad = 12 + s.rig.halfWidth;
    const apCx = (AIRPORT_BOUNDS.minX + AIRPORT_BOUNDS.maxX) * 0.5;
    const apCz = (AIRPORT_BOUNDS.minZ + AIRPORT_BOUNDS.maxZ) * 0.5;
    const apHalfW = (AIRPORT_BOUNDS.maxX - AIRPORT_BOUNDS.minX) * 0.5 + apPad;
    const apHalfD = (AIRPORT_BOUNDS.maxZ - AIRPORT_BOUNDS.minZ) * 0.5 + apPad;
    const adx = s.x - apCx;
    const adz = s.z - apCz;
    if (Math.abs(adx) < apHalfW && Math.abs(adz) < apHalfD) {
      if (apHalfW - Math.abs(adx) < apHalfD - Math.abs(adz)) {
        s.x = apCx + (adx >= 0 ? apHalfW : -apHalfW);
        s.vx = 0;
      } else {
        s.z = apCz + (adz >= 0 ? apHalfD : -apHalfD);
        s.vz = 0;
      }
    }
  }

  private updatePlayerOnFoot(dt: number, elapsed: number): void {
    const keyFwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.forward ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchControls.backward ? 1 : 0);
    const keyStrafe =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchControls.right ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchControls.left ? 1 : 0);

    const onShip = this.boardedShip;
    const floorBefore = onShip
      ? onShip.y + onShip.rig.deckY
      : this.getFloorHeightForEntity(this.playerX, this.playerZ, this.playerY);
    const wasInWater = this.inWater;
    const currentlyInWater = !onShip && floorBefore < WATER_LEVEL - 0.14 && this.playerY <= WATER_LEVEL + 0.18;
    this.inWater = currentlyInWater;
    if (wasInWater !== currentlyInWater) {
      this.syncEquippedWeaponMesh();
    }

    const heroSpec = HERO_POWERS.find((h) => h.id === this.equippedHeroPower) ?? null;
    const heroCanFly = Boolean(heroSpec?.canFly) && !onShip;

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = this.isFlyingHero
      ? (this.equippedHeroPower === 'superman' ? 42 : 34)
      : currentlyInWater
      ? sprinting ? 6.6 : 4.4
      : this.equippedHeroPower === 'spiderman'
      ? (sprinting ? 16.5 : 9.4)
      : this.equippedHeroPower === 'hulk'
      ? (sprinting ? 14.5 : 8.4)
      : sprinting ? 12.2 : 6.8;

    const joyMag = Math.hypot(this.analogMove.x, this.analogMove.y);
    const wantsJump = this.keys.has('Space') || this.touchControls.drift || this.jumpQueued;
    const wantsAscend = this.keys.has('Space') || this.heroFlyAscend || this.jumpQueued;
    const wantsDescend =
      this.keys.has('KeyX') ||
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight') ||
      this.heroFlyDescend;

    // Handle seated state cleanly: sit still with natural pose, or auto-stand on move/jump
    if (this.seatedChair) {
      if (joyMag > 0.25 || keyFwd !== 0 || keyStrafe !== 0 || wantsJump) {
        this.jumpQueued = false;
        this.standUpFromChair();
      } else {
        this.jumpQueued = false;
        const chair = this.seatedChair;
        const groundY = Math.max(0.02, this.world.groundHeightAt(chair.x, chair.z, this.world.ramps));
        this.playerX = chair.x + Math.sin(chair.rotY) * 0.06;
        this.playerZ = chair.z + Math.cos(chair.rotY) * 0.06;
        this.playerY = groundY + chair.seatY - 0.72;
        this.playerRotY = chair.rotY;
        this.playerRig.torso.position.y = 0.86;
        this.playerRig.torso.rotation.x = THREE.MathUtils.damp(this.playerRig.torso.rotation.x, -0.05, 12, dt);
        this.playerRig.torso.rotation.z = THREE.MathUtils.damp(this.playerRig.torso.rotation.z, 0, 12, dt);
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, -Math.PI * 0.45, 12, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, -Math.PI * 0.45, 12, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, -0.52, 12, dt);
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -0.52, 12, dt);
        this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, 0.1, 12, dt);
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, -0.1, 12, dt);
        if (this.playerRig.capePivot) {
          this.playerRig.capePivot.rotation.x = THREE.MathUtils.damp(this.playerRig.capePivot.rotation.x, 0.24, 10, dt);
          this.playerRig.capePivot.rotation.z = THREE.MathUtils.damp(this.playerRig.capePivot.rotation.z, 0, 10, dt);
        }
        this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.root.rotation.y = this.playerRotY;
        this.headlightSpot.intensity = 0;
        return;
      }
    }

    let targetVx = 0;
    let targetVz = 0;

    // In 360° Free Orbit mode (or Hero Flight), move along the camera's viewing direction and smoothly turn character
    const useCameraBasis = this.cameraMode === 'orbit360' || this.isFlyingHero;
    const basisYaw = useCameraBasis ? this.playerRotY + this.cameraYawOffset : this.playerRotY;
    const fwdX = Math.sin(basisYaw);
    const fwdZ = Math.cos(basisYaw);
    const rightX = -Math.cos(basisYaw);
    const rightZ = Math.sin(basisYaw);

    if (joyMag > 0.08) {
      // Joystick moves forward/backward/left/right
      const moveX = fwdX * this.analogMove.y + rightX * this.analogMove.x;
      const moveZ = fwdZ * this.analogMove.y + rightZ * this.analogMove.x;
      const norm = Math.hypot(moveX, moveZ) || 1;
      const speedScale = Math.min(1, joyMag) * (
        this.isFlyingHero
          ? moveSpeed
          : currentlyInWater
          ? (joyMag > 0.88 ? 6.5 : moveSpeed)
          : (joyMag > 0.88 ? Math.max(10.6, moveSpeed) : moveSpeed)
      );

      targetVx = (moveX / norm) * speedScale;
      targetVz = (moveZ / norm) * speedScale;
    } else if (keyFwd !== 0 || keyStrafe !== 0) {
      const moveX = fwdX * keyFwd + rightX * keyStrafe;
      const moveZ = fwdZ * keyFwd + rightZ * keyStrafe;
      const norm = Math.hypot(moveX, moveZ) || 1;
      targetVx = (moveX / norm) * moveSpeed;
      targetVz = (moveZ / norm) * moveSpeed;
    }

    if (useCameraBasis && Math.hypot(targetVx, targetVz) > 0.4) {
      const desiredRot = Math.atan2(targetVx, targetVz);
      let diff = desiredRot - this.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const step = diff * (1 - Math.exp(-10 * dt));
      this.playerRotY += step;
      this.cameraYawOffset -= step; // Keep 360° world camera direction locked while character turns!
    }

    if (this.heroWebZipTimer > 0) {
      this.playerVx = this.heroWebZipVel.x;
      this.playerVz = this.heroWebZipVel.z;
    } else {
      this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, this.isFlyingHero ? 6.5 : currentlyInWater ? 7 : 12, dt);
      this.playerVz = THREE.MathUtils.damp(this.playerVz, targetVz, this.isFlyingHero ? 6.5 : currentlyInWater ? 7 : 12, dt);
    }

    this.jumpQueued = false;

    if (this.isDancing && (currentlyInWater || Math.hypot(targetVx, targetVz) > 0.25 || (wantsJump && this.playerGrounded))) {
      this.isDancing = false;
      this.syncEquippedWeaponMesh();
    }
    if (this.isBegging && (currentlyInWater || joyMag > 0.25 || keyFwd !== 0 || keyStrafe !== 0 || wantsJump)) {
      this.isBegging = false;
      if (this.playerRig.begProps) this.playerRig.begProps.visible = false;
      this.syncEquippedWeaponMesh();
    }
    if (this.isFishing && (currentlyInWater || joyMag > 0.25 || keyFwd !== 0 || keyStrafe !== 0 || wantsJump)) {
      this.stopFishing();
    }

    if (heroCanFly && wantsAscend && !this.isFlyingHero && (this.keys.has('Space') || this.heroFlyAscend || !this.playerGrounded)) {
      this.isFlyingHero = true;
      this.playerGrounded = false;
    }

    if (this.isFlyingHero && heroCanFly) {
      if (wantsAscend) {
        this.playerVy = THREE.MathUtils.damp(this.playerVy, 24, 6.5, dt);
      } else if (wantsDescend) {
        this.playerVy = THREE.MathUtils.damp(this.playerVy, -22, 6.5, dt);
      } else {
        this.playerVy = THREE.MathUtils.damp(this.playerVy, Math.sin(elapsed * 2.5) * 0.5, 6.0, dt);
      }
      this.playerGrounded = false;
      this.inWater = false;
    } else {
      this.isFlyingHero = false;
      if (currentlyInWater) {
        const surfaceY = WATER_LEVEL - 0.52 + waveHeightAt(this.playerX, this.playerZ, elapsed) * 0.65;
        if (wantsJump && this.playerY < surfaceY + 0.35) {
          // Surface hop to climb onto marina piers or shallow beaches (or take off if Hero Can Fly)
          this.playerVy = heroCanFly ? 14 : 6.8;
          if (heroCanFly) this.isFlyingHero = true;
        } else {
          const buoy = (surfaceY - this.playerY) * 14;
          this.playerVy = THREE.MathUtils.damp(this.playerVy, buoy, 6.5, dt);
        }
        this.playerGrounded = false;
      } else {
        if (wantsJump && this.playerGrounded) {
          if (this.equippedHeroPower === 'hulk') {
            this.playerVy = 21.5;
            this.hulkSmashPending = true;
            this.audio.playHeroPower('hulk');
          } else if (this.equippedHeroPower === 'spiderman') {
            this.playerVy = 16.5;
            this.audio.playHeroPower('spiderman');
          } else {
            this.playerVy = 9.4;
          }
          this.playerGrounded = false;
        } else if (heroCanFly && wantsJump && !this.playerGrounded) {
          this.isFlyingHero = true;
          this.playerVy = 16;
        }
        this.playerVy -= (this.equippedHeroPower === 'spiderman' ? 19 : 24) * dt;
      }
    }

    this.playerX += this.playerVx * dt;
    this.playerZ += this.playerVz * dt;
    this.playerY += this.playerVy * dt;
    this.playerY = Math.min(this.playerY, 185);

    let floorY = this.getFloorHeightForEntity(this.playerX, this.playerZ, this.playerY);

    if (onShip) {
      // Check local ship cabin obstacles & walkable deck edge
      const dx = this.playerX - onShip.x;
      const dz = this.playerZ - onShip.z;
      const cos = Math.cos(onShip.rotY);
      const sin = Math.sin(onShip.rotY);
      let lx = dx * cos - dz * sin;
      let lz = dx * sin + dz * cos;

      const pad = 0.55;
      for (const ob of onShip.rig.cabinObstacles) {
        const rx = lx - ob.x;
        const rz = lz - ob.z;
        const ox = ob.halfW + pad - Math.abs(rx);
        const oz = ob.halfD + pad - Math.abs(rz);
        if (ox > 0 && oz > 0) {
          if (ox < oz) {
            lx += (rx >= 0 ? 1 : -1) * ox;
          } else {
            lz += (rz >= 0 ? 1 : -1) * oz;
          }
        }
      }

      this.playerX = onShip.x + lx * cos + lz * sin;
      this.playerZ = onShip.z - lx * sin + lz * cos;

      const wb = onShip.rig.walkBounds;
      if (Math.abs(lx) > wb.halfW + 0.55 || lz < wb.minZ - 0.55 || lz > wb.maxZ + 0.55) {
        // Stepped/jumped overboard into the ocean!
        this.boardedShip = null;
        this.showToast(`Dived off ${onShip.rig.name}`, 'Swim or press F nearby to board again', 'neutral', 2.4);
      } else {
        floorY = onShip.y + onShip.rig.deckY;
      }
    } else {
      const col = this.resolveBuildingCollision(this.playerX, this.playerZ, 0.65, this.playerY);
      this.playerX = col.x;
      this.playerZ = col.z;
    }

    if (this.playerY <= floorY) {
      this.playerY = floorY;
      this.playerVy = 0;
      this.playerGrounded = true;
      if (this.isFlyingHero && wantsDescend) {
        this.isFlyingHero = false;
      }
      if (this.hulkSmashPending) {
        this.hulkSmashPending = false;
        this.triggerHulkSmash(this.playerX, this.playerY, this.playerZ);
      }
    }

    // Animate character limbs (hero flight, swimming strokes in water, dance groove, or walking/aiming on land)
    const speedMag = Math.hypot(this.playerVx, this.playerVz);
    if (this.playerRig.heroMandalaShield?.visible) {
      this.playerRig.heroMandalaShield.rotation.z += dt * 3.2;
    }
    if (this.isFlyingHero) {
      const pitchTarget = this.equippedHeroPower === 'superman' && speedMag > 3 ? Math.PI * 0.32 : 0.14;
      this.playerRig.torso.rotation.x = THREE.MathUtils.damp(this.playerRig.torso.rotation.x, pitchTarget, 8, dt);
      this.playerRig.torso.rotation.z = THREE.MathUtils.damp(this.playerRig.torso.rotation.z, 0, 8, dt);
      this.playerRig.torso.position.y = 0.88 + Math.sin(elapsed * 4.5) * 0.04;
      this.playerRig.leftArm.rotation.x = this.equippedHeroPower === 'superman' ? -Math.PI * 0.85 : 0.35;
      this.playerRig.rightArm.rotation.x = this.equippedHeroPower === 'superman' ? -Math.PI * 0.85 : 0.35;
      this.playerRig.leftArm.rotation.z = 0.24;
      this.playerRig.rightArm.rotation.z = -0.24;
      this.playerRig.leftLeg.rotation.x = 0.22;
      this.playerRig.rightLeg.rotation.x = 0.08;
    } else if (currentlyInWater) {
      this.playerRig.torso.rotation.z = THREE.MathUtils.damp(this.playerRig.torso.rotation.z, 0, 10, dt);
      this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, 0, 10, dt);
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0, 10, dt);
      if (speedMag > 0.45) {
        this.walkCycle += dt * (sprinting || joyMag > 0.88 ? 11.5 : 8.5);
        this.playerRig.torso.rotation.x = THREE.MathUtils.damp(this.playerRig.torso.rotation.x, Math.PI * 0.38, 8, dt);
        this.playerRig.torso.position.y = THREE.MathUtils.damp(this.playerRig.torso.position.y, 0.92, 8, dt);
        this.playerRig.leftArm.rotation.x = -Math.PI * 0.55 + Math.sin(this.walkCycle) * 1.15;
        this.playerRig.rightArm.rotation.x = -Math.PI * 0.55 - Math.sin(this.walkCycle) * 1.15;
        this.playerRig.leftLeg.rotation.x = Math.sin(this.walkCycle * 2.1) * 0.45;
        this.playerRig.rightLeg.rotation.x = -Math.sin(this.walkCycle * 2.1) * 0.45;
        if (Math.random() < 0.25) {
          this.spawnParticle(
            this.playerX + (Math.random() - 0.5) * 0.6,
            WATER_LEVEL + 0.04,
            this.playerZ + (Math.random() - 0.5) * 0.6,
            (Math.random() - 0.5) * 1.2,
            0.7 + Math.random() * 0.6,
            (Math.random() - 0.5) * 1.2,
            false,
          );
        }
      } else {
        this.walkCycle += dt * 4.2;
        this.playerRig.torso.rotation.x = THREE.MathUtils.damp(this.playerRig.torso.rotation.x, 0.08, 8, dt);
        this.playerRig.torso.position.y = THREE.MathUtils.damp(this.playerRig.torso.position.y, 0.88, 8, dt);
        this.playerRig.leftArm.rotation.x = -0.35 + Math.sin(this.walkCycle) * 0.35;
        this.playerRig.rightArm.rotation.x = -0.35 - Math.sin(this.walkCycle) * 0.35;
        this.playerRig.leftLeg.rotation.x = Math.sin(this.walkCycle * 1.4) * 0.25;
        this.playerRig.rightLeg.rotation.x = -Math.sin(this.walkCycle * 1.4) * 0.25;
      }
    } else if (this.isBegging) {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, -1.25, 10, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, -1.25, 10, dt);
      this.playerRig.torso.rotation.x = THREE.MathUtils.damp(this.playerRig.torso.rotation.x, 0.24, 10, dt);
      this.playerRig.torso.rotation.z = THREE.MathUtils.damp(this.playerRig.torso.rotation.z, 0, 10, dt);
      const plea = Math.sin(elapsed * 2.8) * 0.16;
      this.playerRig.leftArm.rotation.x = -0.92 + plea;
      this.playerRig.rightArm.rotation.x = -1.04 - plea;
      this.playerRig.leftArm.rotation.z = 0;
      this.playerRig.rightArm.rotation.z = 0;
      this.playerRig.torso.position.y = 0.84;
    } else if (this.isDancing) {
      this.dancePhase += dt * 7.8;
      const groove = Math.sin(this.dancePhase);
      const bounce = Math.abs(Math.sin(this.dancePhase));
      const halfBeat = Math.sin(this.dancePhase * 0.5);
      this.playerRig.torso.position.y = 0.84 + bounce * 0.1;
      this.playerRig.torso.rotation.x = 0.08 + Math.sin(this.dancePhase * 2) * 0.06;
      this.playerRig.torso.rotation.z = halfBeat * 0.14;
      this.playerRig.leftArm.rotation.x = -0.85 + groove * 0.72;
      this.playerRig.leftArm.rotation.z = 0.35 + halfBeat * 0.28;
      this.playerRig.rightArm.rotation.x = -0.85 - groove * 0.72;
      this.playerRig.rightArm.rotation.z = -0.35 + halfBeat * 0.28;
      this.playerRig.leftLeg.rotation.x = groove * 0.42;
      this.playerRig.rightLeg.rotation.x = -groove * 0.42;
    } else {
      this.playerRig.torso.rotation.x = THREE.MathUtils.damp(this.playerRig.torso.rotation.x, 0, 12, dt);
      this.playerRig.torso.rotation.z = THREE.MathUtils.damp(this.playerRig.torso.rotation.z, 0, 12, dt);
      this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, 0, 12, dt);
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0, 12, dt);
      if (speedMag > 0.5 && this.playerGrounded) {
        this.walkCycle += dt * (sprinting || joyMag > 0.88 ? 13 : 8.5);
        const swing = Math.sin(this.walkCycle) * (sprinting ? 0.8 : 0.55);
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -swing * 0.8;
        this.playerRig.rightArm.rotation.x =
          this.currentWeapon !== 'fists' ? -Math.PI * 0.42 : swing * 0.8;
        this.playerRig.torso.position.y = 0.86 + Math.abs(Math.cos(this.walkCycle)) * 0.05;
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 12, dt);
        const idleArmTarget =
          this.isFishing
            ? -Math.PI * 0.44 + Math.sin(elapsed * 4.5) * 0.04
            : this.punchTimer > 0
            ? -Math.PI * 0.65
            : this.currentWeapon !== 'fists'
            ? (this.isFiring || this.muzzleTimer > 0 ? -Math.PI * 0.48 : -Math.PI * 0.16)
            : 0;
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          idleArmTarget,
          16,
          dt,
        );
        this.playerRig.torso.position.y = 0.86;
      }
    }

    if (this.playerRig.capePivot) {
      if (this.isFlyingHero) {
        this.playerRig.capePivot.rotation.x = THREE.MathUtils.damp(
          this.playerRig.capePivot.rotation.x,
          0.75 + Math.sin(elapsed * 12) * 0.12,
          10,
          dt,
        );
      } else if (this.isDancing) {
        this.playerRig.capePivot.rotation.x = THREE.MathUtils.damp(
          this.playerRig.capePivot.rotation.x,
          0.22 + Math.abs(Math.sin(this.dancePhase)) * 0.26,
          10,
          dt,
        );
        this.playerRig.capePivot.rotation.z = THREE.MathUtils.damp(
          this.playerRig.capePivot.rotation.z,
          Math.sin(this.dancePhase * 0.5) * 0.14,
          10,
          dt,
        );
      } else {
        const targetCapePitch =
          speedMag > 0.45
            ? 0.16 + Math.min(0.68, speedMag * 0.055) + Math.sin(this.walkCycle * 1.4) * 0.06
            : 0.1 + Math.sin(elapsed * 2.1) * 0.035;
        this.playerRig.capePivot.rotation.x = THREE.MathUtils.damp(
          this.playerRig.capePivot.rotation.x,
          targetCapePitch,
          8,
          dt,
        );
        this.playerRig.capePivot.rotation.z = THREE.MathUtils.damp(
          this.playerRig.capePivot.rotation.z,
          speedMag > 0.45 ? Math.sin(this.walkCycle) * 0.045 : 0,
          8,
          dt,
        );
      }
    }

    const sitYDrop = this.isBegging ? -0.34 : 0;
    this.playerRig.root.position.set(this.playerX, this.playerY + sitYDrop, this.playerZ);
    this.playerRig.root.rotation.y = this.playerRotY;

    this.headlightSpot.intensity = 0;
  }

  private updatePlayerVehicle(dt: number, elapsed: number): void {
    const v = this.activeVehicle!;
    const spec = VEHICLE_SPECS[v.kind];

    const keyThrottle =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.forward ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchControls.backward ? 1 : 0);
    const keySteer =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchControls.left ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchControls.right ? 1 : 0);

    const throttle = Math.abs(this.analogMove.y) > 0.12 ? this.analogMove.y : keyThrottle;
    const steerInput = Math.abs(this.analogMove.x) > 0.08 ? -this.analogMove.x : keySteer;
    const handbrake = this.keys.has('Space') || this.touchControls.drift || this.jumpQueued;
    this.jumpQueued = false;
    const turbo = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && throttle > 0;

    // 3D Helicopter Flight Handling
    if (v.isHeli) {
      const ascend = this.keys.has('Space') || this.heliAscend || this.touchControls.drift;
      const descend =
        this.keys.has('KeyX') ||
        this.keys.has('ControlLeft') ||
        this.keys.has('ControlRight') ||
        this.heliDescend;

      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);
      const rightX = Math.cos(v.rotY);
      const rightZ = -Math.sin(v.rotY);

      let forwardSpeed = v.vx * fwdX + v.vz * fwdZ;
      let lateralSpeed = v.vx * rightX + v.vz * rightZ;

      const maxSpd = turbo ? spec.maxSpeed * 1.15 : spec.maxSpeed;
      if (throttle !== 0) {
        forwardSpeed += spec.accel * throttle * dt;
      } else {
        forwardSpeed = THREE.MathUtils.damp(forwardSpeed, 0, 1.8, dt);
      }
      forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -spec.reverseSpeed, maxSpd);
      v.rotY += steerInput * spec.turnRate * dt;
      lateralSpeed = THREE.MathUtils.damp(lateralSpeed, 0, spec.grip, dt);

      const newFwdX = Math.sin(v.rotY);
      const newFwdZ = Math.cos(v.rotY);
      const newRightX = Math.cos(v.rotY);
      const newRightZ = -Math.sin(v.rotY);
      v.vx = newFwdX * forwardSpeed + newRightX * lateralSpeed;
      v.vz = newFwdZ * forwardSpeed + newRightZ * lateralSpeed;

      if (ascend) {
        v.vy = THREE.MathUtils.damp(v.vy, 17, 6.5, dt);
      } else if (descend) {
        v.vy = THREE.MathUtils.damp(v.vy, -15, 6.5, dt);
      } else {
        v.vy = THREE.MathUtils.damp(v.vy, 0, 5.5, dt);
      }

      v.x += v.vx * dt;
      v.z += v.vz * dt;
      v.y += v.vy * dt;

      const floorY = Math.max(WATER_LEVEL + 0.35, this.getFloorHeightForEntity(v.x, v.z, v.y));
      if (v.y <= floorY) {
        v.y = floorY;
        v.vy = 0;
        v.grounded = true;
      } else {
        v.grounded = false;
      }
      v.y = Math.min(v.y, 185);

      const col = this.resolveBuildingCollision(v.x, v.z, 1.85, v.y);
      v.x = col.x;
      v.z = col.z;

      if (v.rig.mainRotor) {
        v.rig.mainRotor.rotation.y += dt * (v.grounded && !ascend ? 14 : 32);
      }
      if (v.rig.tailRotor) {
        v.rig.tailRotor.rotation.x += dt * 34;
      }
      v.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(v.rig.bodyPivot.rotation.x, throttle * 0.16, 6, dt);
      v.rig.bodyPivot.rotation.z = THREE.MathUtils.damp(v.rig.bodyPivot.rotation.z, -steerInput * 0.14, 6, dt);
      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.rotY;

      this.playerX = v.x;
      this.playerY = v.y;
      this.playerZ = v.z;
      this.playerRotY = v.rotY;
      this.headlightSpot.intensity = 0;
      return;
    }

    // Forward & Right basis in XZ plane
    const fwdX = Math.sin(v.rotY);
    const fwdZ = Math.cos(v.rotY);
    const rightX = Math.cos(v.rotY);
    const rightZ = -Math.sin(v.rotY);

    let forwardSpeed = v.vx * fwdX + v.vz * fwdZ;
    let lateralSpeed = v.vx * rightX + v.vz * rightZ;

    // Acceleration / Braking
    const maxSpd = turbo ? spec.maxSpeed * 1.18 : spec.maxSpeed;
    const accelForce = turbo ? spec.accel * 1.35 : spec.accel;

    if (throttle > 0 && v.grounded) {
      forwardSpeed += accelForce * dt;
    } else if (throttle < 0 && v.grounded) {
      if (forwardSpeed > 2) {
        forwardSpeed -= accelForce * 1.65 * dt;
      } else {
        forwardSpeed -= spec.accel * 0.7 * dt;
      }
    } else if (v.grounded) {
      forwardSpeed = THREE.MathUtils.damp(forwardSpeed, 0, handbrake ? 2.6 : v.isBoat ? 1.45 : 1.15, dt);
    }

    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -spec.reverseSpeed, maxSpd);

    // Steering proportional to speed (boats & tanks retain low-speed turn control)
    const speedFactor = v.isBoat || v.isTank
      ? Math.max(0.4, THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 9, 0, 1))
      : THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 11, 0, 1);
    const dirSign = forwardSpeed >= -0.5 ? 1 : -1;
    const driftSteerBoost = handbrake ? 1.35 : 1.0;
    v.rotY += steerInput * spec.turnRate * speedFactor * driftSteerBoost * dirSign * dt;

    // Lateral tire/hull grip
    const gripFactor = v.grounded ? (handbrake ? spec.driftGrip : spec.grip) : 0.4;
    lateralSpeed = THREE.MathUtils.damp(lateralSpeed, 0, gripFactor, dt);

    // Recompute world velocity along new heading
    const newFwdX = Math.sin(v.rotY);
    const newFwdZ = Math.cos(v.rotY);
    const newRightX = Math.cos(v.rotY);
    const newRightZ = -Math.sin(v.rotY);

    v.vx = newFwdX * forwardSpeed + newRightX * lateralSpeed;
    v.vz = newFwdZ * forwardSpeed + newRightZ * lateralSpeed;

    if (v.isBoat) {
      // Water wake spray particles behind boat stern
      if (Math.abs(forwardSpeed) > 4.2 && Math.random() < 0.65) {
        this.spawnParticle(
          v.x - newFwdX * (v.kind === 'jetski' ? 1.3 : 2.5) + (Math.random() - 0.5) * 0.8,
          WATER_LEVEL + 0.05,
          v.z - newFwdZ * (v.kind === 'jetski' ? 1.3 : 2.5) + (Math.random() - 0.5) * 0.8,
          -v.vx * 0.14 + (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 0.9,
          -v.vz * 0.14 + (Math.random() - 0.5) * 1.4,
          false,
        );
      }

      v.x += v.vx * dt;
      v.z += v.vz * dt;
      const landY = islandTerrainHeightAt(v.x, v.z);
      const waterY = WATER_LEVEL + waveHeightAt(v.x, v.z, elapsed) - 0.08;
      if (landY > WATER_LEVEL - 0.04) {
        // Shallow sand drags boat hull
        v.vx *= 0.9;
        v.vz *= 0.9;
        v.y = THREE.MathUtils.damp(v.y, landY, 12, dt);
      } else {
        v.y = THREE.MathUtils.damp(v.y, waterY, 7.5, dt);
      }
      v.grounded = true;
    } else {
      // Drift cash reward + tire smoke particles
      const isDrifting = v.grounded && Math.abs(lateralSpeed) > 4.8 && Math.abs(forwardSpeed) > 10;
      if (isDrifting) {
        this.currentDriftScore += Math.abs(lateralSpeed) * dt * 12;
        if (Math.random() < 0.55) {
          this.spawnParticle(
            v.x - newFwdX * 1.6 + (Math.random() - 0.5) * 1.2,
            v.y + 0.18,
            v.z - newFwdZ * 1.6 + (Math.random() - 0.5) * 1.2,
            -v.vx * 0.1,
            0.9 + Math.random() * 0.7,
            -v.vz * 0.1,
            false,
          );
        }
      } else if (this.currentDriftScore > 40) {
        const earned = Math.round(this.currentDriftScore / 10) * 10;
        this.cash += earned;
        if (earned > this.bestDriftCash) this.bestDriftCash = earned;
        this.stuntBonusText = `Drift Bonus +$${earned.toLocaleString()}`;
        this.stuntBannerTimer = 2.4;
        this.currentDriftScore = 0;
        this.persistSaveData();
      } else {
        this.currentDriftScore = 0;
      }

      // Ramp launch & Gravity
      const prevFloorY = this.world.groundHeightAt(v.x, v.z, this.world.ramps);
      v.x += v.vx * dt;
      v.z += v.vz * dt;
      const nextFloorY = this.world.groundHeightAt(v.x, v.z, this.world.ramps);

      // Slow land cars down heavily if driven into deep water
      if (nextFloorY < WATER_LEVEL - 0.18) {
        v.vx *= 0.92;
        v.vz *= 0.92;
      }

      if (v.grounded && prevFloorY > 0.35 && nextFloorY < prevFloorY - 0.25 && Math.abs(forwardSpeed) > 12) {
        v.vy = Math.min(13.5, Math.abs(forwardSpeed) * 0.32);
        v.grounded = false;
      }

      if (!v.grounded) {
        v.airTime += dt;
        v.vy -= 25 * dt;
        v.y += v.vy * dt;
        if (v.y <= nextFloorY) {
          v.y = nextFloorY;
          v.vy = 0;
          v.grounded = true;
          if (v.airTime > 0.55) {
            const stuntCash = Math.round(v.airTime * 450);
            this.cash += stuntCash;
            this.stuntBonusText = `Stunt Air ${v.airTime.toFixed(1)}s +$${stuntCash.toLocaleString()}`;
            this.stuntBannerTimer = 2.6;
            this.audio.playCashPickup();
            this.persistSaveData();
          }
          v.airTime = 0;
        }
      } else {
        v.y = THREE.MathUtils.damp(v.y, nextFloorY, 18, dt);
      }
    }

    // Building, Pier & Perimeter Dual-Sphere Collision
    const col = this.resolveVehicleVsBuildings(v);
    if (col.hit) {
      const impact = Math.abs(v.vx * col.nx + v.vz * col.nz);
      if (impact > 6) {
        this.audio.playCrash(Math.min(1, impact / 35));
        for (let i = 0; i < 6; i++) {
          this.spawnParticle(
            v.x,
            v.y + 0.65,
            v.z,
            (Math.random() - 0.5) * 10,
            2 + Math.random() * 5,
            (Math.random() - 0.5) * 10,
            true,
          );
        }
        if (impact > 18 && !v.isTank) {
          v.hp -= (impact - 16) * 0.85;
          if (v.hp <= 0) {
            this.destroyVehicle(v);
            return;
          }
        }
      }
      const dot = v.vx * col.nx + v.vz * col.nz;
      if (dot < 0) {
        v.vx -= 1.28 * dot * col.nx;
        v.vz -= 1.28 * dot * col.nz;
        v.vx *= 0.72;
        v.vz *= 0.72;
      }
    }

    // Visual Rig Animation: wheels / propellers / tank turret, steering, suspension lean
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerInput * 0.42, 12, dt);
    v.rig.frontLeftPivot.rotation.y = v.steerAngle;
    v.rig.frontRightPivot.rotation.y = v.steerAngle;

    if (v.isTank && v.rig.turretGroup) {
      v.rig.turretGroup.rotation.y = this.cameraYawOffset;
      v.turretYaw = v.rotY + this.cameraYawOffset;
    }

    if (v.isBoat) {
      v.wheelSpin += (forwardSpeed * 1.4 + 2.5) * dt;
      for (const prop of v.rig.wheelMeshes) {
        prop.rotation.z = v.wheelSpin;
      }
      const targetRoll = THREE.MathUtils.clamp(-lateralSpeed * 0.018 - steerInput * 0.08 * speedFactor, -0.18, 0.18);
      const targetPitch =
        THREE.MathUtils.clamp(-forwardSpeed * 0.0055, -0.14, 0.08) +
        Math.sin(elapsed * 2.5) * 0.025;
      v.rig.bodyPivot.rotation.z = THREE.MathUtils.damp(v.rig.bodyPivot.rotation.z, targetRoll, 8, dt);
      v.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(v.rig.bodyPivot.rotation.x, targetPitch, 8, dt);
    } else {
      v.wheelSpin += (forwardSpeed / 0.37) * dt;
      for (const w of v.rig.wheelMeshes) {
        w.rotation.x = v.wheelSpin;
      }

      const targetRoll = THREE.MathUtils.clamp(-lateralSpeed * 0.012, -0.1, 0.1);
      const targetPitch = THREE.MathUtils.clamp(
        (throttle < 0 ? 0.04 : throttle > 0 ? -0.03 : 0) - v.vy * 0.014,
        -0.16,
        0.16,
      );
      v.rig.bodyPivot.rotation.z = THREE.MathUtils.damp(v.rig.bodyPivot.rotation.z, targetRoll, 10, dt);
      v.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(v.rig.bodyPivot.rotation.x, targetPitch, 10, dt);
    }

    v.rig.taillightMat.emissiveIntensity = throttle < 0 || handbrake ? 2.4 : 0.75;

    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.y = v.rotY;

    // Keep player coords synced with vehicle
    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;
    this.playerRotY = v.rotY;

    // Headlight spot beam (active at sunset / night)
    if (this.timeOfDay !== 'day') {
      this.headlightSpot.intensity = this.timeOfDay === 'night' ? 42 : 16;
      this.headlightSpot.position.set(v.x + newFwdX * 2.2, v.y + 0.85, v.z + newFwdZ * 2.2);
      this.headlightSpot.target.position.set(v.x + newFwdX * 24, v.y, v.z + newFwdZ * 24);
    } else {
      this.headlightSpot.intensity = 0;
    }
  }

  private updateTrafficAndPolice(dt: number, elapsed: number): void {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;

      if (v.isHeli) {
        v.vx = THREE.MathUtils.damp(v.vx, 0, 5, dt);
        v.vz = THREE.MathUtils.damp(v.vz, 0, 5, dt);
        v.x += v.vx * dt;
        v.z += v.vz * dt;
        v.y = this.world.groundHeightAt(v.x, v.z, this.world.ramps);
        v.rig.root.position.set(v.x, v.y, v.z);
        v.rig.root.rotation.set(0, v.rotY, 0);
        continue;
      }

      // Police flashing siren beacons
      const policeActive =
        v.isPolice &&
        (this.wantedLevel > 0 || Boolean(this.gangBustTarget) || v.chasing);
      if (v.isPolice && v.rig.sirenRedMat && v.rig.sirenBlueMat) {
        if (policeActive) {
          const flash = Math.sin(elapsed * 18) > 0;
          v.rig.sirenRedMat.emissiveIntensity = flash ? 3.2 : 0.25;
          v.rig.sirenBlueMat.emissiveIntensity = flash ? 0.25 : 3.2;
        } else {
          v.rig.sirenRedMat.emissiveIntensity = 0.4;
          v.rig.sirenBlueMat.emissiveIntensity = 0.4;
        }
      }

      if (v.isPolice && (this.wantedLevel > 0 || this.gangBustTarget)) {
        v.chasing = true;
        const chaseTx = this.wantedLevel > 0 ? px : this.gangBustTarget!.x;
        const chaseTz = this.wantedLevel > 0 ? pz : this.gangBustTarget!.z;
        const dx = chaseTx - v.x;
        const dz = chaseTz - v.z;
        const dist = Math.hypot(dx, dz);
        let desiredRot = Math.atan2(dx, dz);

        // Building obstacle-avoidance feelers so police steer around blocks cleanly
        const aheadBlocked = this.isPointBlocked(
          v.x + Math.sin(v.rotY) * 6.5,
          v.z + Math.cos(v.rotY) * 6.5,
          1.7,
        );
        if (aheadBlocked) {
          const leftClear = !this.isPointBlocked(
            v.x + Math.sin(v.rotY + 0.7) * 7.5,
            v.z + Math.cos(v.rotY + 0.7) * 7.5,
            1.6,
          );
          const rightClear = !this.isPointBlocked(
            v.x + Math.sin(v.rotY - 0.7) * 7.5,
            v.z + Math.cos(v.rotY - 0.7) * 7.5,
            1.6,
          );
          if (leftClear && !rightClear) desiredRot = v.rotY + 1.05;
          else if (rightClear && !leftClear) desiredRot = v.rotY - 1.05;
          else desiredRot = v.rotY + 1.35;
        }

        let diff = desiredRot - v.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.rotY += THREE.MathUtils.clamp(diff, -2.5 * dt, 2.5 * dt);

        const chaseSpeed = dist > 14 ? 22 + this.wantedLevel * 2.0 : dist > 3.2 ? 15 : 6;
        const targetVx = Math.sin(v.rotY) * chaseSpeed;
        const targetVz = Math.cos(v.rotY) * chaseSpeed;
        const nextX = v.x + targetVx * dt;
        const nextZ = v.z + targetVz * dt;

        // Keep land police cruisers from driving off beaches into deep water
        if (islandTerrainHeightAt(nextX, nextZ) < WATER_LEVEL + 0.05) {
          v.vx = THREE.MathUtils.damp(v.vx, 0, 8, dt);
          v.vz = THREE.MathUtils.damp(v.vz, 0, 8, dt);
        } else {
          v.vx = THREE.MathUtils.damp(v.vx, targetVx, 4.5, dt);
          v.vz = THREE.MathUtils.damp(v.vz, targetVz, 4.5, dt);
          v.x += v.vx * dt;
          v.z += v.vz * dt;
        }

        // If police cruiser arrived to bust a street gang fight, scatter all NPC gangsters!
        if (this.wantedLevel === 0 && this.gangBustTarget && dist < 24) {
          let bustedAny = false;
          for (const gp of this.pedestrians) {
            if (gp.gangId && gp.gangId !== 'player' && gp.behavior === 'gang_fight') {
              gp.behavior = 'gang_flee';
              gp.fleeTimer = 9.0;
              gp.gangTarget = null;
              gp.rotY = Math.atan2(gp.x - v.x, gp.z - v.z);
              bustedAny = true;
            }
          }
          if (bustedAny) {
            this.showToast(
              'Police Busted Gang Fight!',
              'All rival gangsters are scattering from the sirens!',
              'neutral',
              3.2,
            );
          }
          this.gangBustTarget = null;
        }
      } else if (v.isBoat && v.isTraffic && v.aiLoopAngle !== undefined) {
        const radius = v.aiLoopRadius ?? 305;
        const dir = v.aiLoopDir ?? 1;
        const angVel = (v.aiSpeed / radius) * dir;
        v.aiLoopAngle += angVel * dt;
        const targetX = ISLAND_CENTER_X + Math.cos(v.aiLoopAngle) * radius;
        const targetZ = ISLAND_CENTER_Z + Math.sin(v.aiLoopAngle) * radius;
        v.vx = (targetX - v.x) / Math.max(0.001, dt);
        v.vz = (targetZ - v.z) / Math.max(0.001, dt);
        v.x = targetX;
        v.z = targetZ;
        v.rotY = Math.atan2(v.vx, v.vz);
      } else if (v.isTraffic) {
        v.chasing = false;
        // Check if another car or on-foot player is directly ahead on the lane so traffic yields politely
        let blockedAhead = false;
        const fwdX = v.aiAxis === 'x' ? v.aiDir : 0;
        const fwdZ = v.aiAxis === 'z' ? v.aiDir : 0;
        for (const other of this.vehicles) {
          if (other === v) continue;
          const relX = other.x - v.x;
          const relZ = other.z - v.z;
          const ahead = relX * fwdX + relZ * fwdZ;
          const side = Math.abs(relX * fwdZ - relZ * fwdX);
          if (ahead > 0 && ahead < 8.5 && side < 2.3) {
            blockedAhead = true;
            break;
          }
        }
        if (!blockedAhead && !this.activeVehicle && !v.isBoat) {
          const relPx = this.playerX - v.x;
          const relPz = this.playerZ - v.z;
          const aheadP = relPx * fwdX + relPz * fwdZ;
          const sideP = Math.abs(relPx * fwdZ - relPz * fwdX);
          if (aheadP > 0 && aheadP < 7.5 && sideP < 2.5) {
            blockedAhead = true;
          }
        }

        const spd = blockedAhead ? 0 : v.aiSpeed;
        if (v.aiAxis === 'z') {
          let lanePull = 0;
          if (v.isPolice) {
            let bestRoad = ROAD_XS[0];
            let bestDist = Infinity;
            for (const rx of ROAD_XS) {
              const d = Math.abs(v.x - rx);
              if (d < bestDist) {
                bestDist = d;
                bestRoad = rx;
              }
            }
            const targetX = bestRoad - v.aiDir * 4.2;
            lanePull = THREE.MathUtils.clamp((targetX - v.x) * 2.5, -8, 8);
          }
          v.vx = THREE.MathUtils.damp(v.vx, lanePull, 6, dt);
          v.vz = THREE.MathUtils.damp(v.vz, v.aiDir * spd, 4, dt);
          v.z += v.vz * dt;
          v.x += v.vx * dt;
          v.rotY = v.aiDir > 0 ? 0 : Math.PI;
          if (v.z > 190) v.z = -214;
          if (v.z < -214) v.z = 190;
        } else {
          let lanePull = 0;
          if (v.isPolice) {
            let bestRoad = ROAD_ZS[0];
            let bestDist = Infinity;
            for (const rz of ROAD_ZS) {
              const d = Math.abs(v.z - rz);
              if (d < bestDist) {
                bestDist = d;
                bestRoad = rz;
              }
            }
            const targetZ = bestRoad + v.aiDir * 4.2;
            lanePull = THREE.MathUtils.clamp((targetZ - v.z) * 2.5, -8, 8);
          }
          v.vx = THREE.MathUtils.damp(v.vx, v.aiDir * spd, 4, dt);
          v.vz = THREE.MathUtils.damp(v.vz, lanePull, 6, dt);
          v.x += v.vx * dt;
          v.z += v.vz * dt;
          v.rotY = v.aiDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          if (v.x > 190) v.x = -214;
          if (v.x < -214) v.x = 190;
        }
      } else {
        v.vx = THREE.MathUtils.damp(v.vx, 0, 3.5, dt);
        v.vz = THREE.MathUtils.damp(v.vz, 0, 3.5, dt);
        v.x += v.vx * dt;
        v.z += v.vz * dt;
      }

      // Resolve building/pier collisions for EVERY AI/parked vehicle so nothing ever clips
      const col = this.resolveVehicleVsBuildings(v);
      if (col.hit) {
        const dot = v.vx * col.nx + v.vz * col.nz;
        if (dot < 0) {
          v.vx -= 1.2 * dot * col.nx;
          v.vz -= 1.2 * dot * col.nz;
        }
        v.vx *= 0.65;
        v.vz *= 0.65;
        if (v.isPolice && this.wantedLevel > 0) {
          v.rotY += 0.9 * dt * 10;
        }
      }

      const aiSpd = Math.hypot(v.vx, v.vz);
      if (v.isBoat) {
        v.wheelSpin += (aiSpd * 1.4 + 1.5) * dt;
        for (const prop of v.rig.wheelMeshes) prop.rotation.z = v.wheelSpin;
        const landY = islandTerrainHeightAt(v.x, v.z);
        const waterY = WATER_LEVEL + waveHeightAt(v.x, v.z, elapsed) - 0.08;
        v.y = landY > WATER_LEVEL - 0.04 ? landY : waterY;
        v.rig.bodyPivot.rotation.x = Math.sin(elapsed * 2.2 + v.x * 0.1) * 0.03;
      } else {
        if (aiSpd > 0.2) {
          v.wheelSpin += (aiSpd / 0.37) * dt;
          for (const w of v.rig.wheelMeshes) w.rotation.x = v.wheelSpin;
        }
        v.y = this.world.groundHeightAt(v.x, v.z, this.world.ramps);
      }
      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.rotY;
    }
  }

  private resolveAllVehicleCollisions(): void {
    const offsets = [1.22, -1.22];
    const minDist = 2.32; // sum of two 1.16m bumper spheres

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const a = this.vehicles[i];
        const aFwdX = Math.sin(a.rotY);
        const aFwdZ = Math.cos(a.rotY);

        for (let j = i + 1; j < this.vehicles.length; j++) {
          const b = this.vehicles[j];
          if ((a.isHeli && a.y > b.y + 3.5) || (b.isHeli && b.y > a.y + 3.5)) continue;
          if (Math.abs(a.x - b.x) > 6.5 || Math.abs(a.z - b.z) > 6.5) continue;

          const bFwdX = Math.sin(b.rotY);
          const bFwdZ = Math.cos(b.rotY);

          for (const oa of offsets) {
            const ax = a.x + aFwdX * oa;
            const az = a.z + aFwdZ * oa;

            for (const ob of offsets) {
              const bx = b.x + bFwdX * ob;
              const bz = b.z + bFwdZ * ob;
              const dx = ax - bx;
              const dz = az - bz;
              const dist = Math.hypot(dx, dz);

              if (dist > 0.001 && dist < minDist) {
                const nx = dx / dist;
                const nz = dz / dist;
                const overlap = (minDist - dist) * 0.52;

                a.x += nx * overlap;
                a.z += nz * overlap;
                b.x -= nx * overlap;
                b.z -= nz * overlap;

                if (iter === 0) {
                  const rvx = a.vx - b.vx;
                  const rvz = a.vz - b.vz;
                  const relAlongNormal = rvx * nx + rvz * nz;
                  if (relAlongNormal < 0) {
                    const impulse = -1.35 * relAlongNormal * 0.5;
                    a.vx += nx * impulse;
                    a.vz += nz * impulse;
                    b.vx -= nx * impulse;
                    b.vz -= nz * impulse;

                    const relSpeed = -relAlongNormal;
                    const involvesPlayer = a === this.activeVehicle || b === this.activeVehicle;
                    if (involvesPlayer && relSpeed > 6.5) {
                      this.audio.playCrash(Math.min(1, relSpeed / 30));
                      for (let k = 0; k < 4; k++) {
                        this.spawnParticle(
                          (ax + bx) * 0.5,
                          Math.max(a.y, b.y) + 0.65,
                          (az + bz) * 0.5,
                          (Math.random() - 0.5) * 8,
                          2 + Math.random() * 4,
                          (Math.random() - 0.5) * 8,
                          true,
                        );
                      }
                      const other = a === this.activeVehicle ? b : a;
                      if (other.isPolice) {
                        this.raiseWantedLevel(Math.max(1, this.wantedLevel + 1));
                      } else if (relSpeed > 18) {
                        this.reportCrime(other.x, other.z, 1);
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // Re-sync positions after collision solver
    const elapsedNow = this.clock.elapsedTime;
    for (const v of this.vehicles) {
      if (!v.isHeli || v.y <= 4.5) {
        this.resolveVehicleVsBuildings(v);
        if (v.isBoat) {
          const landY = islandTerrainHeightAt(v.x, v.z);
          v.y = landY > WATER_LEVEL - 0.04 ? landY : WATER_LEVEL + waveHeightAt(v.x, v.z, elapsedNow) - 0.08;
        } else if (!v.isHeli) {
          v.y = this.world.groundHeightAt(v.x, v.z, this.world.ramps);
        }
      }
      v.rig.root.position.set(v.x, v.y, v.z);
      if (v === this.activeVehicle) {
        this.playerX = v.x;
        this.playerY = v.y;
        this.playerZ = v.z;
      }
    }
  }

  private updateNauticShips(dt: number, elapsed: number): void {
    const px = this.pilotingShip
      ? this.pilotingShip.x
      : this.activeVehicle
      ? this.activeVehicle.x
      : this.playerX;
    const pz = this.pilotingShip
      ? this.pilotingShip.z
      : this.activeVehicle
      ? this.activeVehicle.z
      : this.playerZ;

    for (const s of this.ships) {
      const prevX = s.x;
      const prevZ = s.z;
      const prevRotY = s.rotY;

      if (s !== this.pilotingShip && !s.manualControl) {
        const angVel = (s.speed / s.loopRadius) * s.loopDir;
        s.loopAngle += angVel * dt;

        const nextX = ISLAND_CENTER_X + Math.cos(s.loopAngle) * s.loopRadius;
        const nextZ = ISLAND_CENTER_Z + Math.sin(s.loopAngle) * s.loopRadius;
        s.vx = (nextX - s.x) / Math.max(0.001, dt);
        s.vz = (nextZ - s.z) / Math.max(0.001, dt);
        s.x = nextX;
        s.z = nextZ;
        s.rotY = Math.atan2(s.vx, s.vz);
      } else if (s !== this.pilotingShip && s.manualControl) {
        s.vx = THREE.MathUtils.damp(s.vx, 0, 1.2, dt);
        s.vz = THREE.MathUtils.damp(s.vz, 0, 1.2, dt);
        s.x += s.vx * dt;
        s.z += s.vz * dt;
      }

      const swell = waveHeightAt(s.x, s.z, elapsed) * 0.55;
      s.y = WATER_LEVEL + swell;

      s.rig.root.position.set(s.x, s.y, s.z);
      s.rig.root.rotation.y = s.rotY;
      s.rig.hullPivot.rotation.z = Math.sin(elapsed * 0.9 + s.loopAngle * 2) * 0.022;
      s.rig.hullPivot.rotation.x = Math.cos(elapsed * 0.7 + s.loopAngle) * 0.015;
      s.rig.radarMesh.rotation.y += dt * 2.2;

      // Animate on-deck NPC crew walking & patrolling
      for (const crew of s.rig.npcCrew) {
        if (crew.patrolAmp > 0.05) {
          const t = elapsed * 0.95 + crew.phase;
          const offset = Math.sin(t) * crew.patrolAmp;
          const dirSign = Math.cos(t) >= 0 ? 1 : -1;
          if (crew.patrolAxis === 'z') {
            crew.rig.root.position.set(crew.baseX, crew.baseY, crew.baseZ + offset);
            crew.rig.root.rotation.y = dirSign > 0 ? 0 : Math.PI;
          } else {
            crew.rig.root.position.set(crew.baseX + offset, crew.baseY, crew.baseZ);
            crew.rig.root.rotation.y = dirSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          }
          const swing = Math.sin(elapsed * 5.2 + crew.phase) * 0.45;
          crew.rig.leftLeg.rotation.x = swing;
          crew.rig.rightLeg.rotation.x = -swing;
          crew.rig.leftArm.rotation.x = -swing * 0.6;
          crew.rig.rightArm.rotation.x = swing * 0.6;
        } else {
          crew.rig.root.rotation.y = crew.baseRotY + Math.sin(elapsed * 0.7 + crew.phase) * 0.14;
        }
      }

      // Carry player smoothly when standing on or piloting this ship
      if (this.pilotingShip === s) {
        const cosY = Math.cos(s.rotY);
        const sinY = Math.sin(s.rotY);
        this.playerX = s.x + s.rig.helmPos.x * cosY + s.rig.helmPos.z * sinY;
        this.playerZ = s.z - s.rig.helmPos.x * sinY + s.rig.helmPos.z * cosY;
        this.playerY = s.y + s.rig.helmPos.y;
        this.playerRotY = s.rotY;
        this.playerRig.root.visible = true;
        this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.root.rotation.y = this.playerRotY;
      } else if (this.boardedShip === s) {
        const relX = this.playerX - prevX;
        const relZ = this.playerZ - prevZ;
        const dRot = s.rotY - prevRotY;
        const cosR = Math.cos(dRot);
        const sinR = Math.sin(dRot);
        this.playerX = s.x + (relX * cosR + relZ * sinR);
        this.playerZ = s.z + (-relX * sinR + relZ * cosR);
        this.playerRotY += dRot;
      }

      // Stern ocean wake spray when within visible range of player
      const shipSpd = Math.hypot(s.vx, s.vz);
      if (shipSpd > 0.8 && Math.hypot(px - s.x, pz - s.z) < 185 && Math.random() < 0.55) {
        const fwdX = Math.sin(s.rotY);
        const fwdZ = Math.cos(s.rotY);
        this.spawnParticle(
          s.x - fwdX * (s.rig.halfLength + 0.5) + (Math.random() - 0.5) * 2.8,
          WATER_LEVEL + 0.08,
          s.z - fwdZ * (s.rig.halfLength + 0.5) + (Math.random() - 0.5) * 2.8,
          -s.vx * 0.15 + (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 0.8,
          -s.vz * 0.15 + (Math.random() - 0.5) * 1.4,
          false,
        );
      }
    }
  }

  private resolveShipCollisions(): void {
    // 1. Boats & land vehicles vs Large NPC Ship OBB hulls
    for (const v of this.vehicles) {
      const pad = v.isBoat ? 1.5 : 1.3;
      for (const s of this.ships) {
        const dx = v.x - s.x;
        const dz = v.z - s.z;
        if (Math.abs(dx) > s.rig.halfLength + 4 || Math.abs(dz) > s.rig.halfLength + 4) continue;

        const cos = Math.cos(s.rotY);
        const sin = Math.sin(s.rotY);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;

        const overlapX = s.rig.halfWidth + pad - Math.abs(lx);
        const overlapZ = s.rig.halfLength + pad - Math.abs(lz);
        if (overlapX > 0 && overlapZ > 0) {
          let pushLx = 0;
          let pushLz = 0;
          if (overlapX < overlapZ) {
            pushLx = (lx >= 0 ? 1 : -1) * overlapX;
          } else {
            pushLz = (lz >= 0 ? 1 : -1) * overlapZ;
          }

          const pushWx = pushLx * cos + pushLz * sin;
          const pushWz = -pushLx * sin + pushLz * cos;

          v.x += pushWx;
          v.z += pushWz;

          const nLen = Math.hypot(pushWx, pushWz) || 1;
          const nx = pushWx / nLen;
          const nz = pushWz / nLen;
          const relDot = (v.vx - s.vx) * nx + (v.vz - s.vz) * nz;
          if (relDot < 0) {
            v.vx -= 1.25 * relDot * nx;
            v.vz -= 1.25 * relDot * nz;
            if (v === this.activeVehicle && -relDot > 5.5) {
              this.audio.playCrash(Math.min(1, -relDot / 28));
            }
          }
          v.rig.root.position.set(v.x, v.y, v.z);
          if (v === this.activeVehicle) {
            this.playerX = v.x;
            this.playerZ = v.z;
          }
        }
      }
    }

    // 2. Swimming / On-foot player vs Large NPC Ship OBB hulls (skip ship player is aboard)
    if (!this.activeVehicle && !this.pilotingShip && this.wastedTimer <= 0) {
      const pad = 0.8;
      for (const s of this.ships) {
        if (s === this.boardedShip) continue;
        const dx = this.playerX - s.x;
        const dz = this.playerZ - s.z;
        if (Math.abs(dx) > s.rig.halfLength + 3 || Math.abs(dz) > s.rig.halfLength + 3) continue;

        const cos = Math.cos(s.rotY);
        const sin = Math.sin(s.rotY);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;

        const overlapX = s.rig.halfWidth + pad - Math.abs(lx);
        const overlapZ = s.rig.halfLength + pad - Math.abs(lz);
        if (overlapX > 0 && overlapZ > 0) {
          let pushLx = 0;
          let pushLz = 0;
          if (overlapX < overlapZ) {
            pushLx = (lx >= 0 ? 1 : -1) * overlapX;
          } else {
            pushLz = (lz >= 0 ? 1 : -1) * overlapZ;
          }
          this.playerX += pushLx * cos + pushLz * sin;
          this.playerZ += -pushLx * sin + pushLz * cos;
          this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        }
      }
    }
  }

  private resolveVehicleVsOnFootPlayer(dt: number): void {
    if (this.activeVehicle || this.boardedShip || this.pilotingShip || this.wastedTimer > 0) return;

    const minDist = 1.68; // player 0.6m + vehicle body 1.08m (lets player stand right next to doors cleanly)
    for (const v of this.vehicles) {
      if (Math.abs(this.playerX - v.x) > 4.5 || Math.abs(this.playerZ - v.z) > 4.5) continue;

      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);

      for (const offset of [1.22, -1.22]) {
        const sx = v.x + fwdX * offset;
        const sz = v.z + fwdZ * offset;
        const dx = this.playerX - sx;
        const dz = this.playerZ - sz;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          this.playerX += nx * overlap;
          this.playerZ += nz * overlap;

          const vehSpeed = Math.hypot(v.vx, v.vz);
          if (vehSpeed > 5.5) {
            this.playerVx = v.vx * 0.7 + nx * 6.0;
            this.playerVz = v.vz * 0.7 + nz * 6.0;
            if (this.hitInvulnTimer <= 0 && !this.isMayor) {
              this.hitInvulnTimer = 0.55;
              this.audio.playCrash(Math.min(1, vehSpeed / 26));
              this.damagePlayer(Math.min(28, 8 + vehSpeed * 0.75));
              if (this.playerGrounded) {
                this.playerVy = 4.2;
                this.playerGrounded = false;
              }
            }
          } else {
            this.playerVx += nx * 3 * dt;
            this.playerVz += nz * 3 * dt;
          }
        }
      }
    }

    const col = this.resolveBuildingCollision(this.playerX, this.playerZ, 0.65);
    this.playerX = col.x;
    this.playerZ = col.z;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
  }

  private fireWeapon(): void {
    if (this.activeVehicle || this.pilotingShip || this.inWater || this.wastedTimer > 0 || this.fireCooldown > 0) return;

    if (this.seatedChair) {
      this.standUpFromChair();
    }
    if (this.isDancing) {
      this.isDancing = false;
      this.syncEquippedWeaponMesh();
    }
    if (this.isBegging) {
      this.isBegging = false;
      if (this.playerRig.begProps) this.playerRig.begProps.visible = false;
      this.syncEquippedWeaponMesh();
    }

    if (this.currentWeapon === 'fists' && this.equippedHeroPower !== 'none') {
      this.useHeroPower();
      return;
    }

    const spec = WEAPONS[this.currentWeapon];
    this.fireCooldown = spec.fireRateSec;
    this.audio.playWeaponFire(this.currentWeapon);

    if (this.currentWeapon === 'fists') {
      this.punchTimer = 0.24;
    } else {
      this.muzzleTimer = 0.06;
      this.playerRig.muzzleFlash.visible = true;
    }

    const originX = this.playerX + Math.sin(this.playerRotY) * 0.55;
    const originY = this.playerY + 1.35;
    const originZ = this.playerZ + Math.cos(this.playerRotY) * 0.55;

    for (let p = 0; p < spec.pellets; p++) {
      const spreadYaw = (Math.random() - 0.5) * spec.spread * 2;
      const aimYaw = this.playerRotY + spreadYaw;
      const dirX = Math.sin(aimYaw);
      const dirZ = Math.cos(aimYaw);

      let hitDist = spec.range;
      let hitVehicle: VehicleEntity | null = null;
      let hitPed: PedestrianEntity | null = null;
      let hitMonster = false;
      let hitChopper: GangChopperEntity | null = null;

      // Check building ray hit distance (stepped along ray)
      for (let d = 1; d <= spec.range; d += 1.2) {
        if (this.isPointBlocked(originX + dirX * d, originZ + dirZ * d, 0.1, originY)) {
          hitDist = d;
          break;
        }
      }

      // Check active Mysterious Monster along ray
      if (this.activeMonster) {
        const mx = this.activeMonster.x - originX;
        const mz = this.activeMonster.z - originZ;
        const proj = mx * dirX + mz * dirZ;
        if (proj > 0 && proj < hitDist) {
          const perp = Math.abs(mx * dirZ - mz * dirX);
          if (perp < 4.2) {
            hitDist = proj;
            hitMonster = true;
          }
        }
      }

      // Check rival gang helicopters along horizontal aim ray
      for (const ch of this.gangChoppers) {
        if (ch.respawnTimer > 0) continue;
        const cx = ch.x - originX;
        const cz = ch.z - originZ;
        const proj = cx * dirX + cz * dirZ;
        if (proj > 0 && proj < hitDist) {
          const perp = Math.abs(cx * dirZ - cz * dirX);
          if (perp < 3.6) {
            hitDist = proj;
            hitChopper = ch;
            hitMonster = false;
          }
        }
      }

      // Check vehicles along ray
      for (const v of this.vehicles) {
        const vx = v.x - originX;
        const vz = v.z - originZ;
        const proj = vx * dirX + vz * dirZ;
        if (proj < 0 || proj > hitDist) continue;
        const perp = Math.abs(vx * dirZ - vz * dirX);
        if (perp < 1.55) {
          hitDist = proj;
          hitVehicle = v;
          hitMonster = false;
          hitChopper = null;
        }
      }

      // Check street NPCs along ray (skip already-dead NPCs & Player's loyal gang allies)
      for (const ped of this.pedestrians) {
        if (ped.behavior === 'dead' || ped.gangId === 'player') continue;
        const px = ped.x - originX;
        const pz = ped.z - originZ;
        const proj = px * dirX + pz * dirZ;
        if (proj < 0 || proj > hitDist) continue;
        const perp = Math.abs(px * dirZ - pz * dirX);
        if (perp < 0.72) {
          hitDist = proj;
          hitPed = ped;
          hitVehicle = null;
          hitMonster = false;
          hitChopper = null;
        }
      }

      const endX = originX + dirX * hitDist;
      const endY = hitChopper
        ? hitChopper.y
        : hitMonster && this.activeMonster
        ? this.activeMonster.y + 3.5
        : originY + (Math.random() - 0.5) * spec.spread * 2;
      const endZ = originZ + dirZ * hitDist;

      if (this.currentWeapon !== 'fists') {
        const pts = [new THREE.Vector3(originX, originY, originZ), new THREE.Vector3(endX, endY, endZ)];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(geo, this.tracerMat);
        this.scene.add(line);
        this.tracers.push({ line, life: 0, maxLife: 0.11 });
      }

      if (hitPed) {
        this.playerAttackedTarget = { kind: 'ped', ped: hitPed, timer: 12.0 };
        this.spawnParticle(endX, endY, endZ, dirX * 2, 1.6, dirZ * 2, true);
        hitPed.hp -= spec.damage;
        hitPed.staggerTimer = 0.4;
        hitPed.x += dirX * 0.45;
        hitPed.z += dirZ * 0.45;
        if (hitPed.rig.phoneMesh) hitPed.rig.phoneMesh.visible = false;
        this.detachPedPartner(hitPed, 'flee');
        this.releasePedChair(hitPed);

        const isRivalGang = Boolean(hitPed.gangId && hitPed.gangId !== 'player');
        if (isRivalGang && hitPed.squadId && (!this.activeGangWar || this.activeGangWar.squadId !== hitPed.squadId)) {
          this.startNearbyGangFight(hitPed.squadId);
        }

        if (hitPed.hp <= 0) {
          hitPed.hp = 0;
          hitPed.behavior = 'dead';
          hitPed.deadTimer = 18.0;
          hitPed.rotY = Math.atan2(this.playerX - hitPed.x, this.playerZ - hitPed.z);
          const reward = isRivalGang ? (hitPed.isBoss ? 1000 : 250) : 75;
          this.cash += reward;
          this.audio.playCashPickup();
          this.persistSaveData();
          if (isRivalGang) {
            if (hitPed.isBoss) {
              this.showToast('Gang Boss Eliminated! +$1,000', undefined, 'reward', 3.4);
            }
            this.handleRivalGangsterDefeated(hitPed);
          } else {
            this.showToast('NPC Eliminated +$75', 'Stop nearby witnesses before they call police!', 'warning', 2.8);
            this.reportCrime(hitPed.x, hitPed.z, 1);
          }
        } else if (isRivalGang) {
          hitPed.behavior = 'gang_fight';
          hitPed.behaviorTimer = 30;
          hitPed.rotY = Math.atan2(this.playerX - hitPed.x, this.playerZ - hitPed.z);
        } else {
          hitPed.behavior = 'flee';
          hitPed.fleeTimer = 5.5;
          hitPed.rotY = Math.atan2(hitPed.x - this.playerX, hitPed.z - this.playerZ);
          this.reportCrime(hitPed.x, hitPed.z, 1);
        }
      } else if (hitMonster) {
        this.damageMonster(spec.damage, true);
      } else if (hitChopper) {
        this.damageGangHeli(hitChopper, spec.damage, true);
      } else if (hitVehicle) {
        for (let s = 0; s < 3; s++) {
          this.spawnParticle(
            endX,
            endY,
            endZ,
            (Math.random() - 0.5) * 6,
            1.5 + Math.random() * 3,
            (Math.random() - 0.5) * 6,
            true,
          );
        }
        this.damageVehicle(hitVehicle, spec.damage, dirX, dirZ, true);
      } else if (hitDist < spec.range) {
        this.spawnParticle(endX, endY, endZ, -dirX * 2, 1.5, -dirZ * 2, true);
      }
    }

    // Scare nearby living civilian pedestrians on gunshot & alert witness if unheard crime
    if (this.currentWeapon !== 'fists') {
      for (const ped of this.pedestrians) {
        if (ped.behavior === 'dead') continue;
        if (ped.gangId || ped.lifeStage === 'child') continue;
        if (ped.behavior === 'calling_police' || ped.behavior === 'study_school' || ped.behavior === 'walk_school') continue;
        if (Math.hypot(ped.x - this.playerX, ped.z - this.playerZ) < 28) {
          if (ped.behavior === 'beg' || ped.behavior === 'music_sit') {
            ped.staggerTimer = 1.2;
            continue;
          }
          if (ped.partner) {
            ped.partner.partner = null;
            ped.partner = null;
          }
          this.releasePedChair(ped);
          if (ped.rig.phoneMesh) ped.rig.phoneMesh.visible = false;
          ped.behavior = 'flee';
          ped.fleeTimer = 3.5;
          ped.rotY = Math.atan2(ped.x - this.playerX, ped.z - this.playerZ);
        }
      }
    }
  }

  private releasePedChair(p: PedestrianEntity): void {
    if (p.sitChair) {
      if (this.chairOccupants.get(p.sitChair.id) === p.id) {
        this.chairOccupants.delete(p.sitChair.id);
      }
      p.sitChair = null;
    }
    if (p.targetChair) {
      if (this.chairOccupants.get(p.targetChair.id) === p.id) {
        this.chairOccupants.delete(p.targetChair.id);
      }
      p.targetChair = null;
    }
  }

  private updateTracers(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life += dt;
      if (t.life >= t.maxLife) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private damagePlayer(amount: number): void {
    if (this.wastedTimer > 0 || this.isMayor) return;
    const mult =
      this.equippedHeroPower === 'strange'
        ? 0.6
        : this.equippedHeroPower === 'hulk'
        ? 0.65
        : 1.0;
    this.health = Math.max(0, this.health - amount * mult);
    if (this.health <= 0) {
      this.wastedTimer = 2.5;
      this.showToast('Wasted', 'Waking up back at Palm Villa...', 'warning', 2.4);
    }
  }

  private detachPedPartner(p: PedestrianEntity, partnerBehavior: PedBehavior): void {
    if (!p.partner) return;
    const other = p.partner;
    p.partner = null;
    other.partner = null;
    other.behavior = partnerBehavior;
    other.behaviorTimer = 7 + Math.random() * 7;
    if (partnerBehavior === 'flee') {
      other.fleeTimer = 4.0;
    }
  }

  private updatePedestrians(dt: number, elapsed: number): void {
    const px = this.pilotingShip
      ? this.pilotingShip.x
      : this.activeVehicle
      ? this.activeVehicle.x
      : this.playerX;
    const py = this.pilotingShip
      ? this.pilotingShip.y + this.pilotingShip.rig.deckY
      : this.activeVehicle
      ? this.activeVehicle.y
      : this.playerY;
    const pz = this.pilotingShip
      ? this.pilotingShip.z
      : this.activeVehicle
      ? this.activeVehicle.z
      : this.playerZ;
    const playerSpeed = this.activeVehicle
      ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz)
      : 0;

    // Advance roaming patrol targets for rival gang squads
    for (const [squadId, patrol] of this.squadPatrolTargets.entries()) {
      patrol.timer -= dt;
      if (patrol.timer <= 0) {
        patrol.timer = 7 + Math.random() * 6;
        // Wanders across adjacent avenues so rival squads sometimes cross paths and clash
        const angle = Math.random() * Math.PI * 2;
        const radius = 16 + Math.random() * 34;
        const rawX = THREE.MathUtils.clamp(patrol.anchorX + Math.cos(angle) * radius, -185, 160);
        const rawZ = THREE.MathUtils.clamp(patrol.anchorZ + Math.sin(angle) * radius, -185, 160);
        const col = this.resolveBuildingCollision(rawX, rawZ, 1.2);
        patrol.x = col.x;
        patrol.z = col.z;
      }
      // Check if two rival squads are crossing paths -> trigger NPC vs NPC gang war + police bust
      const members = this.pedestrians.filter(
        (m) => m.squadId === squadId && m.behavior !== 'dead' && m.behavior !== 'gang_flee',
      );
      if (members.length > 0 && members.some((m) => m.behavior === 'gang_patrol' || m.behavior === 'gang_rob')) {
        const lead = members[0];
        for (const other of this.pedestrians) {
          if (
            !other.gangId ||
            other.gangId === 'player' ||
            other.gangId === patrol.gangId ||
            other.behavior === 'dead' ||
            other.behavior === 'gang_flee'
          ) {
            continue;
          }
          if (Math.hypot(other.x - lead.x, other.z - lead.z) < 16) {
            for (const m of members) {
              m.robTarget = null;
              m.behavior = 'gang_fight';
              m.behaviorTimer = 14;
              m.gangTarget = other;
            }
            const otherSquad = this.pedestrians.filter(
              (o) => o.squadId === other.squadId && o.behavior !== 'dead' && o.behavior !== 'gang_flee',
            );
            for (const o of otherSquad) {
              o.robTarget = null;
              o.behavior = 'gang_fight';
              o.behaviorTimer = 14;
              o.gangTarget = lead;
            }
            if (!this.gangBustTarget) {
              this.gangBustTarget = {
                x: (lead.x + other.x) * 0.5,
                z: (lead.z + other.z) * 0.5,
                timer: 15,
              };
              if (Math.hypot(lead.x - px, lead.z - pz) < 95) {
                this.showToast(
                  'Street Gang Shootout!',
                  `${GANG_CONFIG[patrol.gangId].name} vs ${GANG_CONFIG[other.gangId].name} · Police inbound!`,
                  'warning',
                  3.2,
                );
              }
            }
            break;
          }
        }
      }
    }

    let allyIndexSeq = 0;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      const distToPlayer = Math.hypot(p.x - px, p.z - pz);

      if ((p.recruitDeclinedTimer ?? 0) > 0) {
        p.recruitDeclinedTimer = Math.max(0, (p.recruitDeclinedTimer ?? 0) - dt);
      }

      if (p.behavior === 'dead') {
        if (p.rig.phoneMesh) p.rig.phoneMesh.visible = false;
        p.deadTimer -= dt;
        p.rig.root.rotation.x = THREE.MathUtils.damp(p.rig.root.rotation.x, -Math.PI * 0.48, 9, dt);
        p.rig.torso.rotation.x = 0;
        p.rig.torso.rotation.y = 0;
        p.rig.leftArm.rotation.x = -0.35;
        p.rig.rightArm.rotation.x = 0.4;
        p.rig.leftLeg.rotation.x = 0.1;
        p.rig.rightLeg.rotation.x = -0.1;
        p.rig.root.position.set(p.x, p.y + 0.16, p.z);
        p.rig.root.rotation.y = p.rotY;

        if (p.deadTimer <= 0) {
          // If squad is waiting for full-wipe respawn, keep dead body until squad timer handles it
          if (p.squadId && this.squadRespawnTimers.has(p.squadId)) {
            p.deadTimer = 2.0;
            continue;
          }
          p.rig.root.rotation.x = 0;
          if (p.gangId === 'player') {
            // Revived loyal gang ally rejoins near player
            p.hp = 145;
            p.behavior = 'gang_ally';
            const rx = px - Math.sin(this.playerRotY) * 4 + (Math.random() - 0.5) * 2;
            const rz = pz - Math.cos(this.playerRotY) * 4 + (Math.random() - 0.5) * 2;
            const col = this.resolveBuildingCollision(rx, rz, 0.8);
            p.x = col.x;
            p.z = col.z;
          } else if (p.gangId) {
            p.hp = 125;
            p.behavior = 'gang_patrol';
            p.behaviorTimer = 10;
            const ax = p.gangAnchorX ?? 0;
            const az = p.gangAnchorZ ?? 0;
            const col = this.resolveBuildingCollision(ax + (Math.random() - 0.5) * 4, az + (Math.random() - 0.5) * 4, 0.8);
            p.x = col.x;
            p.z = col.z;
          } else {
            p.hp = 100;
            if (p.begProps) {
              p.behavior = 'beg';
            } else if (p.boombox) {
              p.behavior = 'music_sit';
            } else if (p.lifeStage === 'child') {
              p.behavior = 'walk_school';
              p.studyTimer = 0;
              p.x = SCHOOL_POS.entranceX + (Math.random() - 0.5) * 24;
              p.z = SCHOOL_POS.entranceZ - 35;
            } else {
              p.behavior = 'walk';
              p.behaviorTimer = 10 + Math.random() * 10;
              // Respawn cleanly on a sidewalk away from the player
              const rx = ROAD_XS[i % ROAD_XS.length] + (i % 2 === 0 ? 11.4 : -11.4);
              const rz = -175 + ((i * 37) % 330);
              const col = this.resolveBuildingCollision(rx, rz, 0.8);
              p.x = col.x;
              p.z = col.z;
            }
          }
          p.y = Math.max(0, this.world.groundHeightAt(p.x, p.z, this.world.ramps));
          p.rig.root.position.set(p.x, p.y, p.z);
        }
        continue;
      }

      p.rig.root.rotation.x = THREE.MathUtils.damp(p.rig.root.rotation.x, 0, 12, dt);

      // Scare civilian NPCs if a speeding vehicle rushes right by them (keep gangsters, kids, & witnesses steady)
      if (
        !p.gangId &&
        p.lifeStage !== 'child' &&
        distToPlayer < 8.5 &&
        playerSpeed > 12 &&
        p.behavior !== 'beg' &&
        p.behavior !== 'music_sit' &&
        p.behavior !== 'calling_police' &&
        p.behavior !== 'study_school' &&
        p.behavior !== 'walk_school'
      ) {
        this.detachPedPartner(p, 'flee');
        this.releasePedChair(p);
        if (p.rig.phoneMesh) p.rig.phoneMesh.visible = false;
        p.behavior = 'flee';
        p.fleeTimer = 2.8;
        p.rotY = Math.atan2(p.x - px, p.z - pz);
      }

      if (p.giveCooldown > 0) p.giveCooldown -= dt;
      if (p.staggerTimer > 0) p.staggerTimer -= dt;
      if (p.punchAnim > 0) p.punchAnim -= dt;
      if (p.attackCooldown > 0) p.attackCooldown -= dt;

      // Nearby walking adult NPCs mirror Player's dancing or begging actions!
      if (
        !p.gangId &&
        p.lifeStage !== 'child' &&
        p.behavior === 'walk' &&
        !p.targetChair &&
        distToPlayer < 16
      ) {
        if (this.isDancing) {
          p.behavior = 'mirror_dance';
          p.behaviorTimer = 6.0;
        } else if (this.isBegging && Math.random() < 0.02) {
          p.behavior = 'mirror_beg';
          p.behaviorTimer = 6.0;
        }
      }

      // Attract up to 2 nearby idle NPCs to walk over and donate when player is begging
      if (
        this.isBegging &&
        p.behavior === 'walk' &&
        !p.targetChair &&
        p.giveCooldown <= 0 &&
        distToPlayer < 17
      ) {
        const currentGivers = this.pedestrians.filter((other) => other.behavior === 'beg_give').length;
        if (currentGivers < 2) {
          p.behavior = 'beg_give';
        }
      }

      // Attract nearby walking NPCs to hail & board when driving a taxi or car with Taxi Mode ON
      if (
        this.activeVehicle &&
        !this.activeVehicle.isBoat &&
        (this.activeVehicle.kind === 'taxi' || this.taxiMode) &&
        !this.activeJob &&
        p.behavior === 'walk' &&
        !p.targetChair &&
        distToPlayer > 4.5 &&
        distToPlayer < 22
      ) {
        const hailers = this.pedestrians.filter((other) => other.behavior === 'taxi_hail').length;
        if (hailers < 2) {
          p.behavior = 'taxi_hail';
          p.behaviorTimer = 10;
        }
      }

      if (p.behavior === 'flee') {
        p.fleeTimer -= dt;
        const spd = p.speed * 2.35;
        p.x += Math.sin(p.rotY) * spd * dt;
        p.z += Math.cos(p.rotY) * spd * dt;
        p.walkPhase += dt * spd * 4.0;

        if (p.fleeTimer <= 0) {
          p.behavior = 'walk';
          p.behaviorTimer = 8 + Math.random() * 10;
          p.hp = 100;
        }
      } else if (p.behavior === 'talk') {
        const partner = p.partner;
        if (!partner || partner.behavior !== 'talk') {
          p.behavior = 'walk';
          p.partner = null;
          p.behaviorTimer = 8 + Math.random() * 8;
        } else {
          const dx = partner.x - p.x;
          const dz = partner.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);
          // Maintain ~1.25m conversational spacing
          if (d > 1.45) {
            p.x += (dx / d) * 1.1 * dt;
            p.z += (dz / d) * 1.1 * dt;
          } else if (d < 1.05) {
            p.x -= (dx / d) * 0.9 * dt;
            p.z -= (dz / d) * 0.9 * dt;
          }

          // Expressive hand gestures & conversation turn-taking
          const phase = elapsed * 3.8 + (p.id < partner.id ? 0 : Math.PI);
          const isSpeaking = Math.sin(elapsed * 1.35 + (p.id < partner.id ? 0 : Math.PI)) > -0.1;
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
          p.rig.leftArm.rotation.x = isSpeaking ? -0.48 + Math.sin(phase) * 0.35 : -0.14;
          p.rig.rightArm.rotation.x = isSpeaking ? -0.58 + Math.cos(phase * 1.2) * 0.38 : -0.18;
          p.rig.torso.rotation.y = isSpeaking ? Math.sin(phase * 0.6) * 0.14 : 0;
          p.rig.torso.position.y = 0.86 + (isSpeaking ? Math.abs(Math.sin(phase)) * 0.025 : 0);

          p.behaviorTimer -= dt;
          if (p.behaviorTimer <= 0 && p.id < partner.id) {
            // Either continue talking, split up to walk, or argue into a street fight!
            if (Math.random() < 0.25) {
              p.behavior = 'fight';
              partner.behavior = 'fight';
              p.behaviorTimer = 15 + Math.random() * 8;
              partner.behaviorTimer = p.behaviorTimer;
            } else {
              p.behavior = 'walk';
              partner.behavior = 'walk';
              p.rotY += Math.PI * 0.5;
              partner.rotY -= Math.PI * 0.5;
              p.partner = null;
              partner.partner = null;
              p.behaviorTimer = 9 + Math.random() * 9;
              partner.behaviorTimer = 9 + Math.random() * 9;
            }
          }
        }
      } else if (p.behavior === 'fight') {
        const partner = p.partner;
        if (!partner || partner.behavior !== 'fight') {
          p.behavior = 'walk';
          p.partner = null;
          p.behaviorTimer = 8 + Math.random() * 8;
        } else {
          const dx = partner.x - p.x;
          const dz = partner.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);

          // Circle / step in toward fighting distance (~1.15m)
          const strafeX = -dz / d;
          const strafeZ = dx / d;
          const strafeDir = p.id < partner.id ? 1 : -1;
          if (p.staggerTimer <= 0) {
            if (d > 1.28) {
              p.x += (dx / d) * 2.2 * dt;
              p.z += (dz / d) * 2.2 * dt;
            } else if (d < 0.95) {
              p.x -= (dx / d) * 1.4 * dt;
              p.z -= (dz / d) * 1.4 * dt;
            }
            p.x += strafeX * strafeDir * 0.75 * dt;
            p.z += strafeZ * strafeDir * 0.75 * dt;
          }

          p.attackCooldown -= dt;
          if (p.attackCooldown <= 0 && d < 1.55 && p.staggerTimer <= 0) {
            p.attackCooldown = 0.75 + Math.random() * 0.65;
            p.punchAnim = 0.28;
            partner.staggerTimer = 0.25;
            partner.hp -= 14 + Math.random() * 10;
            partner.x += (dx / d) * 0.3;
            partner.z += (dz / d) * 0.3;
            if (distToPlayer < 45) {
              this.spawnParticle(
                (p.x + partner.x) * 0.5,
                p.y + 1.25,
                (p.z + partner.z) * 0.5,
                (Math.random() - 0.5) * 1.6,
                1.2,
                (Math.random() - 0.5) * 1.6,
                false,
              );
            }
            if (partner.hp <= 0) {
              // Beaten fighter retreats, winner walks away
              partner.hp = 100;
              partner.behavior = 'flee';
              partner.fleeTimer = 5.0;
              partner.rotY = Math.atan2(partner.x - p.x, partner.z - p.z);
              partner.partner = null;
              p.partner = null;
              p.behavior = 'walk';
              p.behaviorTimer = 10;
            }
          }

          // Combat stance & punch animations
          const bob = Math.sin(elapsed * 8.5 + p.walkPhase) * 0.16;
          p.rig.leftLeg.rotation.x = 0.25 + bob;
          p.rig.rightLeg.rotation.x = -0.25 - bob;
          if (p.punchAnim > 0) {
            const alt = Math.floor(elapsed * 3) % 2 === 0;
            p.rig.rightArm.rotation.x = alt ? -Math.PI * 0.72 : -0.65;
            p.rig.leftArm.rotation.x = alt ? -0.65 : -Math.PI * 0.72;
            p.rig.torso.rotation.y = alt ? 0.35 : -0.35;
          } else if (p.staggerTimer > 0) {
            p.rig.torso.rotation.x = -0.22;
            p.rig.leftArm.rotation.x = -0.3;
            p.rig.rightArm.rotation.x = -0.3;
          } else {
            p.rig.torso.rotation.x = 0.12;
            p.rig.torso.rotation.y = 0;
            p.rig.leftArm.rotation.x = -0.82 + bob * 0.5;
            p.rig.rightArm.rotation.x = -0.88 - bob * 0.5;
          }
          p.rig.torso.position.y = 0.84 + Math.abs(bob) * 0.08;

          p.behaviorTimer -= dt;
          if (p.behaviorTimer <= 0 && p.partner && p.id < p.partner.id) {
            this.detachPedPartner(p, 'walk');
            p.behavior = 'walk';
            p.behaviorTimer = 9 + Math.random() * 9;
          }
        }
      } else if (p.behavior === 'beg') {
        if (p.gratefulTimer > 0) {
          p.gratefulTimer -= dt;
          p.rotY = Math.atan2(px - p.x, pz - p.z);
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
          p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0, 10, dt);
          p.rig.torso.rotation.y = THREE.MathUtils.damp(p.rig.torso.rotation.y, 0, 10, dt);
          p.rig.torso.position.y = 0.86;
          p.rig.leftArm.rotation.x = -2.25 + Math.sin(elapsed * 9.5) * 0.42;
          p.rig.rightArm.rotation.x = -2.25 + Math.cos(elapsed * 9.5) * 0.42;
        } else {
          if (distToPlayer < 7.0) {
            p.rotY = Math.atan2(px - p.x, pz - p.z);
          }
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, -1.25, 10, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, -1.25, 10, dt);
          p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0.24, 10, dt);
          p.rig.torso.rotation.y = 0;
          p.rig.torso.position.y = 0.84;
          const plea = Math.sin(elapsed * 2.5 + p.walkPhase) * 0.14;
          p.rig.leftArm.rotation.x = -0.92 + plea;
          p.rig.rightArm.rotation.x = -1.02 - plea;
        }
      } else if (p.behavior === 'music_sit') {
        // Seated street musician grooving & pulsing boombox speakers to their song
        p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, -1.25, 10, dt);
        p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, -1.25, 10, dt);
        const beat = Math.sin(elapsed * 7.2 + p.walkPhase);
        p.rig.torso.rotation.x = 0.14 + beat * 0.09;
        p.rig.torso.rotation.y = Math.sin(elapsed * 3.6 + p.walkPhase) * 0.12;
        p.rig.torso.position.y = 0.84 + Math.abs(beat) * 0.025;
        p.rig.leftArm.rotation.x = -0.68 + Math.sin(elapsed * 7.2 + p.walkPhase) * 0.25;
        p.rig.rightArm.rotation.x = -0.72 + Math.cos(elapsed * 7.2 + p.walkPhase) * 0.25;
        if (p.boombox) {
          const pulse = 1 + Math.abs(Math.sin(elapsed * 12.5 + p.walkPhase)) * 0.35;
          p.boombox.leftSpeaker.scale.set(1, 1, pulse);
          p.boombox.rightSpeaker.scale.set(1, 1, pulse);
          p.boombox.ledMat.emissiveIntensity = 1.4 + Math.sin(elapsed * 10 + p.walkPhase) * 0.85;
        }
      } else if (p.behavior === 'sit') {
        const chair = p.sitChair;
        if (!chair || this.chairOccupants.get(chair.id) !== p.id) {
          p.sitChair = null;
          p.behavior = 'walk';
          p.behaviorTimer = 8 + Math.random() * 8;
        } else {
          p.x = chair.x + Math.sin(chair.rotY) * 0.06;
          p.z = chair.z + Math.cos(chair.rotY) * 0.06;
          p.rotY = chair.rotY;
          p.rig.torso.position.y = 0.86;
          p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, -0.05 + Math.sin(elapsed * 1.4 + p.walkPhase) * 0.03, 8, dt);
          p.rig.torso.rotation.y = THREE.MathUtils.damp(p.rig.torso.rotation.y, Math.sin(elapsed * 0.7 + p.walkPhase) * 0.12, 8, dt);
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, -Math.PI * 0.45, 10, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, -Math.PI * 0.45, 10, dt);
          p.rig.leftArm.rotation.x = THREE.MathUtils.damp(p.rig.leftArm.rotation.x, -0.5, 10, dt);
          p.rig.rightArm.rotation.x = THREE.MathUtils.damp(p.rig.rightArm.rotation.x, -0.5, 10, dt);

          p.behaviorTimer -= dt;
          if (p.behaviorTimer <= 0) {
            this.releasePedChair(p);
            p.x = chair.x + Math.sin(chair.rotY) * 0.85;
            p.z = chair.z + Math.cos(chair.rotY) * 0.85;
            p.behavior = 'walk';
            p.behaviorTimer = 10 + Math.random() * 10;
          }
        }
      } else if (p.behavior === 'job_offer') {
        if (p.rig.jobBriefcase) p.rig.jobBriefcase.visible = true;
        if (p.gratefulTimer > 0) {
          p.gratefulTimer -= dt;
          p.rotY = Math.atan2(px - p.x, pz - p.z);
          p.rig.leftArm.rotation.x = -2.1 + Math.sin(elapsed * 9) * 0.35;
          p.rig.rightArm.rotation.x = -0.35;
          p.rig.leftLeg.rotation.x = 0;
          p.rig.rightLeg.rotation.x = 0;
        } else if (
          !this.activeJob &&
          !this.activeVehicle &&
          !this.pilotingShip &&
          !this.inWater &&
          !this.declinedJobNpcs.has(p.id) &&
          distToPlayer < 16.5
        ) {
          const dx = px - p.x;
          const dz = pz - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);
          if (d > 2.45) {
            p.x += (dx / d) * p.speed * dt;
            p.z += (dz / d) * p.speed * dt;
            p.walkPhase += dt * p.speed * 3.8;
            const swing = Math.sin(p.walkPhase) * 0.5;
            p.rig.leftLeg.rotation.x = swing;
            p.rig.rightLeg.rotation.x = -swing;
            p.rig.leftArm.rotation.x = -swing * 0.65;
            p.rig.rightArm.rotation.x = -0.35;
          } else {
            p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
            p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
            p.rig.leftArm.rotation.x = -1.9 + Math.sin(elapsed * 7.5) * 0.38;
            p.rig.rightArm.rotation.x = -0.35;
          }
        } else {
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
          p.rig.leftArm.rotation.x = THREE.MathUtils.damp(p.rig.leftArm.rotation.x, 0, 10, dt);
          p.rig.rightArm.rotation.x = -0.3;
        }
      } else if (p.behavior === 'beg_give') {
        if (!this.isBegging) {
          p.behavior = 'walk';
          p.behaviorTimer = 8;
        } else {
          const dx = px - p.x;
          const dz = pz - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);
          if (d > 2.0) {
            p.x += (dx / d) * p.speed * 1.15 * dt;
            p.z += (dz / d) * p.speed * 1.15 * dt;
            p.walkPhase += dt * p.speed * 4.0;
            const swing = Math.sin(p.walkPhase) * 0.52;
            p.rig.leftLeg.rotation.x = swing;
            p.rig.rightLeg.rotation.x = -swing;
            p.rig.leftArm.rotation.x = -swing * 0.65;
            p.rig.rightArm.rotation.x = swing * 0.65;
          } else {
            const tip = 10 + Math.floor(Math.random() * 26);
            this.cash += tip;
            p.giveCooldown = 24.0;
            p.gratefulTimer = 2.0;
            p.behavior = 'walk';
            p.rotY += Math.PI * 0.7;
            p.behaviorTimer = 8 + Math.random() * 6;
            this.audio.playCashPickup();
            this.spawnParticle(this.playerX, this.playerY + 1.1, this.playerZ, 0, 2.2, 0, true);
            this.persistSaveData();
            this.showToast(`Citizen Donated +$${tip}!`, 'Kindness paid off while begging', 'reward', 2.8);
          }
        }
      } else if (p.behavior === 'taxi_hail') {
        const taxiActive =
          this.activeVehicle &&
          !this.activeVehicle.isBoat &&
          (this.activeVehicle.kind === 'taxi' || this.taxiMode) &&
          !this.activeJob;
        if (!taxiActive || distToPlayer > 28) {
          p.behavior = 'walk';
          p.behaviorTimer = 8;
        } else {
          const dx = px - p.x;
          const dz = pz - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);
          if (d > 3.2) {
            p.x += (dx / d) * p.speed * 1.35 * dt;
            p.z += (dz / d) * p.speed * 1.35 * dt;
            p.walkPhase += dt * p.speed * 4.5;
            const swing = Math.sin(p.walkPhase) * 0.55;
            p.rig.leftLeg.rotation.x = swing;
            p.rig.rightLeg.rotation.x = -swing;
            p.rig.leftArm.rotation.x = -swing * 0.5;
            p.rig.rightArm.rotation.x = -2.2 + Math.sin(elapsed * 9) * 0.35;
          } else {
            p.rig.leftLeg.rotation.x = 0;
            p.rig.rightLeg.rotation.x = 0;
            p.rig.rightArm.rotation.x = -2.3 + Math.sin(elapsed * 10) * 0.35;
          }
        }
      } else if (p.behavior === 'showroom_buy') {
        if (!this.showroomOpen || this.showroomSlots.length === 0) {
          p.behavior = 'walk';
          p.behaviorTimer = 8;
        } else {
          const tx = PLAYER_SHOWROOM_POS.entranceX - 2.2;
          const tz = PLAYER_SHOWROOM_POS.entranceZ;
          const dx = tx - p.x;
          const dz = tz - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);
          if (d > 1.8) {
            p.x += (dx / d) * p.speed * 1.2 * dt;
            p.z += (dz / d) * p.speed * 1.2 * dt;
            p.walkPhase += dt * p.speed * 4.0;
            const swing = Math.sin(p.walkPhase) * 0.5;
            p.rig.leftLeg.rotation.x = swing;
            p.rig.rightLeg.rotation.x = -swing;
            p.rig.leftArm.rotation.x = -swing * 0.65;
            p.rig.rightArm.rotation.x = swing * 0.65;
          } else {
            p.rig.leftLeg.rotation.x = 0;
            p.rig.rightLeg.rotation.x = 0;
            p.rig.leftArm.rotation.x = -0.6 + Math.sin(elapsed * 4) * 0.25;
            p.rig.rightArm.rotation.x = -0.6 + Math.cos(elapsed * 4) * 0.25;
          }
        }
      } else if (p.behavior === 'rob_victim') {
        p.fleeTimer -= dt;
        p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
        p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
        // Hands raised in surrender while being mugged
        p.rig.leftArm.rotation.x = -2.65 + Math.sin(elapsed * 6) * 0.1;
        p.rig.rightArm.rotation.x = -2.65 + Math.cos(elapsed * 6) * 0.1;
        if (p.fleeTimer <= 0) {
          p.behavior = 'flee';
          p.fleeTimer = 5.5;
          p.rotY += Math.PI;
        }
      } else if (p.behavior === 'gang_flee') {
        p.fleeTimer -= dt;
        const spd = p.speed * 2.4;
        p.x += Math.sin(p.rotY) * spd * dt;
        p.z += Math.cos(p.rotY) * spd * dt;
        p.walkPhase += dt * spd * 4.2;
        const swing = Math.sin(p.walkPhase) * 0.72;
        p.rig.leftLeg.rotation.x = swing;
        p.rig.rightLeg.rotation.x = -swing;
        p.rig.leftArm.rotation.x = -swing * 0.55;
        p.rig.rightArm.rotation.x = swing * 0.55;
        if (p.fleeTimer <= 0) {
          p.behavior = 'gang_patrol';
          p.behaviorTimer = 10 + Math.random() * 6;
          p.hp = 125;
        }
      } else if (p.behavior === 'gang_patrol') {
        const patrol = p.squadId ? this.squadPatrolTargets.get(p.squadId) : undefined;
        const members = this.pedestrians.filter((m) => m.squadId === p.squadId && m.behavior !== 'dead');
        const slotIdx = Math.max(0, members.indexOf(p));
        const formAngle = slotIdx * ((Math.PI * 2) / 3);
        const targetX = (patrol ? patrol.x : p.gangAnchorX ?? p.x) + Math.cos(formAngle) * 1.35;
        const targetZ = (patrol ? patrol.z : p.gangAnchorZ ?? p.z) + Math.sin(formAngle) * 1.35;
        const dx = targetX - p.x;
        const dz = targetZ - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.75) {
          p.rotY = Math.atan2(dx, dz);
          p.x += (dx / dist) * p.speed * dt;
          p.z += (dz / dist) * p.speed * dt;
          p.walkPhase += dt * p.speed * 3.8;
          const swing = Math.sin(p.walkPhase) * 0.52;
          p.rig.leftLeg.rotation.x = swing;
          p.rig.rightLeg.rotation.x = -swing;
          p.rig.leftArm.rotation.x = -swing * 0.65;
          p.rig.rightArm.rotation.x = -0.35;
        } else {
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
          p.rig.leftArm.rotation.x = -0.15;
          p.rig.rightArm.rotation.x = -0.35;
        }

        // Squad leader looks for an isolated civilian NPC nearby to mug / rob on the street
        p.behaviorTimer -= dt;
        if (slotIdx === 0 && p.behaviorTimer <= 0) {
          p.behaviorTimer = 9 + Math.random() * 8;
          let victim: PedestrianEntity | null = null;
          let bestVd = 12;
          for (const other of this.pedestrians) {
            if (other.gangId || (other.behavior !== 'walk' && other.behavior !== 'talk')) continue;
            const d = Math.hypot(other.x - p.x, other.z - p.z);
            if (d < bestVd) {
              bestVd = d;
              victim = other;
            }
          }
          if (victim) {
            this.detachPedPartner(victim, 'walk');
            this.releasePedChair(victim);
            victim.behavior = 'rob_victim';
            victim.fleeTimer = 4.6;
            for (const m of members) {
              if (m.behavior === 'gang_patrol') {
                m.behavior = 'gang_rob';
                m.robTarget = victim;
                m.behaviorTimer = 4.2;
              }
            }
          }
        }
      } else if (p.behavior === 'gang_rob') {
        const victim = p.robTarget;
        if (!victim || victim.behavior !== 'rob_victim') {
          p.robTarget = null;
          p.behavior = 'gang_patrol';
          p.behaviorTimer = 8;
        } else {
          const dx = victim.x - p.x;
          const dz = victim.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);
          if (d > 1.75) {
            p.x += (dx / d) * p.speed * 1.2 * dt;
            p.z += (dz / d) * p.speed * 1.2 * dt;
            p.walkPhase += dt * p.speed * 4.2;
            const swing = Math.sin(p.walkPhase) * 0.52;
            p.rig.leftLeg.rotation.x = swing;
            p.rig.rightLeg.rotation.x = -swing;
          } else {
            p.rig.leftLeg.rotation.x = 0;
            p.rig.rightLeg.rotation.x = 0;
          }
          // Hold gun aimed at victim during street robbery
          p.rig.rightArm.rotation.x = -1.45;
          p.rig.leftArm.rotation.x = -0.65;
          p.behaviorTimer -= dt;
          if (p.behaviorTimer <= 0) {
            if (distToPlayer < 45) {
              this.spawnParticle(victim.x, victim.y + 1.4, victim.z, 0, 2.0, 0, true);
            }
            p.robTarget = null;
            p.behavior = 'gang_patrol';
            p.behaviorTimer = 10 + Math.random() * 7;
          }
        }
      } else if (p.behavior === 'gang_fight') {
        // Rival gangster shoots / fights against enemy gangsters or player/player-allies
        const isFightingPlayerSide = Boolean(
          this.activeGangWar && p.squadId === this.activeGangWar.squadId,
        );
        let targetPed: PedestrianEntity | null = p.gangTarget ?? null;
        if (!targetPed || targetPed.behavior === 'dead' || targetPed.behavior === 'gang_flee') {
          targetPed = null;
          let bestD = 32;
          for (const other of this.pedestrians) {
            if (other.behavior === 'dead' || other.behavior === 'gang_flee') continue;
            if (!other.gangId || other.gangId === p.gangId) continue;
            if (!isFightingPlayerSide && other.gangId === 'player') continue;
            const d = Math.hypot(other.x - p.x, other.z - p.z);
            if (d < bestD) {
              bestD = d;
              targetPed = other;
            }
          }
          p.gangTarget = targetPed;
        }

        const aimAtPlayer = isFightingPlayerSide && (!targetPed || distToPlayer < Math.hypot(targetPed.x - p.x, targetPed.z - p.z) + 2);
        const tx = aimAtPlayer ? px : targetPed ? targetPed.x : px;
        const tz = aimAtPlayer ? pz : targetPed ? targetPed.z : pz;
        const ty = aimAtPlayer ? this.playerY : targetPed ? targetPed.y : this.playerY;

        if (!aimAtPlayer && !targetPed) {
          p.behavior = 'gang_patrol';
          p.behaviorTimer = 8;
        } else {
          const dx = tx - p.x;
          const dz = tz - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.rotY = Math.atan2(dx, dz);

          // Strafe & close in to medium shootout range (5m - 9m)
          const strafeX = -dz / d;
          const strafeZ = dx / d;
          const strafeDir = i % 2 === 0 ? 1 : -1;
          if (p.staggerTimer <= 0) {
            if (d > 9.5) {
              p.x += (dx / d) * p.speed * 1.35 * dt;
              p.z += (dz / d) * p.speed * 1.35 * dt;
              p.walkPhase += dt * p.speed * 4.5;
            } else if (d < 4.5) {
              p.x -= (dx / d) * p.speed * 0.7 * dt;
              p.z -= (dz / d) * p.speed * 0.7 * dt;
            }
            p.x += strafeX * strafeDir * 1.1 * dt;
            p.z += strafeZ * strafeDir * 1.1 * dt;
          }

          const swing = Math.sin(p.walkPhase) * 0.38;
          p.rig.leftLeg.rotation.x = swing;
          p.rig.rightLeg.rotation.x = -swing;
          p.rig.rightArm.rotation.x = -1.48;
          p.rig.leftArm.rotation.x = -0.55;

          if (p.attackCooldown <= 0 && d < 26 && p.staggerTimer <= 0) {
            p.attackCooldown = 0.75 + Math.random() * 0.65;
            const ox = p.x + Math.sin(p.rotY) * 0.5;
            const oy = p.y + 1.32;
            const oz = p.z + Math.cos(p.rotY) * 0.5;
            const pts = [new THREE.Vector3(ox, oy, oz), new THREE.Vector3(tx, ty + 1.25, tz)];
            const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.tracerMat);
            this.scene.add(line);
            this.tracers.push({ line, life: 0, maxLife: 0.1 });

            if (aimAtPlayer) {
              if (!this.activeVehicle && !this.isMayor) {
                this.damagePlayer(6 + Math.random() * 4);
              }
            } else if (targetPed) {
              targetPed.hp -= 16 + Math.random() * 10;
              targetPed.staggerTimer = 0.22;
              if (targetPed.hp <= 0) {
                targetPed.hp = 0;
                targetPed.behavior = 'dead';
                targetPed.deadTimer = 18.0;
                targetPed.gangTarget = null;
                p.gangTarget = null;
              }
            }
          }

          p.behaviorTimer -= dt;
          if (p.behaviorTimer <= 0 && !isFightingPlayerSide) {
            // NPC gang fights end cleanly or police bust scatters them
            p.behavior = 'gang_flee';
            p.fleeTimer = 6.5;
            p.gangTarget = null;
            p.rotY += Math.PI;
          }
        }
      } else if (p.behavior === 'calling_police') {
        p.rotY = Math.atan2(px - p.x, pz - p.z);
        p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
        p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
        p.rig.leftArm.rotation.x = -0.3;
        p.rig.rightArm.rotation.x = -2.2;
        if (p.rig.phoneMesh) p.rig.phoneMesh.visible = true;
        p.callTimer = (p.callTimer ?? 3.8) - dt;
        if (p.callTimer <= 0) {
          if (p.rig.phoneMesh) p.rig.phoneMesh.visible = false;
          this.raiseWantedLevel(p.callStars ?? 1, true);
          p.behavior = 'flee';
          p.fleeTimer = 5.0;
          p.rotY += Math.PI;
        }
      } else if (p.behavior === 'mirror_dance') {
        if (!this.isDancing || distToPlayer > 22) {
          p.behavior = 'walk';
          p.behaviorTimer = 8;
        } else {
          p.rotY = Math.atan2(px - p.x, pz - p.z);
          const beat = Math.sin(elapsed * 8.5 + p.walkPhase);
          p.rig.torso.rotation.x = Math.sin(elapsed * 4.2 + p.walkPhase) * 0.14;
          p.rig.torso.rotation.y = Math.cos(elapsed * 4.2 + p.walkPhase) * 0.25;
          p.rig.torso.position.y = 0.86 + Math.abs(beat) * 0.06;
          p.rig.leftArm.rotation.x = -1.6 + beat * 0.8;
          p.rig.rightArm.rotation.x = -1.6 - beat * 0.8;
          p.rig.leftLeg.rotation.x = beat * 0.35;
          p.rig.rightLeg.rotation.x = -beat * 0.35;
        }
      } else if (p.behavior === 'mirror_beg') {
        if (!this.isBegging || distToPlayer > 22) {
          p.behavior = 'walk';
          p.behaviorTimer = 8;
        } else {
          p.rotY = Math.atan2(px - p.x, pz - p.z);
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, -1.25, 10, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, -1.25, 10, dt);
          p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0.24, 10, dt);
          p.rig.torso.position.y = 0.84;
          const plea = Math.sin(elapsed * 2.5 + p.walkPhase) * 0.16;
          p.rig.leftArm.rotation.x = -0.92 + plea;
          p.rig.rightArm.rotation.x = -1.02 - plea;
        }
      } else if (p.behavior === 'walk_school') {
        const dx = SCHOOL_POS.entranceX - p.x;
        const dz = SCHOOL_POS.entranceZ - p.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 2.8) {
          p.behavior = 'study_school';
          p.lifeStage = 'student';
          p.studyTimer = 0;
        } else {
          p.rotY = Math.atan2(dx, dz);
          p.x += (dx / d) * p.speed * dt;
          p.z += (dz / d) * p.speed * dt;
          p.walkPhase += dt * p.speed * 4.2;
        }
      } else if (p.behavior === 'study_school') {
        p.studyTimer = (p.studyTimer ?? 0) + dt;
        const progress = Math.min(1, p.studyTimer / 12.0);
        p.ageScale = 0.56 + progress * 0.44;
        p.rig.root.scale.setScalar(p.ageScale);
        p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
        p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
        p.rig.leftArm.rotation.x = -0.5 + Math.sin(elapsed * 3 + p.id.length) * 0.15;
        p.rig.rightArm.rotation.x = -0.55 + Math.cos(elapsed * 3 + p.id.length) * 0.15;
        p.rotY = Math.PI;
        if (p.studyTimer >= 12.0) {
          const careers: Array<{ name: string; color: number }> = [
            { name: 'Doctor', color: 0xf8fafc },
            { name: 'Engineer', color: 0xf59e0b },
            { name: 'Pilot', color: 0x1e3a8a },
            { name: 'Chef', color: 0x22d3ee },
            { name: 'Artist', color: 0xec4899 },
          ];
          const chosen = careers[this.schoolGraduates % careers.length];
          p.lifeStage = 'adult';
          p.ageScale = 1.0;
          p.careerName = chosen.name;
          p.rig.root.scale.setScalar(1.0);
          if (p.rig.schoolBag) p.rig.schoolBag.visible = false;
          if (p.rig.careerHat && p.rig.careerHatMat) {
            p.rig.careerHatMat.color.setHex(chosen.color);
            p.rig.careerHat.visible = true;
          }
          p.behavior = 'walk';
          p.behaviorTimer = 10;
          p.rotY = Math.random() * Math.PI * 2;
          this.schoolGraduates++;
          this.spawnSchoolChild(this.schoolGraduates + 6);
          this.showToast(
            'Vice School Graduate!',
            `A student grew up & became a ${chosen.name}!`,
            'reward',
            3.2,
          );
        }
      } else if (p.behavior === 'gang_ally') {
        const mySlot = allyIndexSeq++;
        const playerOnSkyPlanet =
          py >= SKY_PLANET_POS.deckY - 4.5 &&
          Math.hypot(px - SKY_PLANET_POS.x, pz - SKY_PLANET_POS.z) <= SKY_PLANET_POS.radius + 14;
        const playerFlying = !this.activeVehicle && !this.pilotingShip && this.isFlyingHero;
        const playerInHeli = Boolean(this.activeVehicle?.isHeli);
        const playerShip = this.boardedShip ?? this.pilotingShip;
        const sideOffset = (mySlot % 2 === 0 ? 1 : -1) * (1.2 + Math.floor(mySlot / 2) * 1.1);
        const backDist = 2.6 + Math.floor(mySlot / 2) * 1.4;
        const formX = px - Math.sin(this.playerRotY) * backDist + Math.cos(this.playerRotY) * sideOffset;
        const formZ = pz - Math.cos(this.playerRotY) * backDist - Math.sin(this.playerRotY) * sideOffset;

        // Follow player across Sky Planet, Ships, Ocean Swimming, or fast driving!
        if (playerOnSkyPlanet !== Boolean(p.onSkyPlanet)) {
          p.onSkyPlanet = playerOnSkyPlanet;
          const col = this.resolveBuildingCollision(formX, formZ, 0.85, playerOnSkyPlanet ? SKY_PLANET_POS.deckY : py);
          p.x = col.x;
          p.z = col.z;
          p.y = playerOnSkyPlanet
            ? SKY_PLANET_POS.deckY
            : Math.max(WATER_LEVEL - 0.52, this.getFloorHeightForEntity(p.x, p.z, py));
        } else if (playerShip && (Math.hypot(p.x - playerShip.x, p.z - playerShip.z) > playerShip.rig.halfLength + 4 || distToPlayer > 18)) {
          const sx = playerShip.x + Math.cos(playerShip.rotY) * sideOffset * 0.6;
          const sz = playerShip.z - Math.sin(playerShip.rotY) * sideOffset * 0.6;
          p.x = sx;
          p.z = sz;
          p.y = playerShip.y + playerShip.rig.deckY;
        } else if (distToPlayer > 36) {
          const rx = px - Math.sin(this.playerRotY) * (6.2 + mySlot * 1.2);
          const rz = pz - Math.cos(this.playerRotY) * (6.2 + mySlot * 1.2);
          const col = this.resolveBuildingCollision(rx, rz, 0.85, py);
          p.x = col.x;
          p.z = col.z;
          p.y = playerFlying || playerInHeli ? py : p.y;
        }

        // Priority 1: Follow & shoot the exact target the player attacked!
        let firedAtTarget = false;
        const atk = this.playerAttackedTarget;
        if (atk) {
          let tx = 0;
          let ty = 0;
          let tz = 0;
          let hasTarget = false;
          if (atk.kind === 'ped' && atk.ped && atk.ped.behavior !== 'dead') {
            tx = atk.ped.x;
            ty = atk.ped.y + 1.25;
            tz = atk.ped.z;
            hasTarget = true;
          } else if (atk.kind === 'veh' && atk.veh && this.vehicles.includes(atk.veh)) {
            tx = atk.veh.x;
            ty = atk.veh.y + 1.0;
            tz = atk.veh.z;
            hasTarget = true;
          } else if (atk.kind === 'monster' && this.activeMonster) {
            tx = this.activeMonster.x;
            ty = this.activeMonster.y + 3.5;
            tz = this.activeMonster.z;
            hasTarget = true;
          } else if (atk.kind === 'gang_heli') {
            const ch = this.gangChoppers.find((c) => c.id === atk.gangHeliId && c.respawnTimer <= 0);
            if (ch) {
              tx = ch.x;
              ty = ch.y;
              tz = ch.z;
              hasTarget = true;
            }
          }

          if (hasTarget) {
            const dx = tx - p.x;
            const dz = tz - p.z;
            const d = Math.hypot(dx, dz) || 1;
            p.rotY = Math.atan2(dx, dz);
            if (d > 9.0) {
              p.x += (dx / d) * p.speed * 1.45 * dt;
              p.z += (dz / d) * p.speed * 1.45 * dt;
              p.walkPhase += dt * p.speed * 4.5;
            }
            const swing = Math.sin(p.walkPhase) * 0.45;
            p.rig.leftLeg.rotation.x = swing;
            p.rig.rightLeg.rotation.x = -swing;
            p.rig.rightArm.rotation.x = -1.48;
            p.rig.leftArm.rotation.x = -0.55;

            const engageDist = atk.kind === 'gang_heli' || atk.kind === 'monster' ? 42 : 28;
            if (p.attackCooldown <= 0 && d < engageDist) {
              p.attackCooldown = 0.55 + Math.random() * 0.35;
              const ox = p.x + Math.sin(p.rotY) * 0.5;
              const oy = p.y + 1.32;
              const oz = p.z + Math.cos(p.rotY) * 0.5;
              const pts = [new THREE.Vector3(ox, oy, oz), new THREE.Vector3(tx, ty, tz)];
              const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.tracerMat);
              this.scene.add(line);
              this.tracers.push({ line, life: 0, maxLife: 0.1 });

              if (atk.kind === 'ped' && atk.ped) {
                atk.ped.hp -= 24 + Math.random() * 10;
                atk.ped.staggerTimer = 0.25;
                if (atk.ped.rig.phoneMesh) atk.ped.rig.phoneMesh.visible = false;
                if (atk.ped.gangId && atk.ped.gangId !== 'player') atk.ped.behavior = 'gang_fight';
                if (atk.ped.hp <= 0) {
                  atk.ped.hp = 0;
                  atk.ped.behavior = 'dead';
                  atk.ped.deadTimer = 18.0;
                  if (atk.ped.gangId && atk.ped.gangId !== 'player') {
                    this.handleRivalGangsterDefeated(atk.ped);
                  }
                }
              } else if (atk.kind === 'veh' && atk.veh) {
                this.damageVehicle(atk.veh, 18, dx / d, dz / d, false);
              } else if (atk.kind === 'monster') {
                this.damageMonster(24, false);
              } else if (atk.kind === 'gang_heli') {
                const ch = this.gangChoppers.find((c) => c.id === atk.gangHeliId && c.respawnTimer <= 0);
                if (ch) this.damageGangHeli(ch, 22, false);
              }
            }
            firedAtTarget = true;
          }
        }

        // Priority 2: Engage nearby hostile rival gangster, monster, or gang chopper
        if (!firedAtTarget) {
          let enemyTarget: PedestrianEntity | null = null;
          let bestEd = this.activeGangWar ? 36 : 22;
          for (const other of this.pedestrians) {
            if (!other.gangId || other.gangId === 'player' || other.behavior === 'dead' || other.behavior === 'gang_flee') {
              continue;
            }
            const isWarEnemy = Boolean(this.activeGangWar && other.squadId === this.activeGangWar.squadId);
            if (!isWarEnemy && other.behavior !== 'gang_fight') continue;
            const d = Math.hypot(other.x - p.x, other.z - p.z);
            if (d < bestEd) {
              bestEd = d;
              enemyTarget = other;
            }
          }

          if (enemyTarget) {
            const dx = enemyTarget.x - p.x;
            const dz = enemyTarget.z - p.z;
            const d = Math.hypot(dx, dz) || 1;
            p.rotY = Math.atan2(dx, dz);
            if (d > 7.5) {
              p.x += (dx / d) * p.speed * 1.35 * dt;
              p.z += (dz / d) * p.speed * 1.35 * dt;
              p.walkPhase += dt * p.speed * 4.5;
            }
            const swing = Math.sin(p.walkPhase) * 0.45;
            p.rig.leftLeg.rotation.x = swing;
            p.rig.rightLeg.rotation.x = -swing;
            p.rig.rightArm.rotation.x = -1.48;
            p.rig.leftArm.rotation.x = -0.55;

            if (p.attackCooldown <= 0 && d < 26) {
              p.attackCooldown = 0.58 + Math.random() * 0.35;
              const ox = p.x + Math.sin(p.rotY) * 0.5;
              const oy = p.y + 1.32;
              const oz = p.z + Math.cos(p.rotY) * 0.5;
              const pts = [
                new THREE.Vector3(ox, oy, oz),
                new THREE.Vector3(enemyTarget.x, enemyTarget.y + 1.25, enemyTarget.z),
              ];
              const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.tracerMat);
              this.scene.add(line);
              this.tracers.push({ line, life: 0, maxLife: 0.1 });

              enemyTarget.hp -= 24 + Math.random() * 10;
              enemyTarget.staggerTimer = 0.25;
              enemyTarget.behavior = 'gang_fight';
              if (enemyTarget.hp <= 0) {
                enemyTarget.hp = 0;
                enemyTarget.behavior = 'dead';
                enemyTarget.deadTimer = 18.0;
                this.handleRivalGangsterDefeated(enemyTarget);
              }
            }
          } else {
            // Follow player cleanly in trailing V-formation
            const sideOffset = ((mySlot % 2 === 0 ? 1 : -1) * (1.2 + Math.floor(mySlot / 2) * 1.1));
            const backDist = 2.6 + Math.floor(mySlot / 2) * 1.4;
            const followX = px - Math.sin(this.playerRotY) * backDist + Math.cos(this.playerRotY) * sideOffset;
            const followZ = pz - Math.cos(this.playerRotY) * backDist - Math.sin(this.playerRotY) * sideOffset;
            const dx = followX - p.x;
            const dz = followZ - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 1.1) {
              p.rotY = Math.atan2(dx, dz);
              const followSpd = d > 9 ? p.speed * 1.85 : p.speed * 1.15;
              p.x += (dx / d) * followSpd * dt;
              p.z += (dz / d) * followSpd * dt;
              p.walkPhase += dt * followSpd * 4.0;
              const swing = Math.sin(p.walkPhase) * 0.55;
              p.rig.leftLeg.rotation.x = swing;
              p.rig.rightLeg.rotation.x = -swing;
              p.rig.leftArm.rotation.x = -swing * 0.6;
              p.rig.rightArm.rotation.x = -0.35;
            } else {
              p.rotY = this.playerRotY;
              p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 10, dt);
              p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 10, dt);
              p.rig.leftArm.rotation.x = -0.15;
              p.rig.rightArm.rotation.x = -0.35;
            }
          }
        }
      } else {
        // Standard walking NPC along sidewalks & parks (or heading to an empty chair)
        if (p.targetChair) {
          const chair = p.targetChair;
          if (this.chairOccupants.get(chair.id) !== p.id) {
            p.targetChair = null;
          } else {
            const dx = chair.x - p.x;
            const dz = chair.z - p.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.55) {
              p.targetChair = null;
              p.sitChair = chair;
              p.behavior = 'sit';
              p.behaviorTimer = 14 + Math.random() * 16;
            } else {
              p.rotY = Math.atan2(dx, dz);
              p.x += Math.sin(p.rotY) * p.speed * dt;
              p.z += Math.cos(p.rotY) * p.speed * dt;
              p.walkPhase += dt * p.speed * 3.8;
            }
          }
        } else {
          p.x += Math.sin(p.rotY) * p.speed * dt;
          p.z += Math.cos(p.rotY) * p.speed * dt;
          p.walkPhase += dt * p.speed * 3.8;

          p.behaviorTimer -= dt;
          if (p.behaviorTimer <= 0) {
            // Check nearby walking NPC to start talking or fighting randomly
            let paired = false;
            for (let j = i + 1; j < this.pedestrians.length; j++) {
              const other = this.pedestrians[j];
              if (other.behavior !== 'walk' || other.partner || other.targetChair) continue;
              const d = Math.hypot(other.x - p.x, other.z - p.z);
              if (d > 0.8 && d < 2.6) {
                const mode: PedBehavior = Math.random() < 0.72 ? 'talk' : 'fight';
                p.behavior = mode;
                other.behavior = mode;
                p.partner = other;
                other.partner = p;
                p.behaviorTimer = 12 + Math.random() * 10;
                other.behaviorTimer = p.behaviorTimer;
                paired = true;
                break;
              }
            }
            if (!paired) {
              // 35% chance to spot a nearby empty chair and walk over to sit on it
              let foundChair: ChairDef | null = null;
              if (Math.random() < 0.35) {
                let bestD = 22;
                for (const c of this.world.chairs) {
                  if (this.chairOccupants.has(c.id)) continue;
                  const d = Math.hypot(c.x - p.x, c.z - p.z);
                  if (d < bestD) {
                    bestD = d;
                    foundChair = c;
                  }
                }
              }
              if (foundChair) {
                this.chairOccupants.set(foundChair.id, p.id);
                p.targetChair = foundChair;
              } else {
                p.rotY += (Math.random() - 0.5) * 1.1;
                p.behaviorTimer = 4 + Math.random() * 6;
              }
            }
          }
        }
      }

      if (p.behavior === 'gang_ally') {
        const clampMinX = ISLAND_CENTER_X - WORLD_PLAY_BOUND + 4;
        const clampMaxX = ISLAND_CENTER_X + WORLD_PLAY_BOUND - 4;
        const clampMinZ = ISLAND_CENTER_Z - WORLD_PLAY_BOUND + 4;
        const clampMaxZ = ISLAND_CENTER_Z + WORLD_PLAY_BOUND - 4;
        p.x = THREE.MathUtils.clamp(p.x, clampMinX, clampMaxX);
        p.z = THREE.MathUtils.clamp(p.z, clampMinZ, clampMaxZ);

        const playerOnSkyPlanet =
          py >= SKY_PLANET_POS.deckY - 4.5 &&
          Math.hypot(px - SKY_PLANET_POS.x, pz - SKY_PLANET_POS.z) <= SKY_PLANET_POS.radius + 14;
        if (playerOnSkyPlanet || p.onSkyPlanet) {
          const dxS = p.x - SKY_PLANET_POS.x;
          const dzS = p.z - SKY_PLANET_POS.z;
          const dS = Math.hypot(dxS, dzS);
          const maxR = SKY_PLANET_POS.radius - 4.0;
          if (dS > maxR && dS > 0.001) {
            p.x = SKY_PLANET_POS.x + (dxS / dS) * maxR;
            p.z = SKY_PLANET_POS.z + (dzS / dS) * maxR;
          }
          const col = this.resolveBuildingCollision(p.x, p.z, 0.55, SKY_PLANET_POS.deckY);
          p.x = col.x;
          p.z = col.z;
          p.y = SKY_PLANET_POS.deckY;
          p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0, 10, dt);
          p.rig.torso.position.y = 0.86;
          if (p.weaponId && p.rig.weaponMeshes[p.weaponId]) {
            p.rig.weaponMeshes[p.weaponId]!.visible = true;
          }
        } else {
          const checkY = Math.max(p.y, py);
          const allyFloor = this.getFloorHeightForEntity(p.x, p.z, checkY);
          const playerFlying = !this.activeVehicle && !this.pilotingShip && this.isFlyingHero;
          const playerInHeli = Boolean(this.activeVehicle?.isHeli);
          const activeShip = this.boardedShip ?? this.pilotingShip;
          const onShipNear =
            activeShip &&
            Math.hypot(p.x - activeShip.x, p.z - activeShip.z) <= activeShip.rig.halfLength + 3.5;

          if ((playerFlying || playerInHeli) && py > allyFloor + 2.5) {
            // Fly/hover alongside flying player!
            p.y = THREE.MathUtils.damp(p.y, py + Math.sin(elapsed * 3.2 + allyIndexSeq) * 0.45, 7, dt);
            p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0.2, 8, dt);
            p.rig.torso.position.y = 0.88;
            p.rig.leftArm.rotation.x = 0.35;
            p.rig.rightArm.rotation.x = 0.35;
            p.rig.leftLeg.rotation.x = 0.2;
            p.rig.rightLeg.rotation.x = 0.1;
          } else if (onShipNear && activeShip) {
            p.y = activeShip.y + activeShip.rig.deckY;
            p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0, 10, dt);
            p.rig.torso.position.y = 0.86;
          } else if (allyFloor < WATER_LEVEL - 0.14) {
            // Gang ally swims right alongside the player in the ocean!
            p.y = WATER_LEVEL - 0.52 + waveHeightAt(p.x, p.z, elapsed) * 0.65;
            p.walkPhase += dt * 7.5;
            p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, Math.PI * 0.36, 8, dt);
            p.rig.torso.position.y = 0.92;
            p.rig.leftArm.rotation.x = -Math.PI * 0.55 + Math.sin(p.walkPhase) * 1.1;
            p.rig.rightArm.rotation.x = -Math.PI * 0.55 - Math.sin(p.walkPhase) * 1.1;
            p.rig.leftLeg.rotation.x = Math.sin(p.walkPhase * 2.1) * 0.45;
            p.rig.rightLeg.rotation.x = -Math.sin(p.walkPhase * 2.1) * 0.45;
            if (p.weaponId && p.rig.weaponMeshes[p.weaponId]) {
              p.rig.weaponMeshes[p.weaponId]!.visible = false;
            }
          } else {
            const col = this.resolveBuildingCollision(p.x, p.z, 0.55, p.y);
            p.x = col.x;
            p.z = col.z;
            p.y = Math.max(0, allyFloor);
            p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0, 10, dt);
            p.rig.torso.position.y = 0.86;
            if (p.weaponId && p.rig.weaponMeshes[p.weaponId]) {
              p.rig.weaponMeshes[p.weaponId]!.visible = true;
            }
          }
        }
        p.rig.root.position.set(p.x, p.y, p.z);
        p.rig.root.rotation.y = p.rotY;
        continue;
      }

      if (p.onSkyPlanet) {
        const dxS = p.x - SKY_PLANET_POS.x;
        const dzS = p.z - SKY_PLANET_POS.z;
        const dS = Math.hypot(dxS, dzS);
        const maxR = SKY_PLANET_POS.radius - 4.5;
        if (dS > maxR && dS > 0.001) {
          p.x = SKY_PLANET_POS.x + (dxS / dS) * maxR;
          p.z = SKY_PLANET_POS.z + (dzS / dS) * maxR;
          p.rotY += Math.PI * 0.8;
        }
        const col = this.resolveBuildingCollision(p.x, p.z, 0.55, SKY_PLANET_POS.deckY);
        if (col.hit) {
          p.x = col.x;
          p.z = col.z;
          p.rotY += Math.PI * 0.6;
        }
        p.y = SKY_PLANET_POS.deckY;
      } else {
        if (p.z > 178 || p.z < -202 || p.x > 178 || p.x < -202) {
          p.rotY += Math.PI;
          p.x = THREE.MathUtils.clamp(p.x, -201, 177);
          p.z = THREE.MathUtils.clamp(p.z, -201, 177);
        }

        if (p.behavior !== 'sit') {
          const col = this.resolveBuildingCollision(p.x, p.z, 0.55);
          if (col.hit) {
            p.x = col.x;
            p.z = col.z;
            if (p.behavior === 'walk' || p.behavior === 'flee' || p.behavior === 'walk_school') {
              p.rotY += Math.PI * 0.6;
            }
          }
        }

        p.y = Math.max(0, this.world.groundHeightAt(p.x, p.z, this.world.ramps));
      }

      if (p.behavior === 'walk' || p.behavior === 'flee' || p.behavior === 'walk_school') {
        const swing = Math.sin(p.walkPhase) * (p.behavior === 'flee' ? 0.72 : 0.5);
        p.rig.torso.rotation.x = THREE.MathUtils.damp(p.rig.torso.rotation.x, 0, 10, dt);
        p.rig.torso.rotation.y = THREE.MathUtils.damp(p.rig.torso.rotation.y, 0, 10, dt);
        p.rig.torso.position.y = 0.86;
        p.rig.leftLeg.rotation.x = swing;
        p.rig.rightLeg.rotation.x = -swing;
        p.rig.leftArm.rotation.x = -swing * 0.7;
        p.rig.rightArm.rotation.x = swing * 0.7;
      }
      const sitDrop =
        p.behavior === 'sit' && p.sitChair
          ? p.sitChair.seatY - 0.72
          : (p.behavior === 'beg' && p.gratefulTimer <= 0) || p.behavior === 'music_sit' || p.behavior === 'mirror_beg'
          ? -0.34
          : 0;
      p.rig.root.position.set(p.x, p.y + sitDrop, p.z);
      p.rig.root.rotation.y = p.rotY;
    }
  }

  private updateChristmasSnow(
    dt: number,
    elapsed: number,
    focusX: number,
    focusY: number,
    focusZ: number,
  ): void {
    if (!this.snowGeo || !this.snowVelocities) return;
    const pos = this.snowGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const vels = this.snowVelocities;
    const count = vels.length / 2;
    const halfSpan = 45;
    const minY = Math.max(0, focusY - 4);
    const maxY = focusY + 30;

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const fallSpd = vels[i * 2];
      const phase = vels[i * 2 + 1];

      arr[idx] += Math.sin(elapsed * 1.1 + phase) * 0.9 * dt;
      arr[idx + 1] -= fallSpd * dt;
      arr[idx + 2] += Math.cos(elapsed * 0.9 + phase) * 0.9 * dt;

      if (arr[idx + 1] < minY) {
        arr[idx + 1] = maxY;
        arr[idx] = focusX + (Math.random() - 0.5) * halfSpan * 2;
        arr[idx + 2] = focusZ + (Math.random() - 0.5) * halfSpan * 2;
      }
      if (arr[idx] < focusX - halfSpan) arr[idx] += halfSpan * 2;
      else if (arr[idx] > focusX + halfSpan) arr[idx] -= halfSpan * 2;
      if (arr[idx + 2] < focusZ - halfSpan) arr[idx + 2] += halfSpan * 2;
      else if (arr[idx + 2] > focusZ + halfSpan) arr[idx + 2] -= halfSpan * 2;
    }
    pos.needsUpdate = true;
  }

  // Commercial airliner flyover once every 60 seconds across Vice Coast skies
  private updateAirplane(dt: number, elapsed: number): void {
    if (!this.airplaneActive) {
      this.airplaneTimer += dt;
      if (this.airplaneTimer >= 60) {
        this.airplaneTimer -= 60;
        const routes: Array<[number, number, number, number, number, number]> = [
          [-260, 72, -135, 260, 74, 125],
          [255, 70, -155, -255, 72, 145],
          [-265, 75, 95, 265, 71, -115],
          [145, 73, -260, -135, 71, 260],
        ];
        const r = routes[this.airplaneFlightIndex % routes.length];
        this.airplaneFlightIndex++;
        this.airplaneStart.set(r[0], r[1], r[2]);
        this.airplaneEnd.set(r[3], r[4], r[5]);
        this.airplaneRotY = Math.atan2(r[3] - r[0], r[5] - r[2]);
        this.airplaneProgress = 0;
        this.airplaneActive = true;
        this.airplaneContrailTimer = 0;
        this.airplanePos.copy(this.airplaneStart);
        this.airplaneRig.root.visible = true;
      }
      return;
    }

    this.airplaneProgress += dt / this.airplaneDuration;
    if (this.airplaneProgress >= 1) {
      this.airplaneActive = false;
      this.airplaneRig.root.visible = false;
      return;
    }

    const t = this.airplaneProgress;
    this.airplanePos.lerpVectors(this.airplaneStart, this.airplaneEnd, t);
    this.airplanePos.y += Math.sin(t * Math.PI) * 5.5;
    const bank = Math.sin(t * Math.PI * 2) * 0.08;

    this.airplaneRig.root.position.copy(this.airplanePos);
    this.airplaneRig.root.rotation.set(-0.03, this.airplaneRotY, bank);

    const strobeOn = Math.sin(elapsed * 9.5) > 0.6;
    this.airplaneRig.strobeWhiteMat.emissiveIntensity = strobeOn ? 4.2 : 0.35;
    this.airplaneRig.wingStrobeMat.emissiveIntensity = strobeOn ? 3.5 : 0.7;

    this.airplaneContrailTimer -= dt;
    if (this.airplaneContrailTimer <= 0) {
      this.airplaneContrailTimer = 0.09;
      const fwdX = Math.sin(this.airplaneRotY);
      const fwdZ = Math.cos(this.airplaneRotY);
      const rightX = Math.cos(this.airplaneRotY);
      const rightZ = -Math.sin(this.airplaneRotY);
      for (const side of [-1, 1]) {
        this.spawnParticle(
          this.airplanePos.x - fwdX * 5.2 + rightX * side * 3.8,
          this.airplanePos.y - 0.3,
          this.airplanePos.z - fwdZ * 5.2 + rightZ * side * 3.8,
          -fwdX * 1.2,
          0.12,
          -fwdZ * 1.2,
          false,
        );
      }
    }
  }

  // Periodic Alien UFO Flyby with rotating rim orbs & emerald tractor beam
  private updateUfo(dt: number, elapsed: number): void {
    if (!this.ufoActive) {
      this.ufoTimer += dt;
      if (this.ufoTimer >= 38) {
        this.ufoTimer = 0;
        const routes: Array<[number, number, number, number, number, number]> = [
          [-290, 62, 160, 290, 68, -140],
          [285, 66, 175, -285, 60, -165],
          [-160, 64, -310, 170, 70, 290],
        ];
        const r = routes[this.ufoFlightIndex % routes.length];
        this.ufoFlightIndex++;
        this.ufoStart.set(r[0], r[1], r[2]);
        this.ufoEnd.set(r[3], r[4], r[5]);
        this.ufoProgress = 0;
        this.ufoActive = true;
        this.ufoPos.copy(this.ufoStart);
        this.ufoRig.root.visible = true;
        this.showToast('Alien UFO Spotted Overhead', 'Check the sky & radar for flying saucer', 'neutral', 3.4);
      }
      return;
    }

    this.ufoProgress += dt / this.ufoDuration;
    if (this.ufoProgress >= 1) {
      this.ufoActive = false;
      this.ufoRig.root.visible = false;
      return;
    }

    const t = this.ufoProgress;
    this.ufoPos.lerpVectors(this.ufoStart, this.ufoEnd, t);
    this.ufoPos.y += Math.sin(t * Math.PI * 3) * 4.2;
    this.ufoRig.root.position.copy(this.ufoPos);
    this.ufoRig.root.rotation.set(Math.sin(elapsed * 2.2) * 0.08, elapsed * 0.8, Math.cos(elapsed * 1.9) * 0.08);
    this.ufoRig.ringGroup.rotation.y += dt * 4.2;
    this.ufoRig.rimMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 12) * 0.9;
    this.ufoRig.domeMat.emissiveIntensity = 1.0 + Math.sin(elapsed * 5) * 0.4;
    const beamMat = this.ufoRig.beamMesh.material as THREE.MeshBasicMaterial;
    beamMat.opacity = 0.14 + Math.sin(elapsed * 6) * 0.06;
  }

  // Every 60s (1 minute), a Bheriyan Sky Shuttle flies down from Bheriyan City to beam up a Vice City NPC
  private updateBheriyanAbduction(dt: number, elapsed: number): void {
    const startX = SKY_PLANET_POS.x - 16;
    const startY = SKY_PLANET_POS.deckY + 12;
    const startZ = SKY_PLANET_POS.z + 18;

    if (!this.abductionState) {
      this.abductionTimer += dt;
      if (this.abductionTimer < 60) {
        this.bheriyanAbductorRig.root.visible = false;
        return;
      }
      this.abductionTimer = 0;

      const candidates = this.pedestrians.filter(
        (p) =>
          p.behavior === 'walk' &&
          !p.gangId &&
          !p.onSkyPlanet &&
          p.lifeStage !== 'child' &&
          !p.sitChair &&
          !p.targetChair,
      );
      const targetPed = candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : null;
      const pickupX = targetPed ? targetPed.x : 18 + (Math.random() - 0.5) * 40;
      const pickupZ = targetPed ? targetPed.z : 14 + (Math.random() - 0.5) * 40;
      const pickupY = targetPed ? targetPed.y : 0;

      this.abductionState = {
        phase: 'descend',
        timer: 0,
        targetPed,
        pickupX,
        pickupY,
        pickupZ,
        craftX: startX,
        craftY: startY,
        craftZ: startZ,
      };
      this.bheriyanAbductorRig.root.visible = true;
      this.bheriyanAbductorRig.beamMesh.visible = false;
      this.bheriyanAbductorRig.root.position.set(startX, startY, startZ);
      this.showToast(
        'Bheriyan Sky Craft Descending!',
        'Sky shuttle arriving to abduct a Vice City citizen to Bheriyan City',
        'neutral',
        3.8,
      );
      return;
    }

    const st = this.abductionState;
    st.timer += dt;
    this.bheriyanAbductorRig.lotusRing.rotation.y += dt * 3.4;

    if (st.phase === 'descend') {
      const dur = 4.2;
      const t = Math.min(1, st.timer / dur);
      const ease = t * t * (3 - 2 * t);
      if (st.targetPed && st.targetPed.behavior !== 'dead') {
        st.pickupX = st.targetPed.x;
        st.pickupY = st.targetPed.y;
        st.pickupZ = st.targetPed.z;
      }
      st.craftX = THREE.MathUtils.lerp(startX, st.pickupX, ease);
      st.craftY = THREE.MathUtils.lerp(startY, st.pickupY + 13.5, ease);
      st.craftZ = THREE.MathUtils.lerp(startZ, st.pickupZ, ease);
      this.bheriyanAbductorRig.root.position.set(st.craftX, st.craftY, st.craftZ);
      if (t >= 1) {
        st.phase = 'beam';
        st.timer = 0;
        this.bheriyanAbductorRig.beamMesh.visible = true;
      }
    } else if (st.phase === 'beam') {
      const dur = 3.0;
      const t = Math.min(1, st.timer / dur);
      st.craftX = st.pickupX;
      st.craftY = st.pickupY + 13.5 + Math.sin(elapsed * 5) * 0.3;
      st.craftZ = st.pickupZ;
      this.bheriyanAbductorRig.root.position.set(st.craftX, st.craftY, st.craftZ);
      const beamMat = this.bheriyanAbductorRig.beamMesh.material as THREE.MeshBasicMaterial;
      beamMat.opacity = 0.24 + Math.sin(elapsed * 14) * 0.09;

      if (st.targetPed && st.targetPed.behavior !== 'dead') {
        const pedY = THREE.MathUtils.lerp(st.pickupY, st.craftY - 1.5, t);
        st.targetPed.rig.root.position.set(st.craftX, pedY, st.craftZ);
        st.targetPed.rig.root.rotation.y += dt * 6;
        st.targetPed.rig.leftArm.rotation.x = -2.4;
        st.targetPed.rig.rightArm.rotation.x = -2.4;
      }
      if (t >= 1) {
        st.phase = 'ascend';
        st.timer = 0;
      }
    } else {
      const dur = 4.2;
      const t = Math.min(1, st.timer / dur);
      const ease = t * t * (3 - 2 * t);
      st.craftX = THREE.MathUtils.lerp(st.pickupX, startX, ease);
      st.craftY = THREE.MathUtils.lerp(st.pickupY + 13.5, startY, ease);
      st.craftZ = THREE.MathUtils.lerp(st.pickupZ, startZ, ease);
      this.bheriyanAbductorRig.root.position.set(st.craftX, st.craftY, st.craftZ);

      if (st.targetPed && st.targetPed.behavior !== 'dead') {
        st.targetPed.rig.root.position.set(st.craftX, st.craftY - 1.5, st.craftZ);
      }

      if (t >= 1) {
        this.bheriyanAbductorRig.beamMesh.visible = false;
        this.bheriyanAbductorRig.root.visible = false;
        if (st.targetPed && st.targetPed.behavior !== 'dead') {
          st.targetPed.onSkyPlanet = true;
          st.targetPed.x = SKY_PLANET_POS.x + (Math.random() - 0.5) * 26;
          st.targetPed.z = SKY_PLANET_POS.z + (Math.random() - 0.5) * 26;
          st.targetPed.y = SKY_PLANET_POS.deckY;
          st.targetPed.behavior = 'walk';
          st.targetPed.rig.leftArm.rotation.x = 0;
          st.targetPed.rig.rightArm.rotation.x = 0;
          st.targetPed.rig.root.position.set(st.targetPed.x, st.targetPed.y, st.targetPed.z);

          // Spawn a replacement citizen in Vice City so the street stays lively
          const rx = ROAD_XS[Math.floor(Math.random() * ROAD_XS.length)] + (Math.random() < 0.5 ? 11.4 : -11.4);
          const rz = -140 + Math.random() * 280;
          const col = this.resolveBuildingCollision(rx, rz, 0.9);
          this.createPedEntity(col.x, col.z, Math.random() * Math.PI * 2, 'walk', 0x38bdf8, 0x1e293b, 0xe8bfa0, 1.75);
        }
        this.abductionState = null;
        this.showToast(
          'Citizen Abducted to Bheriyan City!',
          'Fly up with Helicopter or Hero Power to visit Bheriyan Sky Planet',
          'reward',
          3.8,
        );
      }
    }
  }

  // Periodic Mysterious Monsters (Water Leviathan & Sky Titan, 20s timer, +$100,000 bounty)
  private updateMonsters(dt: number, elapsed: number): void {
    const px = this.pilotingShip ? this.pilotingShip.x : this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.pilotingShip ? this.pilotingShip.z : this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    if (!this.activeMonster) {
      this.monsterSpawnTimer -= dt;
      if (this.monsterSpawnTimer <= 0) {
        const kind: 'water' | 'sky' = this.monsterKindCycle % 2 === 0 ? 'water' : 'sky';
        this.monsterKindCycle++;
        const rig = buildMonsterMesh(kind);
        let sx = 242;
        let sz = 16;
        let sy = WATER_LEVEL - 0.2;
        if (kind === 'sky') {
          const ang = Math.random() * Math.PI * 2;
          sx = THREE.MathUtils.clamp(px + Math.cos(ang) * 44, -220, 220);
          sz = THREE.MathUtils.clamp(pz + Math.sin(ang) * 44, -220, 220);
          sy = 16;
        } else {
          // Spawn near ocean shoreline so player can battle from piers, boats, or beaches
          const ang = (Math.random() - 0.5) * 1.2;
          sx = 244 + Math.cos(ang) * 12;
          sz = THREE.MathUtils.clamp(pz * 0.5 + Math.sin(ang) * 45, -180, 180);
          sy = WATER_LEVEL;
        }
        rig.root.position.set(sx, sy, sz);
        this.scene.add(rig.root);
        const name = kind === 'water' ? 'Abyssal Water Leviathan' : 'Crimson Sky Titan';
        this.activeMonster = {
          kind,
          name,
          rig,
          x: sx,
          y: sy,
          z: sz,
          rotY: Math.atan2(px - sx, pz - sz),
          hp: 850,
          maxHp: 850,
          timeLeft: 20.0,
          attackCooldown: 1.5,
        };
        this.audio.playMonsterRoar();
        this.showToast(
          `${name} Appeared!`,
          'Defeat within 20 seconds to win +$100,000!',
          'warning',
          5.0,
        );
      }
      return;
    }

    const m = this.activeMonster;
    m.timeLeft -= dt;
    if (m.timeLeft <= 0) {
      const vanishedName = m.name;
      this.scene.remove(m.rig.root);
      this.activeMonster = null;
      this.monsterSpawnTimer = 42.0;
      if (this.playerAttackedTarget?.kind === 'monster') {
        this.playerAttackedTarget = null;
      }
      this.showToast(`${vanishedName} Vanished!`, 'The 20s monster window closed', 'neutral', 3.2);
      return;
    }

    const dx = px - m.x;
    const dz = pz - m.z;
    const d = Math.hypot(dx, dz) || 1;
    m.rotY = Math.atan2(dx, dz);

    if (m.kind === 'water') {
      if (d > 14) {
        const nextX = m.x + (dx / d) * 6.5 * dt;
        const nextZ = m.z + (dz / d) * 6.5 * dt;
        if (islandTerrainHeightAt(nextX, nextZ) < WATER_LEVEL + 0.15) {
          m.x = nextX;
          m.z = nextZ;
        }
      }
      m.y = WATER_LEVEL + Math.sin(elapsed * 2.5) * 0.45;
    } else {
      if (d > 14) {
        m.x += (dx / d) * 11.5 * dt;
        m.z += (dz / d) * 11.5 * dt;
      }
      const floorY = Math.max(WATER_LEVEL, this.world.groundHeightAt(m.x, m.z, this.world.ramps));
      m.y = THREE.MathUtils.damp(m.y, floorY + 8.5 + Math.sin(elapsed * 2.2) * 1.4, 3.5, dt);
    }

    m.rig.root.position.set(m.x, m.y, m.z);
    m.rig.root.rotation.y = m.rotY;
    m.rig.leftLimb.rotation.x = Math.sin(elapsed * 4.5) * 0.48;
    m.rig.rightLimb.rotation.x = -Math.sin(elapsed * 4.5) * 0.48;
    m.rig.auraRing.rotation.z += dt * 1.8;
    m.rig.coreMat.emissiveIntensity = 1.6 + Math.sin(elapsed * 9) * 0.7;

    m.attackCooldown -= dt;
    if (m.attackCooldown <= 0 && d < 20 && !this.isMayor) {
      m.attackCooldown = 2.2;
      const ox = m.x;
      const oy = m.y + 4.5;
      const oz = m.z;
      const pts = [new THREE.Vector3(ox, oy, oz), new THREE.Vector3(px, this.playerY + 1.1, pz)];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.tracerMat);
      this.scene.add(line);
      this.tracers.push({ line, life: 0, maxLife: 0.16 });
      if (this.activeVehicle) {
        this.damageVehicle(this.activeVehicle, 20, dx / d, dz / d, false);
      } else {
        this.damagePlayer(14);
      }
    }
  }

  // Armed Rival Gang Patrol Helicopters circling Vice Island
  private updateGangChoppers(dt: number, elapsed: number): void {
    const px = this.pilotingShip ? this.pilotingShip.x : this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const py = this.pilotingShip ? this.pilotingShip.y : this.activeVehicle ? this.activeVehicle.y : this.playerY;
    const pz = this.pilotingShip ? this.pilotingShip.z : this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    for (const ch of this.gangChoppers) {
      if (ch.respawnTimer > 0) {
        ch.respawnTimer -= dt;
        if (ch.respawnTimer <= 0) {
          ch.hp = ch.maxHp;
          ch.rig.root.visible = true;
          ch.x = ISLAND_CENTER_X + Math.cos(ch.angle) * ch.radius;
          ch.z = ISLAND_CENTER_Z + Math.sin(ch.angle) * ch.radius;
          ch.y = 30;
          ch.rig.root.position.set(ch.x, ch.y, ch.z);
        }
        continue;
      }

      if (ch.rig.mainRotor) ch.rig.mainRotor.rotation.y += dt * 26;
      if (ch.rig.tailRotor) ch.rig.tailRotor.rotation.x += dt * 30;

      const dPlayer = Math.hypot(px - ch.x, pz - ch.z);
      const targeted = this.playerAttackedTarget?.gangHeliId === ch.id;
      const aggro = !this.isMayor && (targeted || dPlayer < 58);

      if (aggro) {
        const dx = px - ch.x;
        const dz = pz - ch.z;
        const d = Math.hypot(dx, dz) || 1;
        ch.rotY = Math.atan2(dx, dz);
        if (d > 24) {
          ch.x += (dx / d) * 18 * dt;
          ch.z += (dz / d) * 18 * dt;
        } else {
          // Orbit player smoothly when firing
          ch.x += (-dz / d) * 12 * dt;
          ch.z += (dx / d) * 12 * dt;
        }
        ch.y = THREE.MathUtils.damp(ch.y, Math.max(24, py + 18), 3, dt);

        ch.fireCooldown -= dt;
        if (ch.fireCooldown <= 0 && d < 62 && this.wastedTimer <= 0) {
          ch.fireCooldown = 1.05 + Math.random() * 0.55;
          const pts = [
            new THREE.Vector3(ch.x, ch.y - 0.8, ch.z),
            new THREE.Vector3(px, py + 1.1, pz),
          ];
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.tracerMat);
          this.scene.add(line);
          this.tracers.push({ line, life: 0, maxLife: 0.12 });
          if (this.activeVehicle) {
            this.damageVehicle(this.activeVehicle, 12, dx / d, dz / d, false);
          } else {
            this.damagePlayer(7);
          }
        }
      } else {
        ch.angle += (18 / ch.radius) * dt;
        const nx = ISLAND_CENTER_X + Math.cos(ch.angle) * ch.radius;
        const nz = ISLAND_CENTER_Z + Math.sin(ch.angle) * ch.radius;
        ch.rotY = Math.atan2(nx - ch.x, nz - ch.z);
        ch.x = nx;
        ch.z = nz;
        ch.y = 28 + Math.sin(elapsed * 1.4 + ch.angle) * 2.5;
      }

      ch.rig.root.position.set(ch.x, ch.y, ch.z);
      ch.rig.root.rotation.set(aggro ? 0.14 : 0.06, ch.rotY, 0);
    }
  }

  // Zero-GC Flying Bird Flock (InstancedMesh) & Roaming City Animals
  private updateEcosystem(dt: number, elapsed: number): void {
    if (this.birdFlock && this.birdStates.length > 0) {
      const count = this.birdStates.length;
      for (let i = 0; i < count; i++) {
        const b = this.birdStates[i];
        b.angle += (b.speed / b.radius) * dt;
        const bx = b.cx + Math.cos(b.angle) * b.radius;
        const bz = b.cz + Math.sin(b.angle) * b.radius;
        const by = b.alt + Math.sin(elapsed * 1.8 + b.flapOffset) * 1.2;
        const yaw = Math.atan2(-Math.sin(b.angle), Math.cos(b.angle));

        _birdDummy.position.set(bx, by, bz);
        _birdDummy.rotation.set(0, yaw, 0);
        _birdDummy.scale.setScalar(1);
        _birdDummy.updateMatrix();
        this.birdFlock.bodyInst.setMatrixAt(i, _birdDummy.matrix);

        const flap = Math.sin(elapsed * 9.5 + b.flapOffset) * 0.52;
        _birdWingDummy.position.set(bx, by, bz);
        _birdWingDummy.rotation.set(0, yaw, flap);
        _birdWingDummy.scale.setScalar(1);
        _birdWingDummy.updateMatrix();
        this.birdFlock.leftWingInst.setMatrixAt(i, _birdWingDummy.matrix);

        _birdWingDummy.rotation.set(0, yaw, -flap);
        _birdWingDummy.updateMatrix();
        this.birdFlock.rightWingInst.setMatrixAt(i, _birdWingDummy.matrix);
      }
      this.birdFlock.bodyInst.instanceMatrix.needsUpdate = true;
      this.birdFlock.leftWingInst.instanceMatrix.needsUpdate = true;
      this.birdFlock.rightWingInst.instanceMatrix.needsUpdate = true;
    }

    for (const a of this.animals) {
      a.timer -= dt;
      if (a.timer <= 0) {
        a.timer = 3.5 + Math.random() * 5;
        a.rotY += (Math.random() - 0.5) * 2.0;
      }
      a.x += Math.sin(a.rotY) * a.speed * dt;
      a.z += Math.cos(a.rotY) * a.speed * dt;
      if (a.x > 175 || a.x < -195 || a.z > 175 || a.z < -195) {
        a.rotY += Math.PI;
        a.x = THREE.MathUtils.clamp(a.x, -194, 174);
        a.z = THREE.MathUtils.clamp(a.z, -194, 174);
      }
      const col = this.resolveBuildingCollision(a.x, a.z, 0.55);
      if (col.hit) {
        a.x = col.x;
        a.z = col.z;
        a.rotY += Math.PI * 0.65;
      }
      a.y = Math.max(0, this.world.groundHeightAt(a.x, a.z, this.world.ramps));
      a.walkPhase += dt * a.speed * 5.2;
      const swing = Math.sin(a.walkPhase) * 0.55;
      if (a.rig.legs.length >= 4) {
        a.rig.legs[0].rotation.x = swing;
        a.rig.legs[1].rotation.x = -swing;
        a.rig.legs[2].rotation.x = -swing;
        a.rig.legs[3].rotation.x = swing;
      }
      a.rig.tail.rotation.y = Math.sin(elapsed * 8 + a.walkPhase) * 0.35;
      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = a.rotY;
    }
  }

  // Luminous Shooting Stars (Meteors) streaking periodically across the upper sky
  private updateShootingStars(dt: number, focusX: number, focusZ: number): void {
    this.shootingStarTimer -= dt;
    if (this.shootingStarTimer <= 0) {
      this.shootingStarTimer = 6.5 + Math.random() * 5.5;
      const baseAngle = Math.random() * Math.PI * 2;
      const skyRadius = 220 + Math.random() * 140;
      const sx = focusX + Math.cos(baseAngle) * skyRadius;
      const sz = focusZ + Math.sin(baseAngle) * skyRadius;
      const sy = 145 + Math.random() * 55;

      const tangent = baseAngle + Math.PI * (0.45 + Math.random() * 0.35);
      const streakLen = 110 + Math.random() * 65;
      const ex = sx + Math.cos(tangent) * streakLen;
      const ez = sz + Math.sin(tangent) * streakLen;
      const ey = sy - (36 + Math.random() * 26);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(sx, sy, sz),
        new THREE.Vector3(sx, sy, sz),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: Math.random() < 0.5 ? 0xe0f2fe : 0xfef08a,
        transparent: true,
        opacity: 0.92,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      line.frustumCulled = false;

      const head = new THREE.Mesh(this.shootingStarHeadGeo, this.shootingStarHeadMat);
      head.position.set(sx, sy, sz);
      this.scene.add(line, head);

      this.shootingStars.push({
        line,
        head,
        start: new THREE.Vector3(sx, sy, sz),
        end: new THREE.Vector3(ex, ey, ez),
        progress: 0,
        duration: 1.05 + Math.random() * 0.4,
      });
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const st = this.shootingStars[i];
      st.progress += dt / st.duration;
      if (st.progress >= 1) {
        this.scene.remove(st.line, st.head);
        st.line.geometry.dispose();
        (st.line.material as THREE.Material).dispose();
        this.shootingStars.splice(i, 1);
        continue;
      }
      const headT = st.progress;
      const tailT = Math.max(0, headT - 0.24);
      const hx = THREE.MathUtils.lerp(st.start.x, st.end.x, headT);
      const hy = THREE.MathUtils.lerp(st.start.y, st.end.y, headT);
      const hz = THREE.MathUtils.lerp(st.start.z, st.end.z, headT);
      const tx = THREE.MathUtils.lerp(st.start.x, st.end.x, tailT);
      const ty = THREE.MathUtils.lerp(st.start.y, st.end.y, tailT);
      const tz = THREE.MathUtils.lerp(st.start.z, st.end.z, tailT);

      st.head.position.set(hx, hy, hz);
      const posAttr = st.line.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, tx, ty, tz);
      posAttr.setXYZ(1, hx, hy, hz);
      posAttr.needsUpdate = true;
      (st.line.material as THREE.LineBasicMaterial).opacity = Math.sin(headT * Math.PI);
    }
  }

  // Fishing Spot Detection & Rod Mechanics (Shores, Piers, Outer Islands & Ship Decks)
  private findFishableWaterTarget(): { x: number; z: number } | null {
    if (
      this.activeVehicle ||
      this.pilotingShip ||
      this.inWater ||
      this.activeLiftRide ||
      this.seatedChair ||
      this.wastedTimer > 0
    ) {
      return null;
    }

    // Prefer forward direction first, then radial 8 directions around player
    const baseYaw = this.playerRotY;
    for (let step = 0; step < 9; step++) {
      const ang = step === 0 ? baseYaw : (step * Math.PI * 2) / 8;
      for (const dist of [5.5, 8.0]) {
        const tx = this.playerX + Math.sin(ang) * dist;
        const tz = this.playerZ + Math.cos(ang) * dist;
        if (this.boardedShip) {
          return { x: this.playerX + Math.sin(baseYaw) * 6.5, z: this.playerZ + Math.cos(baseYaw) * 6.5 };
        }
        const terrainY = islandTerrainHeightAt(tx, tz);
        const isPier = [...PIERS, ...OUTER_ISLAND_PIERS].some(
          (p) => Math.abs(tx - p.x) <= p.halfW && Math.abs(tz - p.z) <= p.halfD,
        );
        if (!isPier && terrainY < WATER_LEVEL - 0.12) {
          return { x: tx, z: tz };
        }
      }
    }
    return null;
  }

  public startFishing(): boolean {
    this.audio.unlock();
    if (this.isFishing) {
      this.stopFishing();
      return false;
    }
    const spot = this.findFishableWaterTarget();
    if (!spot) {
      this.showToast('Move Near Ocean or Pier', 'Stand on a beach, wooden pier, island dock, or ship deck to fish', 'warning', 2.8);
      return false;
    }
    this.isDancing = false;
    this.isFiring = false;
    this.isFishing = true;
    this.fishingTimer = 0;
    this.fishingDuration = 2.6 + Math.random() * 0.9;
    this.fishingTargetX = spot.x;
    this.fishingTargetZ = spot.z;
    this.playerRotY = Math.atan2(spot.x - this.playerX, spot.z - this.playerZ);
    this.syncEquippedWeaponMesh();
    this.fishingRig.rodGroup.visible = true;
    this.fishingRig.bobberMesh.visible = true;
    this.fishingRig.lineMesh.visible = true;
    this.showToast('Cast Fishing Line', 'Wait for a bite...', 'neutral', 2.2);
    return true;
  }

  private stopFishing(): void {
    this.isFishing = false;
    this.fishingTimer = 0;
    this.fishingRig.rodGroup.visible = false;
    this.fishingRig.bobberMesh.visible = false;
    this.fishingRig.lineMesh.visible = false;
    this.syncEquippedWeaponMesh();
  }

  private updateFishing(dt: number, elapsed: number): void {
    if (!this.isFishing) return;
    this.fishingTimer += dt;
    const progress = this.fishingTimer / this.fishingDuration;

    const waveY = WATER_LEVEL + waveHeightAt(this.fishingTargetX, this.fishingTargetZ, elapsed);
    const biteDip = progress > 0.68 ? Math.sin(elapsed * 22) * 0.14 : Math.sin(elapsed * 3.5) * 0.04;
    this.fishingRig.bobberMesh.position.set(this.fishingTargetX, waveY + biteDip, this.fishingTargetZ);

    // Update fishing line from rod tip in world space to floating bobber
    const tipLocal = new THREE.Vector3(0, 0.96, 1.32);
    this.fishingRig.rodGroup.localToWorld(tipLocal);
    const posAttr = this.fishingRig.lineMesh.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.setXYZ(0, tipLocal.x, tipLocal.y, tipLocal.z);
    posAttr.setXYZ(1, this.fishingTargetX, waveY + biteDip + 0.06, this.fishingTargetZ);
    posAttr.needsUpdate = true;

    if (this.fishingTimer >= this.fishingDuration) {
      const catches = [
        { name: 'Coral Snapper', prize: 95 },
        { name: 'Vice Barracuda', prize: 150 },
        { name: 'Golden Mahi-Mahi', prize: 215 },
        { name: 'Moonlight Marlin', prize: 295 },
      ];
      const caught = catches[Math.floor(Math.random() * catches.length)];
      this.cash += caught.prize;
      this.audio.playCashPickup();
      this.persistSaveData();
      this.stopFishing();
      this.showToast(`Caught ${caught.name}!`, `Sold at dock for +$${caught.prize}`, 'reward', 3.4);
    }
  }

  // Sync visible NPC passengers seated on Player's active boat/car/bike
  private syncVehiclePassengerMeshes(): void {
    const activePax = this.activeVehicle?.isBoat ? this.boatPassengerCount : this.taxiPassengerCount;
    for (const v of this.vehicles) {
      const showCount = v === this.activeVehicle && activePax > 0 ? activePax : 0;
      v.rig.passengerGroups.forEach((grp, idx) => {
        grp.visible = idx < showCount;
      });
    }
  }

  public startJob(kind: JobKind): void {
    this.audio.unlock();
    if (kind === 'delivery') {
      const pickups = [
        { x: 79.5, z: 50, label: 'Vice Auto Parts Counter' },
        { x: -22, z: 40.5, label: 'Ammu-Vice Supply Crate' },
        { x: AIRPORT_BOUNDS.terminalX + 8, z: AIRPORT_BOUNDS.terminalZ, label: 'Airport Air-Cargo Terminal' },
      ];
      const p = pickups[Math.floor(Math.random() * pickups.length)];
      this.activeJob = {
        kind: 'delivery',
        title: 'Express Parcel Delivery',
        stage: 'pickup',
        objective: `Pick up parcel at ${p.label}`,
        reward: 650,
        targetX: p.x,
        targetZ: p.z,
        passengerCount: 0,
      };
    } else if (kind === 'taxi') {
      const stops = [
        { x: 85, z: -18, label: 'Ocean Drive Villa Stop' },
        { x: VALENTINE_PLAZA_POS.x, z: VALENTINE_PLAZA_POS.z - 12, label: 'Valentine Plaza Gate' },
        { x: AIRPORT_BOUNDS.terminalX + 8, z: AIRPORT_BOUNDS.terminalZ, label: 'Airport Arrivals' },
        { x: SCHOOL_POS.entranceX, z: SCHOOL_POS.entranceZ, label: 'Vice School Gate' },
      ];
      const s = stops[Math.floor(Math.random() * stops.length)];
      this.activeJob = {
        kind: 'taxi',
        title: 'Vice City Taxi Fare',
        stage: 'pickup',
        objective: `Pick up passenger at ${s.label}`,
        reward: 850,
        targetX: s.x,
        targetZ: s.z,
        passengerCount: 0,
      };
    } else {
      const docks = [
        { x: PIERS[0].x, z: PIERS[0].z + 6, label: 'East Marina Pier' },
        { x: PIERS[1].x + 6, z: PIERS[1].z, label: 'South Bay Marina' },
        { x: PIERS[2].x, z: PIERS[2].z + 6, label: 'Sunset Pier' },
        ...OUTER_ISLANDS.map((isl) => ({ x: isl.dockX, z: isl.dockZ, label: `${isl.name} Dock` })),
      ];
      const d = docks[Math.floor(Math.random() * docks.length)];
      this.activeJob = {
        kind: 'boat_ferry',
        title: 'Vice Bay Boat Ferry',
        stage: 'pickup',
        objective: `Dock boat or ship at ${d.label} to board passengers`,
        reward: 1100,
        targetX: d.x,
        targetZ: d.z,
        passengerCount: 0,
      };
    }
    this.boatPassengerCount = 0;
    this.taxiPassengerCount = 0;
    this.shipPassengerCount = 0;
    for (const s of this.ships) {
      for (const pax of s.rig.passengerRigs) pax.root.visible = false;
    }
    this.syncVehiclePassengerMeshes();
    this.showToast(`Job Started: ${this.activeJob.title}`, this.activeJob.objective, 'neutral', 3.8);
  }

  public cancelJob(): void {
    this.activeJob = null;
    this.boatPassengerCount = 0;
    this.taxiPassengerCount = 0;
    this.shipPassengerCount = 0;
    for (const s of this.ships) {
      for (const pax of s.rig.passengerRigs) pax.root.visible = false;
    }
    this.jobBeaconGroup.visible = false;
    this.syncVehiclePassengerMeshes();
    this.showToast('Job Cancelled', undefined, 'neutral', 2.0);
  }

  private updateShowroomSales(dt: number): void {
    this.syncShowroomSignVisual();
    for (const slot of this.showroomSlots) {
      slot.mesh.rotation.y += dt * 0.25;
    }
    if (!this.showroomOpen || this.showroomSlots.length === 0) return;

    const buyers = this.pedestrians.filter((p) => p.behavior === 'showroom_buy');
    if (buyers.length === 0) {
      let candidate: PedestrianEntity | null = null;
      let bestD = 55;
      for (const p of this.pedestrians) {
        if (p.behavior !== 'walk' || p.targetChair) continue;
        const d = Math.hypot(p.x - PLAYER_SHOWROOM_POS.entranceX, p.z - PLAYER_SHOWROOM_POS.entranceZ);
        if (d < bestD) {
          bestD = d;
          candidate = p;
        }
      }
      if (candidate) {
        candidate.behavior = 'showroom_buy';
      }
    }

    const buyerAtLot = buyers.some(
      (b) => Math.hypot(b.x - PLAYER_SHOWROOM_POS.entranceX, b.z - PLAYER_SHOWROOM_POS.entranceZ) < 6.0,
    );
    this.showroomBuyerTimer -= dt * (buyerAtLot ? 1.5 : 0.85);
    if (this.showroomBuyerTimer <= 0) {
      const sold = this.showroomSlots.shift();
      if (sold) {
        this.scene.remove(sold.mesh);
        this.cash += sold.price;
        this.showroomSalesCount++;
        this.audio.playCashPickup();
        this.persistSaveData();
        this.showToast(
          `NPC Buyer Purchased ${sold.name}!`,
          `Showroom Sale #${this.showroomSalesCount} · +$${sold.price.toLocaleString()}`,
          'reward',
          4.0,
        );
      }
      for (const b of buyers) {
        b.behavior = 'walk';
        b.rotY += Math.PI;
        b.behaviorTimer = 10;
      }
      this.showroomBuyerTimer = 9.0 + Math.random() * 5.0;
    }
  }

  private updateJobsAndBoatFerry(dt: number, elapsed: number): void {
    const px = this.pilotingShip
      ? this.pilotingShip.x
      : this.activeVehicle
      ? this.activeVehicle.x
      : this.playerX;
    const pz = this.pilotingShip
      ? this.pilotingShip.z
      : this.activeVehicle
      ? this.activeVehicle.z
      : this.playerZ;

    const dockStops = [
      { x: PIERS[0].x, z: PIERS[0].z, label: 'East Marina Pier' },
      { x: PIERS[1].x, z: PIERS[1].z, label: 'South Bay Marina' },
      { x: PIERS[2].x, z: PIERS[2].z, label: 'Sunset Pier' },
      { x: PIERS[3].x, z: PIERS[3].z, label: 'North Harbor Pier' },
      ...OUTER_ISLANDS.map((isl) => ({ x: isl.dockX, z: isl.dockZ, label: `${isl.name} Dock` })),
    ];

    // 1. Auto-board NPC passengers onto Large Ship deck when captain pulls near a pier or outer island dock
    if (!this.activeJob && this.pilotingShip) {
      const spd = Math.hypot(this.pilotingShip.vx, this.pilotingShip.vz);
      if (spd < 16) {
        const nearDock = dockStops.find((d) => Math.hypot(px - d.x, pz - d.z) < 42.0);
        if (nearDock) {
          const others = dockStops.filter((d) => d.label !== nearDock.label);
          const dest = others[Math.floor(Math.random() * others.length)];
          const pax = this.pilotingShip.rig.passengerRigs.length;
          for (const pr of this.pilotingShip.rig.passengerRigs) {
            pr.root.visible = true;
          }
          this.shipPassengerCount = pax;
          this.pilotingShip.passengerCount = pax;
          this.activeJob = {
            kind: 'boat_ferry',
            title: 'Ship Cruise Charter',
            stage: 'dropoff',
            objective: `Sail ${pax} NPCs to ${dest.label}`,
            reward: 1850,
            targetX: dest.x,
            targetZ: dest.z,
            passengerCount: pax,
          };
          this.audio.playDoorSlam();
          this.showToast(
            `${pax} NPCs Boarded ${this.pilotingShip.rig.name}!`,
            `Cruise to ${dest.label} for +$${this.activeJob.reward}`,
            'reward',
            4.0,
          );
        }
      }
    }

    // 2. Auto-board waiting pier/island NPCs whenever player pulls a boat up near any dock without an active job
    if (!this.activeJob && this.activeVehicle?.isBoat) {
      const spd = Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz);
      if (spd < 14) {
        const nearDock = dockStops.find((d) => Math.hypot(px - d.x, pz - d.z) < 16.5);
        if (nearDock) {
          const others = dockStops.filter((d) => d.label !== nearDock.label);
          const dest = others[Math.floor(Math.random() * others.length)];
          const pax = this.activeVehicle.kind === 'speedboat' ? 2 : 1;
          this.boatPassengerCount = pax;
          this.syncVehiclePassengerMeshes();
          this.activeJob = {
            kind: 'boat_ferry',
            title: 'Island Ferry Passenger',
            stage: 'dropoff',
            objective: `Sail ${pax} NPC${pax > 1 ? 's' : ''} to ${dest.label}`,
            reward: 750 + pax * 200,
            targetX: dest.x,
            targetZ: dest.z,
            passengerCount: pax,
          };
          this.audio.playDoorSlam();
          this.showToast(
            `${pax} NPC${pax > 1 ? 's' : ''} Boarded Boat!`,
            `Ferry to ${dest.label} for +$${this.activeJob.reward}`,
            'reward',
            3.8,
          );
        }
      }
    }

    // 3. Auto-board nearby NPC riders when driving a Yellow Taxi or any car with Taxi Mode ON!
    if (
      !this.activeJob &&
      this.activeVehicle &&
      !this.activeVehicle.isBoat &&
      (this.activeVehicle.kind === 'taxi' || this.taxiMode)
    ) {
      const spd = Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz);
      if (spd < 11.5) {
        let rider: PedestrianEntity | null = null;
        let bestD = 4.6;
        for (const p of this.pedestrians) {
          if (p.behavior !== 'taxi_hail' && p.behavior !== 'walk') continue;
          const d = Math.hypot(p.x - px, p.z - pz);
          if (d < bestD) {
            bestD = d;
            rider = p;
          }
        }
        if (rider) {
          const dropStops = [
            { x: PLAYER_HOME_POS.carX, z: PLAYER_HOME_POS.carZ, label: 'Palm Villa Estate' },
            { x: VALENTINE_PLAZA_POS.x, z: VALENTINE_PLAZA_POS.z - 12, label: 'Valentine Plaza' },
            { x: 79.5, z: -74, label: 'Horizon Threads' },
            { x: AIRPORT_BOUNDS.terminalX + 8, z: AIRPORT_BOUNDS.terminalZ, label: 'Vice Airport Arrivals' },
            { x: SCHOOL_POS.entranceX, z: SCHOOL_POS.entranceZ, label: 'Vice School Gate' },
          ].filter((c) => Math.hypot(c.x - px, c.z - pz) > 45);
          const dest = dropStops[Math.floor(Math.random() * dropStops.length)] ?? {
            x: AIRPORT_BOUNDS.terminalX + 8,
            z: AIRPORT_BOUNDS.terminalZ,
            label: 'Vice Airport Arrivals',
          };
          rider.behavior = 'walk';
          rider.x = ROAD_XS[0] + 11.4;
          rider.z = 85;
          this.taxiPassengerCount = 1;
          this.syncVehiclePassengerMeshes();
          const fare = 650 + Math.floor(Math.random() * 300);
          this.activeJob = {
            kind: 'taxi',
            title: 'Street Taxi Fare',
            stage: 'dropoff',
            objective: `Drive passenger to ${dest.label}`,
            reward: fare,
            targetX: dest.x,
            targetZ: dest.z,
            passengerCount: 1,
          };
          this.audio.playDoorSlam();
          this.showToast(
            'NPC Passenger Boarded Taxi!',
            `Drive to ${dest.label} for +$${fare}`,
            'reward',
            3.6,
          );
        }
      }
    }

    if (!this.activeJob) {
      this.jobBeaconGroup.visible = false;
      return;
    }

    this.jobBeaconGroup.visible = true;
    const groundY = Math.max(WATER_LEVEL + 0.1, this.world.groundHeightAt(this.activeJob.targetX, this.activeJob.targetZ, this.world.ramps));
    this.jobBeaconGroup.position.set(this.activeJob.targetX, groundY, this.activeJob.targetZ);
    this.jobBeaconGroup.rotation.y = elapsed * 1.1;
    this.jobNpcRig.root.visible = this.activeJob.stage === 'pickup' && this.activeJob.kind !== 'delivery';
    if (this.jobNpcRig.root.visible) {
      this.jobNpcRig.rightArm.rotation.x = -2.1 + Math.sin(elapsed * 8) * 0.35;
    }

    const triggerDist =
      this.activeJob.kind === 'boat_ferry'
        ? this.pilotingShip
          ? 42.0
          : 16.5
        : 6.2;
    const dist = Math.hypot(px - this.activeJob.targetX, pz - this.activeJob.targetZ);
    if (dist < triggerDist) {
      if (this.activeJob.stage === 'pickup') {
        if (this.activeJob.kind === 'boat_ferry' && !this.activeVehicle?.isBoat && !this.pilotingShip) {
          if (Math.floor(elapsed) % 4 === 0 && dt > 0) {
            // waiting for boat/ship
          }
          return;
        }
        const dropChoices =
          this.activeJob.kind === 'boat_ferry'
            ? dockStops
            : [
                { x: PLAYER_HOME_POS.carX, z: PLAYER_HOME_POS.carZ, label: 'Palm Villa Estate' },
                { x: VALENTINE_PLAZA_POS.x, z: VALENTINE_PLAZA_POS.z - 12, label: 'Valentine Plaza' },
                { x: 79.5, z: -74, label: 'Horizon Threads' },
                { x: AIRPORT_BOUNDS.terminalX + 8, z: AIRPORT_BOUNDS.terminalZ, label: 'Airport Terminal' },
              ];
        const filtered = dropChoices.filter((c) => Math.hypot(c.x - this.activeJob!.targetX, c.z - this.activeJob!.targetZ) > 35);
        const dest = filtered[Math.floor(Math.random() * filtered.length)] ?? dropChoices[0];

        this.activeJob.stage = 'dropoff';
        this.activeJob.targetX = dest.x;
        this.activeJob.targetZ = dest.z;
        if (this.activeJob.kind === 'boat_ferry' && this.pilotingShip) {
          const pax = this.pilotingShip.rig.passengerRigs.length;
          for (const pr of this.pilotingShip.rig.passengerRigs) pr.root.visible = true;
          this.shipPassengerCount = pax;
          this.activeJob.passengerCount = pax;
          this.activeJob.objective = `Sail ${pax} NPCs to ${dest.label}`;
        } else if (this.activeJob.kind === 'boat_ferry' && this.activeVehicle) {
          this.boatPassengerCount = this.activeVehicle.kind === 'speedboat' ? 2 : 1;
          this.activeJob.passengerCount = this.boatPassengerCount;
          this.activeJob.objective = `Sail passengers to ${dest.label}`;
        } else if (this.activeJob.kind === 'taxi' && this.activeVehicle) {
          this.taxiPassengerCount = 1;
          this.activeJob.passengerCount = 1;
          this.activeJob.objective = `Drive passenger to ${dest.label}`;
        } else {
          this.activeJob.objective = `Deliver to ${dest.label}`;
        }
        this.syncVehiclePassengerMeshes();
        this.audio.playDoorSlam();
        this.showToast('Pickup Complete!', this.activeJob.objective, 'reward', 3.4);
      } else {
        const reward = this.activeJob.reward;
        const title = this.activeJob.title;
        this.cash += reward;
        this.missionsCompleted++;
        this.activeJob = null;
        this.boatPassengerCount = 0;
        this.taxiPassengerCount = 0;
        this.shipPassengerCount = 0;
        for (const s of this.ships) {
          for (const pax of s.rig.passengerRigs) pax.root.visible = false;
        }
        this.jobBeaconGroup.visible = false;
        this.syncVehiclePassengerMeshes();
        this.audio.playMissionSuccess();
        this.persistSaveData();
        this.showToast(`Job Paid: ${title}`, `+$${reward.toLocaleString()} added to Phone Wallet`, 'reward', 4.0);
      }
    }
  }

  // Smartphone Gun Delivery App: Deducts cash, flies in a 3D Helicopter overhead, and parachutes weapon crate down
  public orderWeaponDelivery(id: WeaponId): boolean {
    this.audio.unlock();
    if (id === 'fists') return false;
    if (this.activeGunDrop) {
      this.showToast('Helicopter Already Inbound', 'Pick up your current air-drop crate first', 'warning', 2.6);
      return false;
    }

    const spec = WEAPONS[id];
    const alreadyOwned = this.ownedWeapons.includes(id);
    const price = alreadyOwned ? 150 : spec.price;
    if (this.cash < price) {
      this.showToast('Insufficient Cash', `Need $${price.toLocaleString()} for ${spec.name} air-drop`, 'warning', 2.8);
      return false;
    }

    // Deduct cash immediately upon order confirmation
    this.cash -= price;
    this.audio.playCashPickup();
    this.persistSaveData();

    const dropX = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const dropZ = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const groundY = Math.max(WATER_LEVEL + 0.1, this.world.groundHeightAt(dropX, dropZ, this.world.ramps));

    const ang = Math.random() * Math.PI * 2;
    const heliStart = new THREE.Vector3(dropX + Math.cos(ang) * 125, 42, dropZ + Math.sin(ang) * 125);
    const heliExit = new THREE.Vector3(dropX - Math.cos(ang) * 150, 48, dropZ - Math.sin(ang) * 150);

    const heliRig = buildDeliveryHelicopterMesh();
    heliRig.root.position.copy(heliStart);
    this.scene.add(heliRig.root);

    const crateRig = buildWeaponDropCrateMesh();
    crateRig.root.visible = false;
    this.scene.add(crateRig.root);

    this.activeGunDrop = {
      weaponId: id,
      heliRig,
      crateRig,
      stage: 'inbound',
      heliPos: heliStart.clone(),
      heliStart,
      heliExit,
      dropX,
      dropZ,
      groundY,
      crateY: 22,
      timer: 0,
      crateSpawned: false,
      collected: false,
    };

    this.showToast(
      `Ordered ${spec.name} (-$${price.toLocaleString()})`,
      'Delivery Helicopter dispatched from Vice Airfield!',
      'reward',
      4.0,
    );
    return true;
  }

  private updateWeaponDeliveryDrop(dt: number, elapsed: number): void {
    const drop = this.activeGunDrop;
    if (!drop) return;

    drop.heliRig.mainRotor.rotation.y += dt * 28;
    drop.heliRig.tailRotor.rotation.x += dt * 32;
    drop.heliRig.beaconMat.emissiveIntensity = Math.sin(elapsed * 14) > 0 ? 3.2 : 0.4;

    if (drop.stage === 'inbound') {
      drop.timer += dt;
      const hoverTarget = new THREE.Vector3(drop.dropX, Math.max(20, drop.groundY + 18), drop.dropZ);
      const t = Math.min(1, drop.timer / 3.8);
      drop.heliPos.lerpVectors(drop.heliStart, hoverTarget, 1 - Math.pow(1 - t, 2));
      drop.heliRig.root.position.copy(drop.heliPos);
      const yaw = Math.atan2(hoverTarget.x - drop.heliStart.x, hoverTarget.z - drop.heliStart.z);
      drop.heliRig.root.rotation.set(0.14 * (1 - t), yaw, 0);

      if (t >= 1) {
        drop.stage = 'dropping';
        drop.timer = 0;
        drop.crateY = drop.heliPos.y - 2.0;
        drop.crateSpawned = true;
        drop.crateRig.root.position.set(drop.dropX, drop.crateY, drop.dropZ);
        drop.crateRig.root.visible = true;
        this.audio.playDoorSlam();
        this.showToast('Gun Crate Dropped!', 'Parachuting down — walk over crate to equip', 'reward', 3.4);
      }
    } else {
      // Helicopter flies off while crate parachutes down & awaits pickup
      drop.timer += dt;
      if (drop.heliRig.root.visible) {
        const hoverPos = new THREE.Vector3(drop.dropX, Math.max(20, drop.groundY + 18), drop.dropZ);
        const flyT = Math.min(1, drop.timer / 4.2);
        drop.heliPos.lerpVectors(hoverPos, drop.heliExit, flyT * flyT);
        drop.heliRig.root.position.copy(drop.heliPos);
        const yaw = Math.atan2(drop.heliExit.x - hoverPos.x, drop.heliExit.z - hoverPos.z);
        drop.heliRig.root.rotation.set(0.18, yaw, 0);
        if (flyT >= 1) {
          drop.heliRig.root.visible = false;
        }
      }

      if (drop.stage === 'dropping') {
        drop.crateY -= 5.8 * dt;
        drop.crateRig.root.rotation.y = Math.sin(elapsed * 2.2) * 0.25;
        if (drop.crateY <= drop.groundY) {
          drop.crateY = drop.groundY;
          drop.stage = 'landed';
          drop.crateRig.chuteGroup.visible = false;
        }
        drop.crateRig.root.position.set(drop.dropX, drop.crateY, drop.dropZ);
      } else if (drop.stage === 'landed') {
        drop.crateRig.root.rotation.y += dt * 1.4;
      }

      // Check pickup by player (on foot or driving close by)
      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      if (drop.crateY <= drop.groundY + 2.2 && Math.hypot(px - drop.dropX, pz - drop.dropZ) < 4.2) {
        if (!this.ownedWeapons.includes(drop.weaponId)) {
          this.ownedWeapons.push(drop.weaponId);
        }
        this.currentWeapon = drop.weaponId;
        this.syncEquippedWeaponMesh();
        this.audio.playMissionSuccess();
        this.persistSaveData();
        this.showToast(
          `Collected ${WEAPONS[drop.weaponId].name}!`,
          'Delivered by Helicopter & equipped',
          'reward',
          3.6,
        );
        this.scene.remove(drop.heliRig.root, drop.crateRig.root);
        this.activeGunDrop = null;
      }
    }
  }

  // Smartphone Camera Snapshot (renders clean frame synchronously and returns JPEG data URL)
  public captureCameraPhoto(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/jpeg', 0.88);
  }

  private updateCollectiblesAndMissions(dt: number, elapsed: number): void {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    // Spin & collect cash briefcases
    for (const item of this.world.collectibles) {
      if (item.collected) continue;
      const mesh = this.world.collectibleMeshes.get(item.id);
      if (!mesh) continue;
      mesh.rotation.y = elapsed * 1.9;
      mesh.position.y = this.world.groundHeightAt(item.x, item.z, this.world.ramps) + 1.1 + Math.sin(elapsed * 2.5) * 0.16;

      if (Math.hypot(px - item.x, pz - item.z) < 3.0) {
        item.collected = true;
        mesh.visible = false;
        this.cash += item.value;
        this.audio.playCashPickup();
        this.persistSaveData();
        this.showToast(`Briefcase Secured +$${item.value.toLocaleString()}`, 'Added to Vice Coast stash', 'reward', 3.0);
      }
    }

    // Rotate mission start beacons
    for (const [id, beacon] of this.world.missionBeacons.entries()) {
      beacon.visible = !this.activeMission;
      beacon.rotation.y = elapsed * 0.8;
      if (!this.activeMission && this.activeVehicle) {
        const m = MISSIONS.find((def) => def.id === id);
        if (m && Math.hypot(px - m.startX, pz - m.startZ) < 3.6) {
          this.beginMission(m);
        }
      }
    }

    // Active Mission Logic
    if (this.activeMission) {
      this.missionWaypointMesh.rotation.y = elapsed * 1.4;
      this.activeMission.timeLeftSec -= dt;
      const wp = this.activeMission.def.waypoints[this.activeMission.stepIndex];
      const dist = Math.hypot(px - wp.x, pz - wp.z);

      if (dist < 5.5) {
        this.activeMission.stepIndex++;
        if (this.activeMission.stepIndex >= this.activeMission.def.waypoints.length) {
          const reward = this.activeMission.def.reward;
          const title = this.activeMission.def.title;
          this.cash += reward;
          this.missionsCompleted++;
          this.activeMission = null;
          this.updateMissionBeaconVisual();
          this.audio.playMissionSuccess();
          this.persistSaveData();
          this.showToast(`Contract Complete: ${title}`, `+$${reward.toLocaleString()} deposited`, 'reward', 4.5);
        } else {
          this.audio.playCashPickup();
          this.updateMissionBeaconVisual();
        }
      } else if (this.activeMission.timeLeftSec <= 0) {
        const title = this.activeMission.def.title;
        this.activeMission = null;
        this.updateMissionBeaconVisual();
        this.showToast(`Contract Failed: ${title}`, 'Time expired · Retry at beacon or dock', 'warning', 3.5);
      }
    }
  }

  private updateWantedSystem(dt: number): void {
    if (this.isMayor) {
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      this.wantedPursuitTimer = 0;
      for (const v of this.vehicles) {
        if (v.isPolice) v.chasing = false;
      }
      return;
    }
    if (this.wantedLevel <= 0) {
      this.wantedCooldown = 0;
      this.wantedPursuitTimer = 0;
      return;
    }

    // Strict 20-second pursuit timer: police chase for 20s then stand down and drive away
    this.wantedPursuitTimer = Math.max(0, this.wantedPursuitTimer - dt);
    this.wantedCooldown = Math.max(0, Math.min(1, 1 - this.wantedPursuitTimer / 20.0));

    if (this.wantedPursuitTimer <= 0) {
      const escapeBonus = this.wantedLevel * 250;
      this.cash += escapeBonus;
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      this.wantedPursuitTimer = 0;
      for (const v of this.vehicles) {
        if (v.isPolice && v !== this.activeVehicle) {
          v.chasing = false;
          v.isTraffic = true;
          v.aiAxis = Math.abs(Math.sin(v.rotY)) > 0.7 ? 'x' : 'z';
          v.aiDir =
            v.aiAxis === 'x'
              ? Math.sin(v.rotY) >= 0
                ? 1
                : -1
              : Math.cos(v.rotY) >= 0
                ? 1
                : -1;
        }
      }
      this.audio.playMissionSuccess();
      this.persistSaveData();
      this.showToast(
        'Pursuit Ended · Police Returning',
        `20s chase cleared · +$${escapeBonus.toLocaleString()} Escape Bonus`,
        'reward',
        3.5,
      );
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(0.5 + t * 1.1);
    }
  }

  private updateCamera(dt: number): void {
    const px = this.pilotingShip
      ? this.pilotingShip.x
      : this.activeVehicle
      ? this.activeVehicle.x
      : this.playerX;
    const py = this.pilotingShip
      ? this.pilotingShip.y
      : this.activeVehicle
      ? this.activeVehicle.y
      : this.playerY;
    const pz = this.pilotingShip
      ? this.pilotingShip.z
      : this.activeVehicle
      ? this.activeVehicle.z
      : this.playerZ;
    const rotY = this.pilotingShip
      ? this.pilotingShip.rotY
      : this.activeVehicle
      ? this.activeVehicle.rotY
      : this.playerRotY;

    const totalYaw = rotY + this.cameraYawOffset;

    if (this.cameraMode === 'hood' && this.activeVehicle) {
      const fwdX = Math.sin(rotY);
      const fwdZ = Math.cos(rotY);
      _camDesired.set(px + fwdX * 0.35, py + 1.48, pz + fwdZ * 0.35);
      _camTarget.set(px + fwdX * 26, py + 1.25, pz + fwdZ * 26);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-20 * dt));
      this.camera.lookAt(_camTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72, 6, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const skyLook =
      this.cameraMode === 'sky'
        ? 1.0
        : this.cameraPitchOffset < 0
        ? Math.min(1, -this.cameraPitchOffset / 0.85)
        : 0;

    const baseDist = this.pilotingShip
      ? this.pilotingShip.rig.halfLength * 1.45 + 9
      : this.cameraMode === 'aerial'
      ? 24
      : this.cameraMode === 'sky'
      ? 5.8
      : this.activeVehicle
      ? (this.cameraMode === 'orbit360' ? 10.4 : 9.2)
      : this.cameraMode === 'orbit360' || this.seatedChair
      ? 6.2
      : 5.4;
    const dist = baseDist * this.cameraZoom;
    const baseHeight = this.pilotingShip
      ? this.pilotingShip.rig.deckY + 7.5 + this.cameraPitchOffset * 5.5
      : this.cameraMode === 'aerial'
      ? 19
      : this.cameraMode === 'sky'
      ? 1.1
      : this.activeVehicle
      ? Math.max(0.95, 3.5 + this.cameraPitchOffset * 3.8)
      : Math.max(0.85, 2.2 + this.cameraPitchOffset * 2.1);
    const height = baseHeight * (skyLook > 0.2 ? 1.0 : 0.65 + 0.35 * this.cameraZoom);

    _camDesired.set(
      px - Math.sin(totalYaw) * dist,
      py + height,
      pz - Math.cos(totalYaw) * dist,
    );

    const floorAtCam = this.getFloorHeightForEntity(_camDesired.x, _camDesired.z, _camDesired.y);
    const minCamClear = skyLook > 0.2 ? 0.55 : 0.9;
    if (_camDesired.y < floorAtCam + minCamClear) _camDesired.y = floorAtCam + minCamClear;

    const defaultTargetY =
      py + (this.pilotingShip ? this.pilotingShip.rig.deckY + 1.6 : this.activeVehicle ? 1.25 : this.seatedChair ? 1.15 : 1.45);
    const skyTargetLift = skyLook * 24.0;
    const skyForwardLook = skyLook * 18.0;
    _camTarget.set(
      px + Math.sin(totalYaw) * skyForwardLook,
      defaultTargetY + skyTargetLift,
      pz + Math.cos(totalYaw) * skyForwardLook,
    );

    const dampK = this.isSoftwareGl ? 18 : 9.5;
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-dampK * dt));
    this.camera.lookAt(_camTarget);

    // Dynamic FOV widening with vehicle speed or Sky View
    const speedMag = this.pilotingShip
      ? Math.hypot(this.pilotingShip.vx, this.pilotingShip.vz)
      : this.activeVehicle
      ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz)
      : 0;
    const targetFov =
      this.cameraMode === 'aerial'
        ? 56
        : this.cameraMode === 'sky' || skyLook > 0.35
        ? 70
        : 60 + Math.min(14, speedMag * 0.28);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHudSnapshot(): void {
    const px = this.pilotingShip
      ? this.pilotingShip.x
      : this.activeVehicle
      ? this.activeVehicle.x
      : this.playerX;
    const pz = this.pilotingShip
      ? this.pilotingShip.z
      : this.activeVehicle
      ? this.activeVehicle.z
      : this.playerZ;
    const rotY = this.pilotingShip
      ? this.pilotingShip.rotY
      : this.activeVehicle
      ? this.activeVehicle.rotY
      : this.playerRotY;

    const speedMps = this.pilotingShip
      ? Math.hypot(this.pilotingShip.vx, this.pilotingShip.vz)
      : this.activeVehicle
      ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz)
      : Math.hypot(this.playerVx, this.playerVz);
    const speedKmh = Math.round(speedMps * 3.4);

    let gear = 'N';
    if (this.pilotingShip) {
      const fwdDot =
        this.pilotingShip.vx * Math.sin(rotY) + this.pilotingShip.vz * Math.cos(rotY);
      gear = fwdDot < -0.5 ? 'AST' : speedKmh < 3 ? 'IDLE' : 'CRZ';
    } else if (this.activeVehicle) {
      const fwdDot =
        this.activeVehicle.vx * Math.sin(rotY) + this.activeVehicle.vz * Math.cos(rotY);
      if (fwdDot < -1.5) gear = 'R';
      else if (speedKmh < 4) gear = '1';
      else if (speedKmh < 42) gear = '2';
      else if (speedKmh < 85) gear = '3';
      else if (speedKmh < 135) gear = '4';
      else gear = '5';
    }

    const nearShip =
      !this.boardedShip && !this.pilotingShip
        ? this.findNearestShip(this.activeVehicle?.isBoat ? 6.0 : 5.8)
        : null;
    const nearVeh = !this.activeVehicle && !this.boardedShip && !this.pilotingShip
      ? this.findNearestVehicle(5.8)
      : null;
    let nearMission: MissionDef | null = null;
    if (!this.activeMission && !this.activeVehicle && !this.pilotingShip) {
      for (const m of MISSIONS) {
        if (Math.hypot(px - m.startX, pz - m.startZ) < 4.5) {
          nearMission = m;
          break;
        }
      }
    }

    const nearMissionStartOrNull = nearMission;
    const nearBeggarEntity =
      !this.activeVehicle && !this.boardedShip && !this.pilotingShip && !this.inWater
        ? this.findNearestBeggar(4.2)
        : null;
    const nearShopDef = this.findNearestShop(4.8);
    const nearLiftDef = this.findNearestLift(3.5);

    const minimapEntities: MinimapEntity[] = [];
    // City landmarks: Police Station, Coastal Airport, Roadside Shops, Christmas Trees, Lifts & Street Music
    minimapEntities.push({
      x: POLICE_STATION_POS.x,
      z: POLICE_STATION_POS.z,
      rotY: 0,
      kind: 'police_station',
    });
    minimapEntities.push({
      x: AIRPORT_BOUNDS.runwayX,
      z: (AIRPORT_BOUNDS.minZ + AIRPORT_BOUNDS.maxZ) * 0.5,
      rotY: 0,
      kind: 'airport',
    });
    minimapEntities.push({
      x: VALENTINE_PLAZA_POS.x,
      z: VALENTINE_PLAZA_POS.z,
      rotY: 0,
      kind: 'valentine',
    });
    for (const s of SHOPS) {
      minimapEntities.push({
        x: s.x,
        z: s.z,
        rotY: 0,
        kind: 'shop',
      });
    }
    for (const ct of this.world.christmasTreeLocations) {
      minimapEntities.push({
        x: ct.x,
        z: ct.z,
        rotY: 0,
        kind: 'christmas',
      });
    }
    for (const lift of this.world.elevators) {
      minimapEntities.push({
        x: lift.streetCallX,
        z: lift.streetCallZ,
        rotY: 0,
        kind: 'lift',
      });
    }
    minimapEntities.push({
      x: PLAYER_SHOWROOM_POS.x,
      z: PLAYER_SHOWROOM_POS.z,
      rotY: 0,
      kind: 'showroom',
    });
    minimapEntities.push({
      x: SCHOOL_POS.x,
      z: SCHOOL_POS.z,
      rotY: 0,
      kind: 'school',
    });
    for (const ped of this.pedestrians) {
      if (ped.behavior === 'dead') continue;
      if (ped.behavior === 'calling_police') {
        minimapEntities.push({
          x: ped.x,
          z: ped.z,
          rotY: ped.rotY,
          kind: 'witness',
        });
      } else if (ped.behavior === 'music_sit' && ped.boomboxPos) {
        minimapEntities.push({
          x: ped.boomboxPos.x,
          z: ped.boomboxPos.z,
          rotY: 0,
          kind: 'music',
        });
      } else if (
        ped.behavior === 'job_offer' &&
        ped.jobOffer &&
        !this.activeJob &&
        !this.declinedJobNpcs.has(ped.id)
      ) {
        minimapEntities.push({
          x: ped.x,
          z: ped.z,
          rotY: ped.rotY,
          kind: 'job_npc',
        });
      } else if (ped.gangId === 'player') {
        minimapEntities.push({
          x: ped.x,
          z: ped.z,
          rotY: ped.rotY,
          kind: 'gang_ally',
          gangColor: '#22d3ee',
        });
      } else if (ped.gangId && ped.behavior !== 'gang_flee') {
        minimapEntities.push({
          x: ped.x,
          z: ped.z,
          rotY: ped.rotY,
          kind: 'gang_enemy',
          gangColor: GANG_CONFIG[ped.gangId].colorCss,
        });
      }
    }
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      minimapEntities.push({
        x: v.x,
        z: v.z,
        rotY: v.rotY,
        kind: v.isTank ? 'tank' : v.isHeli ? 'heli' : v.isBoat ? 'boat' : v.isPolice ? 'police' : 'vehicle',
        isChasing: v.chasing,
      });
    }
    for (const ch of this.gangChoppers) {
      if (ch.respawnTimer <= 0) {
        minimapEntities.push({
          x: ch.x,
          z: ch.z,
          rotY: ch.rotY,
          kind: 'gang_heli',
          gangColor: GANG_CONFIG[ch.gangId].colorCss,
        });
      }
    }
    if (this.activeMonster) {
      minimapEntities.push({
        x: this.activeMonster.x,
        z: this.activeMonster.z,
        rotY: this.activeMonster.rotY,
        kind: 'monster',
      });
    }
    for (const s of this.ships) {
      if (s === this.pilotingShip) continue;
      minimapEntities.push({
        x: s.x,
        z: s.z,
        rotY: s.rotY,
        kind: 'ship',
      });
    }
    if (this.airplaneActive) {
      minimapEntities.push({
        x: this.airplanePos.x,
        z: this.airplanePos.z,
        rotY: this.airplaneRotY,
        kind: 'plane',
      });
    }
    minimapEntities.push({
      x: SKY_PLANET_POS.x,
      z: SKY_PLANET_POS.z,
      rotY: 0,
      kind: 'sky_planet',
    });
    if (this.abductionState) {
      minimapEntities.push({
        x: this.abductionState.craftX,
        z: this.abductionState.craftZ,
        rotY: 0,
        kind: 'abductor',
      });
    }
    if (this.ufoActive) {
      minimapEntities.push({
        x: this.ufoPos.x,
        z: this.ufoPos.z,
        rotY: 0,
        kind: 'ufo',
      });
    }
    if (this.activeGunDrop) {
      if (this.activeGunDrop.heliRig.root.visible) {
        minimapEntities.push({
          x: this.activeGunDrop.heliPos.x,
          z: this.activeGunDrop.heliPos.z,
          rotY: 0,
          kind: 'heli',
        });
      }
      if (this.activeGunDrop.crateSpawned) {
        minimapEntities.push({
          x: this.activeGunDrop.dropX,
          z: this.activeGunDrop.dropZ,
          rotY: 0,
          kind: 'drop',
        });
      }
    }
    if (this.activeJob) {
      minimapEntities.push({
        x: this.activeJob.targetX,
        z: this.activeJob.targetZ,
        rotY: 0,
        kind: 'job_target',
      });
    }
    for (const c of this.world.collectibles) {
      if (!c.collected) {
        minimapEntities.push({ x: c.x, z: c.z, rotY: 0, kind: 'collectible' });
      }
    }
    if (this.activeMission) {
      const wp = this.activeMission.def.waypoints[this.activeMission.stepIndex];
      minimapEntities.push({ x: wp.x, z: wp.z, rotY: 0, kind: 'waypoint' });
    } else {
      for (const m of MISSIONS) {
        minimapEntities.push({ x: m.startX, z: m.startZ, rotY: 0, kind: 'mission' });
      }
    }

    const isDrifting =
      Boolean(this.activeVehicle) &&
      (this.keys.has('Space') || this.touchControls.drift) &&
      speedMps > 10;

    const canFishNow = !this.isFishing && Boolean(this.findFishableWaterTarget());
    const activeGunDropHud: ActiveDeliveryOrder | null = this.activeGunDrop
      ? {
          weaponId: this.activeGunDrop.weaponId,
          weaponName: WEAPONS[this.activeGunDrop.weaponId].name,
          stage:
            this.activeGunDrop.stage === 'inbound'
              ? 'inbound'
              : this.activeGunDrop.stage === 'dropping'
              ? 'dropping'
              : 'landed',
          etaSec:
            this.activeGunDrop.stage === 'inbound'
              ? Math.max(0.2, 3.8 - this.activeGunDrop.timer)
              : 0,
        }
      : null;

    this.onHudUpdate({
      cash: Math.round(this.cash),
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      wantedLevel: this.wantedLevel,
      wantedCooldownPct: this.wantedCooldown,
      wantedSecondsLeft: this.wantedLevel > 0 ? Math.ceil(this.wantedPursuitTimer) : 0,
      inVehicle: Boolean(this.activeVehicle),
      inBoat: Boolean(this.activeVehicle?.isBoat),
      inTank: Boolean(this.activeVehicle?.isTank),
      inHeli: Boolean(this.activeVehicle?.isHeli),
      vehicleHp: this.activeVehicle ? Math.max(0, Math.round(this.activeVehicle.hp)) : 100,
      vehicleMaxHp: this.activeVehicle ? this.activeVehicle.maxHp : 100,
      inWater: !this.activeVehicle && !this.boardedShip && !this.pilotingShip && this.inWater,
      onShipDeck: Boolean(this.boardedShip && !this.pilotingShip),
      pilotingShip: Boolean(this.pilotingShip),
      vehicleName: this.pilotingShip
        ? this.pilotingShip.rig.name
        : this.boardedShip
        ? this.boardedShip.rig.name
        : this.activeVehicle
        ? VEHICLE_SPECS[this.activeVehicle.kind].name
        : '',
      speedKmh,
      gear,
      isDrifting,
      nearVehicleName: nearVeh ? VEHICLE_SPECS[nearVeh.kind].name : null,
      nearVehicleIsBoat: Boolean(nearVeh?.isBoat),
      nearShipName: nearShip ? nearShip.rig.name : null,
      nearMissionTitle: nearMissionStartOrNull ? nearMissionStartOrNull.title : null,
      nearBeggar: nearBeggarEntity
        ? { id: nearBeggarEntity.id, grateful: nearBeggarEntity.gratefulTimer > 0 }
        : null,
      nearShop: nearShopDef,
      nearLift: nearLiftDef
        ? { id: nearLiftDef.lift.id, label: nearLiftDef.lift.label, atTop: nearLiftDef.atTop }
        : null,
      ridingLift: Boolean(this.activeLiftRide),
      nearChair: Boolean(this.findNearestChair(2.6)),
      isSitting: Boolean(this.seatedChair),
      nearMusic: this.nearMusic,
      isDancing: this.isDancing && !this.activeVehicle && !this.pilotingShip && !this.inWater,
      playerWooferTrack: this.playerWooferTrack,
      playerWooferTitle: this.playerWooferTrack >= 0 ? STREET_SONGS[this.playerWooferTrack].title : null,
      canFish: canFishNow,
      isFishing: this.isFishing,
      fishingProgress: this.isFishing ? Math.min(1, this.fishingTimer / this.fishingDuration) : 0,
      activeJob: this.activeJob ? { ...this.activeJob } : null,
      boatPassengerCount: this.boatPassengerCount,
      shipPassengerCount: this.shipPassengerCount,
      taxiMode: this.taxiMode,
      taxiPassengerCount: this.taxiPassengerCount,
      isBegging: this.isBegging,
      mayorSupport: Math.round(this.mayorSupport),
      isMayor: this.isMayor,
      mayorSecondsLeft: this.isMayor ? Math.ceil(this.mayorTimeLeft) : 0,
      playerGangCount: this.pedestrians.filter(
        (p) => p.gangId === 'player' && p.behavior !== 'dead',
      ).length,
      nearRecruitNpc: (() => {
        const npc = this.findNearestRecruitNpc(4.2);
        return npc ? { id: npc.id, label: 'Street Citizen' } : null;
      })(),
      nearRivalGang: (() => {
        const g = this.findNearestRivalGang(16);
        return g
          ? { gangId: g.gangId, gangName: g.gangName, count: g.count, colorCss: g.colorCss }
          : null;
      })(),
      activeGangWar: this.activeGangWar
        ? {
            rivalName: this.activeGangWar.rivalName,
            remainingEnemies: this.pedestrians.filter(
              (p) => p.squadId === this.activeGangWar!.squadId && p.behavior !== 'dead',
            ).length,
            totalEnemies: this.activeGangWar.totalEnemies,
          }
        : null,
      nearCampaignNpc: (() => {
        const npc = this.findNearestCampaignNpc(4.2);
        return npc ? { id: npc.id, label: 'Vice Citizen' } : null;
      })(),
      nearJobOffer: this.findNearestJobOfferNpc(4.6)?.jobOffer ?? null,
      nearShowroom: this.isNearShowroom(),
      showroomOpen: this.showroomOpen,
      showroomSlots: this.showroomSlots.map((s): ShowroomSlotItem => ({
        slotIndex: s.slotIndex,
        kind: s.kind,
        name: s.name,
        price: s.price,
        colorHex: s.colorHex,
      })),
      showroomSalesCount: this.showroomSalesCount,
      activeGunDrop: activeGunDropHud,
      ownedHeroPowers: [...this.ownedHeroPowers],
      equippedHeroPower: this.equippedHeroPower,
      isFlyingHero: this.isFlyingHero,
      inSkyPlanet:
        (this.activeVehicle ? this.activeVehicle.y : this.playerY) >= SKY_PLANET_POS.deckY - 4.5 &&
        skyPlanetHeightAt(px, pz) > 0,
      abductionTimerSec: this.abductionState ? 0 : Math.max(0, Math.ceil(60 - this.abductionTimer)),
      district: this.world.getDistrictAt(px, pz, this.activeVehicle ? this.activeVehicle.y : this.playerY),
      currentWeapon: this.currentWeapon,
      ownedWeapons: [...this.ownedWeapons],
      ownedVehicles: [...this.ownedVehicles],
      ownedOutfits: [...this.ownedOutfits],
      currentOutfit: this.currentOutfit,
      timeOfDayPhase: this.timeOfDay,
      clockLabel: this.getClockLabel(),
      activeMission: this.activeMission
        ? {
            id: this.activeMission.def.id,
            title: this.activeMission.def.title,
            objective: this.activeMission.def.waypoints[this.activeMission.stepIndex].label,
            timeLeftSec: Math.max(0, this.activeMission.timeLeftSec),
            stepIndex: this.activeMission.stepIndex + 1,
            totalSteps: this.activeMission.def.waypoints.length,
          }
        : null,
      toast: this.toast,
      stuntBonusText: this.stuntBonusText,
      playerX: px,
      playerZ: pz,
      playerRotY: rotY,
      minimapEntities,
      activeWitnessCount: this.pedestrians.filter((p) => p.behavior === 'calling_police').length,
      activeMonster: this.activeMonster
        ? ({
            name: this.activeMonster.name,
            kind: this.activeMonster.kind,
            hp: Math.max(0, Math.round(this.activeMonster.hp)),
            maxHp: this.activeMonster.maxHp,
            timeLeftSec: Math.max(0, Math.ceil(this.activeMonster.timeLeft)),
          } satisfies ActiveMonsterHud)
        : null,
      schoolGraduates: this.schoolGraduates,
      missionsCompleted: this.missionsCompleted,
      bestDriftCash: this.bestDriftCash,
      wasted: this.wastedTimer > 0,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.textures.dispose();
    this.envTexture?.dispose();
    this.particleSmokeGeo.dispose();
    this.particleSmokeMat.dispose();
    this.particleSparkMat.dispose();
    this.snowGeo?.dispose();
    this.snowMat?.dispose();
    this.shootingStarHeadGeo.dispose();
    this.shootingStarHeadMat.dispose();
    this.tracerMat.dispose();
    for (const s of this.shootingStars) {
      s.line.geometry.dispose();
      (s.line.material as THREE.Material).dispose();
    }
    for (const t of this.tracers) {
      t.line.geometry.dispose();
    }

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
