import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine, STREET_SONGS, type SpatialSourceState } from './audio';
import {
  buildAirplaneMesh,
  buildBeggarPropsMesh,
  buildCharacterMesh,
  buildLargeShipMesh,
  buildBoomboxPropsMesh,
  buildVehicleMesh,
  type AirplaneRig,
  type BoomboxRig,
  type CharacterRig,
  type LargeShipRig,
  type VehicleRig,
} from './models';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import {
  OUTFITS,
  VEHICLE_SPECS,
  WEAPONS,
  WEAPON_ORDER,
  type CameraMode,
  type HudSnapshot,
  type MinimapEntity,
  type MissionDef,
  type OutfitId,
  type RadioStation,
  type SaveData,
  type ShipKind,
  type ShopDef,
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
  PIERS,
  PLAYER_HOME_POS,
  POLICE_STATION_POS,
  ROAD_XS,
  ROAD_ZS,
  SHOPS,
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

interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  isBoat: boolean;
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
  disabledTimer: number;
}

type PedBehavior = 'walk' | 'talk' | 'fight' | 'flee' | 'beg' | 'music_sit' | 'dead';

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
  begProps?: THREE.Group;
  boombox?: BoomboxRig;
  trackIndex?: number;
  songTitle?: string;
  boomboxPos?: { x: number; y: number; z: number };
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
  private ownedOutfits: OutfitId[] = ['vice_coral'];
  private currentOutfit: OutfitId = 'vice_coral';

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
    this.scene.fog = new THREE.FogExp2(0xd97d72, 0.0028);
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.25,
      760,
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

    // 9. Player Character (equipped with personal 3D portable Woofer backpack)
    this.playerRig = buildCharacterMesh(0xf43f5e, 0x1e293b, 0xd49b78, this.textures, true);
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = this.playerRotY;
    this.syncEquippedWeaponMesh();
    this.scene.add(this.playerRig.root);

    // 10. Spawn Signature Hero Vehicles + Traffic + Pedestrians + Large NPC Ships + Flyover Airliner
    this.spawnInitialFleet();
    this.spawnPedestrians();
    this.spawnInitialShips();
    this.initChristmasSnow();
    this.airplaneRig = buildAirplaneMesh();
    this.airplaneRig.root.visible = false;
    this.scene.add(this.airplaneRig.root);

    // 11. Restore Local Save Data & initialize continuous 5m/5m day-night cycle
    this.loadSaveData();
    this.applyPlayerOutfit(this.currentOutfit);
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
      if (Array.isArray(saved.ownedOutfits)) {
        for (const o of saved.ownedOutfits) {
          if (OUTFITS.some((def) => def.id === o) && !this.ownedOutfits.includes(o)) {
            this.ownedOutfits.push(o);
          }
        }
      }
      if (saved.currentOutfit && this.ownedOutfits.includes(saved.currentOutfit)) {
        this.currentOutfit = saved.currentOutfit;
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
    const isBoat = Boolean(VEHICLE_SPECS[kind].isBoat);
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
      hp: kind === 'police' ? 120 : kind === 'suv' ? 130 : 100,
      disabledTimer: 0,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnInitialFleet(): void {
    // 5 total parked stationary cars across the map: 1 Player Home supercar + 3 street cars + 1 VCPD cruiser
    this.spawnVehicle(
      'supercar',
      0xff3b6b,
      PLAYER_HOME_POS.carX,
      PLAYER_HOME_POS.carZ,
      PLAYER_HOME_POS.carRotY,
      false,
    );
    this.spawnVehicle('muscle', 0xf59e0b, 85.2, -24, 0, false);
    this.spawnVehicle('suv', 0x0ea5e9, 85.2, 34, Math.PI, false);
    this.spawnVehicle('coupe', 0x10b981, 28, 20, Math.PI / 2, false);

    // Moored boats & jet skis docked beside all 4 marina piers around the island
    this.spawnVehicle('speedboat', 0x0ea5e9, 150, 19, Math.PI / 2, false);
    this.spawnVehicle('jetski', 0xf43f5e, 142, 5, Math.PI / 2, false);
    this.spawnVehicle('speedboat', 0xf8fafc, 31, 146, 0, false);
    this.spawnVehicle('jetski', 0xfacc15, 17, 140, 0, false);
    this.spawnVehicle('speedboat', 0x10b981, -85, 146, 0, false);
    this.spawnVehicle('jetski', 0xf97316, -99, 140, 0, false);
    this.spawnVehicle('speedboat', 0x38bdf8, -41, -166, Math.PI, false);
    this.spawnVehicle('jetski', 0xec4899, -55, -159, Math.PI, false);

    // 1 Parked Police Cruiser outside VCPD Police Precinct (5th parked car on map)
    this.spawnVehicle('police', 0x111827, POLICE_STATION_POS.x, POLICE_STATION_POS.entranceZ + 3, 0, false);

    // 2 AI Boats cruising around the island coast (outside the West Airport peninsula)
    const patrolBoat1 = this.spawnVehicle('speedboat', 0xfef08a, ISLAND_CENTER_X + 236, ISLAND_CENTER_Z, 0, true);
    patrolBoat1.aiLoopAngle = 0;
    patrolBoat1.aiLoopRadius = 236;
    patrolBoat1.aiLoopDir = 1;

    const patrolBoat2 = this.spawnVehicle('jetski', 0x22d3ee, ISLAND_CENTER_X - 246, ISLAND_CENTER_Z, Math.PI, true);
    patrolBoat2.aiLoopAngle = Math.PI;
    patrolBoat2.aiLoopRadius = 246;
    patrolBoat2.aiLoopDir = -1;

    // Moving traffic along the avenues
    const trafficPalette = [0xe11d48, 0x0284c7, 0xfbbf24, 0x14b8a6, 0x64748b, 0xf97316, 0xe2e8f0];
    const kinds: VehicleKind[] = ['coupe', 'muscle', 'suv', 'supercar'];
    let idx = 0;

    for (const rx of ROAD_XS) {
      for (const dir of [1, -1] as const) {
        const z = dir * (40 + idx * 14) % 130;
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
        dir * 55,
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
      { kind: 'cruise', radius: 264, angle: 0.14, speed: 6.4, dir: 1 },
      { kind: 'yacht', radius: 244, angle: 0.92, speed: 8.6, dir: -1 },
      { kind: 'coastguard', radius: 254, angle: 2.15, speed: 9.2, dir: 1 },
      { kind: 'cargo', radius: 278, angle: 3.1, speed: 5.6, dir: 1 },
      { kind: 'tanker', radius: 296, angle: 4.45, speed: 5.0, dir: -1 },
      { kind: 'trawler', radius: 242, angle: 5.38, speed: 7.2, dir: 1 },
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
      });
    });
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
  ): PedestrianEntity {
    const rig = buildCharacterMesh(shirt, pants, skin, this.textures);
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
    };
    this.pedestrians.push(entity);
    return entity;
  }

  private spawnPedestrians(): void {
    const shirts = [0x38bdf8, 0xf472b6, 0xfacc15, 0x34d399, 0xfb923c, 0xf8fafc, 0xa78bfa, 0x22d3ee];
    const pants = [0x1e293b, 0x334155, 0x475569, 0x0f172a];
    const skins = [0xd49b78, 0x8d5524, 0xf1c27d, 0xc68642];

    // 1. Walking pedestrians along sidewalks & residential streets (14 NPCs)
    for (let i = 0; i < 14; i++) {
      const alongX = i % 3 === 0;
      const rx = alongX
        ? -112 + ((i * 31) % 210)
        : ROAD_XS[i % ROAD_XS.length] + (i % 2 === 0 ? 11.4 : -11.4);
      const rz = alongX
        ? ROAD_ZS[i % ROAD_ZS.length] + (i % 2 === 0 ? 11.4 : -11.4)
        : -112 + ((i * 29) % 210);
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
    const djSpots: Array<{ x: number; z: number; ang: number; trackIndex: number }> = [
      { x: 84.5, z: -24.5, ang: -Math.PI * 0.5, trackIndex: 0 }, // Ocean Drive near Palm Villa
      { x: -12.0, z: 4.0, ang: 0, trackIndex: 1 },              // Midtown Palm Park Christmas Tree Plaza
      { x: 36.5, z: 34.0, ang: -Math.PI * 0.5, trackIndex: 2 },  // Downtown / South Avenue Sidewalk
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
    } else if (e.code === 'KeyG') {
      this.toggleDance();
    } else if (e.code === 'KeyB') {
      this.cyclePlayerWoofer(1);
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
      if (!WEAPONS[this.currentWeapon].automatic) {
        this.fireWeapon();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyJ' || e.code === 'Enter') {
      this.isFiring = false;
    }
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
    if (!this.activeVehicle && !this.pilotingShip) {
      // Rotate player directly by hand drag while keeping camera behind player
      this.playerRotY -= dx * 0.007;
      this.cameraYawOffset = 0;
    } else {
      this.cameraYawOffset -= dx * 0.0065;
    }
    this.cameraPitchOffset = THREE.MathUtils.clamp(this.cameraPitchOffset + dy * 0.0045, 0.08, 0.95);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.camPointerId) return;
    if (this.isDraggingCam && !this.activeVehicle && !this.pilotingShip && e.type === 'pointerup') {
      const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
      if (moved < 6) {
        this.fireWeapon();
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

  public setFiring(active: boolean): void {
    this.audio.unlock();
    this.isFiring = active;
    if (active && !WEAPONS[this.currentWeapon].automatic) {
      this.fireWeapon();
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
      if (m) m.visible = !this.inWater && !this.isDancing && id === this.currentWeapon;
    }
  }

  public toggleDance(): boolean {
    this.audio.unlock();
    if (this.activeVehicle || this.pilotingShip || this.inWater || this.activeLiftRide || this.wastedTimer > 0) {
      this.isDancing = false;
      this.syncEquippedWeaponMesh();
      return false;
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

    // Update Fog seamlessly with horizon
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyHoriz);
      this.scene.fog.density = THREE.MathUtils.lerp(0.0022, 0.0036, nightFactor);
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
    const order: CameraMode[] = ['chase', 'hood', 'aerial'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    return next;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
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
      supercar: 0xf43f5e,
      hypercar: 0x0ea5e9,
      sportbike: 0xf43f5e,
      offroad: 0x10b981,
      muscle: 0xf59e0b,
      police: 0x111827,
      suv: 0x0284c7,
      coupe: 0x10b981,
      speedboat: 0x0ea5e9,
      jetski: 0xf43f5e,
    };
    const isBoat = Boolean(VEHICLE_SPECS[kind].isBoat);
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    let rot = this.activeVehicle ? this.activeVehicle.rotY : this.playerRotY;

    let spawnX = THREE.MathUtils.clamp(
      px + Math.cos(rot) * 4.2,
      ISLAND_CENTER_X - WORLD_PLAY_BOUND + 6,
      ISLAND_CENTER_X + WORLD_PLAY_BOUND - 6,
    );
    let spawnZ = THREE.MathUtils.clamp(
      pz - Math.sin(rot) * 4.2,
      ISLAND_CENTER_Z - WORLD_PLAY_BOUND + 6,
      ISLAND_CENTER_Z + WORLD_PLAY_BOUND - 6,
    );

    if (isBoat) {
      // If player is inland, launch boat right next to the East Vice Marina Pier
      if (islandTerrainHeightAt(spawnX, spawnZ) > WATER_LEVEL - 0.15) {
        spawnX = 152;
        spawnZ = 21;
        rot = Math.PI / 2;
      }
      const v = this.spawnVehicle(kind, colors[kind], spawnX, spawnZ, rot, false);
      this.enterVehicle(v);
      this.showToast(`Launched ${VEHICLE_SPECS[kind].name}`, 'Throttle with W / Joystick · Turn out to Vice Bay', 'neutral', 3.5);
      return;
    }

    // If spawning a land car while out swimming/boating, place it back on Ocean Drive
    if (islandTerrainHeightAt(spawnX, spawnZ) < WATER_LEVEL) {
      spawnX = 96;
      spawnZ = 6;
      rot = Math.PI;
    }

    const v = this.spawnVehicle(kind, colors[kind], spawnX, spawnZ, rot, false);
    this.enterVehicle(v);
    this.showToast(`Delivered ${VEHICLE_SPECS[kind].name}`, 'Hold Space to drift · Shift for turbo boost', 'neutral', 3.5);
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

      // Exit car/boat to driver's left side
      const v = this.activeVehicle;
      v.rig.playerDriverGroup.visible = false;
      this.activeVehicle = null;
      this.playerX = v.x + Math.cos(v.rotY) * (v.isBoat ? 2.4 : 2.1);
      this.playerZ = v.z - Math.sin(v.rotY) * (v.isBoat ? 2.4 : 2.1);
      const groundY = this.world.groundHeightAt(this.playerX, this.playerZ, this.world.ramps);
      this.inWater = groundY < WATER_LEVEL - 0.14;
      this.playerY = this.inWater ? WATER_LEVEL - 0.5 : groundY;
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

    // 5. Check nearby car / boat
    const nearest = this.findNearestVehicle(5.2);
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
    }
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
    for (const lift of this.world.elevators) {
      if (curY >= lift.roofY - 1.8) {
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
    // Hijacking a police car raises wanted level!
    if (v.isPolice && this.wantedLevel < 2) {
      this.raiseWantedLevel(2);
    }
    if (v.hasNpcDriver) {
      v.hasNpcDriver = false;
      v.rig.npcDriverGroup.visible = false;
      if (!v.isBoat && this.pedestrians.length < 40) {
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
    this.isDancing = false;
    this.syncEquippedWeaponMesh();
    v.isTraffic = false;
    v.chasing = false;
    const outfitDef = OUTFITS.find((o) => o.id === this.currentOutfit) ?? OUTFITS[0];
    if (v.rig.playerDriverShirtMat) {
      v.rig.playerDriverShirtMat.color.setHex(outfitDef.shirtHex);
    }
    v.rig.playerDriverGroup.visible = true;
    this.activeVehicle = v;
    this.cameraYawOffset = 0;
    this.playerRig.root.visible = false;
    this.audio.playDoorSlam();
  }

  private findNearestVehicle(maxDist: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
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
    this.persistSaveData();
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
    this.audio.playCashPickup();
    this.spawnParticle(beggar.x, beggar.y + 1.4, beggar.z, 0, 2.2, 0, false);
    this.persistSaveData();
    this.showToast(`Donated $${amount}`, 'Citizen waves gratefully · +5 HP Karma', 'reward', 3.0);
  }

  private raiseWantedLevel(targetLevel: number, refreshTimer = true): void {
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
      const rz = THREE.MathUtils.clamp(pz + (i % 2 === 0 ? 55 : -55), -135, 135);
      const cop = this.spawnVehicle('police', 0x111827, rx, rz, 0, true);
      cop.chasing = true;
      if (Math.hypot(rx - px, rz - pz) < 28) {
        cop.z = THREE.MathUtils.clamp(pz - 70, -135, 135);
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

  private isPointBlocked(x: number, z: number, pad: number): boolean {
    const minX = ISLAND_CENTER_X - WORLD_PLAY_BOUND;
    const maxX = ISLAND_CENTER_X + WORLD_PLAY_BOUND;
    const minZ = ISLAND_CENTER_Z - WORLD_PLAY_BOUND;
    const maxZ = ISLAND_CENTER_Z + WORLD_PLAY_BOUND;
    if (x < minX + pad || x > maxX - pad || z < minZ + pad || z > maxZ - pad) {
      return true;
    }
    for (const b of this.world.buildings) {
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

  // Keep boats off wooden piers and inland city pavement
  private resolveBoatConstraints(v: VehicleEntity): { hit: boolean; nx: number; nz: number } {
    let hit = false;
    let nx = 0;
    let nz = 0;
    const radius = v.kind === 'jetski' ? 0.95 : 1.35;

    // 1. Push boats outside wooden marina pier AABBs
    for (const p of PIERS) {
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
      const dx = v.x - ISLAND_CENTER_X;
      const dz = v.z - ISLAND_CENTER_Z;
      if (Math.abs(dx) > Math.abs(dz)) {
        nx = dx >= 0 ? 1 : -1;
        nz = 0;
      } else {
        nx = 0;
        nz = dz >= 0 ? 1 : -1;
      }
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

    // Spin airport ATC radar dish, pulse runway guide beacons, twinkle Christmas lights & rotate shop props
    this.world.airportRadar.rotation.y += dt * 1.45;
    this.world.airportRunwayLightsMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 4.2) * 0.85;
    for (const prop of this.world.shopDisplayProps) {
      prop.rotation.y += dt * 1.1;
    }
    this.world.christmasLightMats.forEach((mat, idx) => {
      mat.emissiveIntensity = 1.4 + Math.sin(elapsed * 4.2 + idx * 1.55) * 0.9;
    });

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
    this.resolveAllVehicleCollisions();
    this.resolveShipCollisions();
    this.resolveVehicleVsOnFootPlayer(dt);
    this.updatePedestrians(dt);
    this.updateCollectiblesAndMissions(dt, elapsed);
    this.updateWantedSystem(dt);
    this.updateParticles(dt);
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
    this.boardedShip = null;
    this.pilotingShip = null;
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

    // Keep large ship safely out of shallow shore, airport peninsula & island city
    const minBound = ISLAND_CENTER_X - WORLD_PLAY_BOUND + 16;
    const maxBound = ISLAND_CENTER_X + WORLD_PLAY_BOUND - 16;
    s.x = THREE.MathUtils.clamp(s.x, minBound, maxBound);
    s.z = THREE.MathUtils.clamp(s.z, ISLAND_CENTER_Z - WORLD_PLAY_BOUND + 16, ISLAND_CENTER_Z + WORLD_PLAY_BOUND - 16);

    const safeHalf = 178 + s.rig.halfWidth;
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

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = currentlyInWater
      ? sprinting ? 6.6 : 4.4
      : sprinting ? 12.2 : 6.8;

    const joyMag = Math.hypot(this.analogMove.x, this.analogMove.y);
    let targetVx = 0;
    let targetVz = 0;

    // Facing basis from manual player rotation (never altered by joystick)
    const fwdX = Math.sin(this.playerRotY);
    const fwdZ = Math.cos(this.playerRotY);
    const rightX = -Math.cos(this.playerRotY);
    const rightZ = Math.sin(this.playerRotY);

    if (joyMag > 0.08) {
      // Joystick moves strictly forward/backward/left/right relative to player facing
      const moveX = fwdX * this.analogMove.y + rightX * this.analogMove.x;
      const moveZ = fwdZ * this.analogMove.y + rightZ * this.analogMove.x;
      const norm = Math.hypot(moveX, moveZ) || 1;
      const speedScale = Math.min(1, joyMag) * (
        currentlyInWater
          ? (joyMag > 0.88 ? 6.5 : moveSpeed)
          : (joyMag > 0.88 ? 10.6 : moveSpeed)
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

    this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, currentlyInWater ? 7 : 12, dt);
    this.playerVz = THREE.MathUtils.damp(this.playerVz, targetVz, currentlyInWater ? 7 : 12, dt);

    const wantsJump = this.keys.has('Space') || this.touchControls.drift || this.jumpQueued;
    this.jumpQueued = false;

    if (this.isDancing && (currentlyInWater || Math.hypot(targetVx, targetVz) > 0.25 || (wantsJump && this.playerGrounded))) {
      this.isDancing = false;
      this.syncEquippedWeaponMesh();
    }

    if (currentlyInWater) {
      const surfaceY = WATER_LEVEL - 0.52 + waveHeightAt(this.playerX, this.playerZ, elapsed) * 0.65;
      if (wantsJump && this.playerY < surfaceY + 0.35) {
        // Surface hop to climb onto marina piers or shallow beaches
        this.playerVy = 6.8;
      } else {
        const buoy = (surfaceY - this.playerY) * 14;
        this.playerVy = THREE.MathUtils.damp(this.playerVy, buoy, 6.5, dt);
      }
      this.playerGrounded = false;
    } else {
      if (wantsJump && this.playerGrounded) {
        this.playerVy = 9.4;
        this.playerGrounded = false;
      }
      this.playerVy -= 24 * dt;
    }

    this.playerX += this.playerVx * dt;
    this.playerZ += this.playerVz * dt;
    this.playerY += this.playerVy * dt;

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
    }

    // Animate character limbs (swimming strokes in water, dance groove, or walking/aiming on land)
    const speedMag = Math.hypot(this.playerVx, this.playerVz);
    if (currentlyInWater) {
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
          this.punchTimer > 0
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

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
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

    // Steering proportional to speed (boats retain low-speed rudder thrust)
    const speedFactor = v.isBoat
      ? Math.max(0.32, THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 9, 0, 1))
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
      }
      const dot = v.vx * col.nx + v.vz * col.nz;
      if (dot < 0) {
        v.vx -= 1.28 * dot * col.nx;
        v.vz -= 1.28 * dot * col.nz;
        v.vx *= 0.72;
        v.vz *= 0.72;
      }
    }

    // Visual Rig Animation: wheels / propellers, steering, suspension lean / planing pitch
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerInput * 0.42, 12, dt);
    v.rig.frontLeftPivot.rotation.y = v.steerAngle;
    v.rig.frontRightPivot.rotation.y = v.steerAngle;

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

      if (v.disabledTimer > 0) {
        v.disabledTimer -= dt;
        v.vx = THREE.MathUtils.damp(v.vx, 0, 4, dt);
        v.vz = THREE.MathUtils.damp(v.vz, 0, 4, dt);
        v.x += v.vx * dt;
        v.z += v.vz * dt;
        if (Math.random() < 0.35) {
          this.spawnParticle(
            v.x + Math.sin(v.rotY) * 1.4,
            v.y + 0.95,
            v.z + Math.cos(v.rotY) * 1.4,
            (Math.random() - 0.5) * 0.6,
            1.8,
            (Math.random() - 0.5) * 0.6,
            false,
          );
        }
        if (v.disabledTimer <= 0) {
          v.hp = v.isPolice ? 120 : 100;
        }
      }

      // Police flashing siren beacons
      if (v.isPolice && v.rig.sirenRedMat && v.rig.sirenBlueMat) {
        if ((this.wantedLevel > 0 || v.chasing) && v.disabledTimer <= 0) {
          const flash = Math.sin(elapsed * 18) > 0;
          v.rig.sirenRedMat.emissiveIntensity = flash ? 3.2 : 0.25;
          v.rig.sirenBlueMat.emissiveIntensity = flash ? 0.25 : 3.2;
        } else {
          v.rig.sirenRedMat.emissiveIntensity = 0.4;
          v.rig.sirenBlueMat.emissiveIntensity = 0.4;
        }
      }

      if (v.disabledTimer <= 0 && v.isPolice && this.wantedLevel > 0) {
        v.chasing = true;
        const dx = px - v.x;
        const dz = pz - v.z;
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
      } else if (v.disabledTimer <= 0 && v.isBoat && v.isTraffic && v.aiLoopAngle !== undefined) {
        const radius = v.aiLoopRadius ?? 188;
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
      } else if (v.disabledTimer <= 0 && v.isTraffic) {
        v.chasing = false;
        // Check if another car is directly ahead on the lane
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
          if (v.z > 116) v.z = -140;
          if (v.z < -140) v.z = 116;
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
          if (v.x > 116) v.x = -140;
          if (v.x < -140) v.x = 116;
        }
      } else if (v.disabledTimer <= 0) {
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
                        this.raiseWantedLevel(1);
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
      this.resolveVehicleVsBuildings(v);
      if (v.isBoat) {
        const landY = islandTerrainHeightAt(v.x, v.z);
        v.y = landY > WATER_LEVEL - 0.04 ? landY : WATER_LEVEL + waveHeightAt(v.x, v.z, elapsedNow) - 0.08;
      } else {
        v.y = this.world.groundHeightAt(v.x, v.z, this.world.ramps);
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

    const minDist = 1.92; // player 0.65m + vehicle capsule 1.27m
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
          if (vehSpeed > 3.5) {
            this.playerVx = v.vx * 0.75 + nx * 6.5;
            this.playerVz = v.vz * 0.75 + nz * 6.5;
            if (this.hitInvulnTimer <= 0) {
              this.hitInvulnTimer = 0.55;
              this.audio.playCrash(Math.min(1, vehSpeed / 26));
              this.damagePlayer(Math.min(28, 8 + vehSpeed * 0.75));
              if (this.playerGrounded) {
                this.playerVy = 4.2;
                this.playerGrounded = false;
              }
            }
          } else {
            this.playerVx += nx * 12 * dt;
            this.playerVz += nz * 12 * dt;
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

    if (this.isDancing) {
      this.isDancing = false;
      this.syncEquippedWeaponMesh();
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

      // Check building ray hit distance (stepped along ray)
      for (let d = 1; d <= spec.range; d += 1.2) {
        if (this.isPointBlocked(originX + dirX * d, originZ + dirZ * d, 0.1)) {
          hitDist = d;
          break;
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
        }
      }

      // Check street NPCs along ray (skip already-dead NPCs)
      for (const ped of this.pedestrians) {
        if (ped.behavior === 'dead') continue;
        const px = ped.x - originX;
        const pz = ped.z - originZ;
        const proj = px * dirX + pz * dirZ;
        if (proj < 0 || proj > hitDist) continue;
        const perp = Math.abs(px * dirZ - pz * dirX);
        if (perp < 0.72) {
          hitDist = proj;
          hitPed = ped;
          hitVehicle = null;
        }
      }

      const endX = originX + dirX * hitDist;
      const endY = originY + (Math.random() - 0.5) * spec.spread * 2;
      const endZ = originZ + dirZ * hitDist;

      if (this.currentWeapon !== 'fists') {
        const pts = [new THREE.Vector3(originX, originY, originZ), new THREE.Vector3(endX, endY, endZ)];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(geo, this.tracerMat);
        this.scene.add(line);
        this.tracers.push({ line, life: 0, maxLife: 0.11 });
      }

      if (hitPed) {
        this.spawnParticle(endX, endY, endZ, dirX * 2, 1.6, dirZ * 2, true);
        hitPed.hp -= spec.damage;
        hitPed.staggerTimer = 0.4;
        hitPed.x += dirX * 0.45;
        hitPed.z += dirZ * 0.45;
        this.detachPedPartner(hitPed, 'flee');

        if (hitPed.hp <= 0) {
          hitPed.hp = 0;
          hitPed.behavior = 'dead';
          hitPed.deadTimer = 18.0;
          hitPed.rotY = Math.atan2(this.playerX - hitPed.x, this.playerZ - hitPed.z);
          this.cash += 75;
          this.audio.playCashPickup();
          this.persistSaveData();
          this.showToast('NPC Eliminated +$75', 'Police chasing for 20 seconds', 'warning', 2.8);
          this.raiseWantedLevel(Math.max(1, this.wantedLevel), true);
        } else {
          hitPed.behavior = 'flee';
          hitPed.fleeTimer = 5.5;
          hitPed.rotY = Math.atan2(hitPed.x - this.playerX, hitPed.z - this.playerZ);
          this.raiseWantedLevel(Math.max(1, this.wantedLevel), true);
        }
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
        hitVehicle.hp -= spec.damage;
        hitVehicle.vx += dirX * 2.5;
        hitVehicle.vz += dirZ * 2.5;
        if (hitVehicle.isPolice) {
          this.raiseWantedLevel(Math.max(2, this.wantedLevel), true);
        } else {
          this.raiseWantedLevel(Math.max(1, this.wantedLevel), true);
        }

        if (hitVehicle.hp <= 0 && hitVehicle.disabledTimer <= 0) {
          hitVehicle.disabledTimer = 14;
          if (hitVehicle.isPolice) {
            this.cash += 350;
            this.persistSaveData();
            this.showToast('Pursuit Cruiser Disabled +$350', 'Police vehicle immobilized', 'reward', 2.6);
          }
        }
      } else if (hitDist < spec.range) {
        this.spawnParticle(endX, endY, endZ, -dirX * 2, 1.5, -dirZ * 2, true);
      }
    }

    // Scare nearby living pedestrians on gunshot
    if (this.currentWeapon !== 'fists') {
      for (const ped of this.pedestrians) {
        if (ped.behavior === 'dead') continue;
        if (Math.hypot(ped.x - this.playerX, ped.z - this.playerZ) < 28) {
          if (ped.behavior === 'beg' || ped.behavior === 'music_sit') {
            ped.staggerTimer = 1.2;
            continue;
          }
          if (ped.partner) {
            ped.partner.partner = null;
            ped.partner = null;
          }
          ped.behavior = 'flee';
          ped.fleeTimer = 3.5;
          ped.rotY = Math.atan2(ped.x - this.playerX, ped.z - this.playerZ);
        }
      }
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
    if (this.wastedTimer > 0) return;
    this.health = Math.max(0, this.health - amount);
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

  private updatePedestrians(dt: number): void {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const playerSpeed = this.activeVehicle
      ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz)
      : 0;
    const elapsed = this.clock.elapsedTime;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      const distToPlayer = Math.hypot(p.x - px, p.z - pz);

      if (p.behavior === 'dead') {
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
          p.rig.root.rotation.x = 0;
          p.hp = 100;
          if (p.begProps) {
            p.behavior = 'beg';
          } else if (p.boombox) {
            p.behavior = 'music_sit';
          } else {
            p.behavior = 'walk';
            p.behaviorTimer = 10 + Math.random() * 10;
            // Respawn cleanly on a sidewalk away from the player
            const rx = ROAD_XS[i % ROAD_XS.length] + (i % 2 === 0 ? 11.4 : -11.4);
            const rz = -90 + ((i * 27) % 180);
            const col = this.resolveBuildingCollision(rx, rz, 0.8);
            p.x = col.x;
            p.z = col.z;
          }
          p.y = Math.max(0, this.world.groundHeightAt(p.x, p.z, this.world.ramps));
          p.rig.root.position.set(p.x, p.y, p.z);
        }
        continue;
      }

      p.rig.root.rotation.x = THREE.MathUtils.damp(p.rig.root.rotation.x, 0, 12, dt);

      // Scare NPCs if a speeding vehicle rushes right by them
      if (distToPlayer < 8.5 && playerSpeed > 12 && p.behavior !== 'beg' && p.behavior !== 'music_sit') {
        this.detachPedPartner(p, 'flee');
        p.behavior = 'flee';
        p.fleeTimer = 2.8;
        p.rotY = Math.atan2(p.x - px, p.z - pz);
      }

      if (p.staggerTimer > 0) p.staggerTimer -= dt;
      if (p.punchAnim > 0) p.punchAnim -= dt;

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
      } else {
        // Standard walking NPC along sidewalks & parks
        p.x += Math.sin(p.rotY) * p.speed * dt;
        p.z += Math.cos(p.rotY) * p.speed * dt;
        p.walkPhase += dt * p.speed * 3.8;

        p.behaviorTimer -= dt;
        if (p.behaviorTimer <= 0) {
          // Check nearby walking NPC to start talking or fighting randomly
          let paired = false;
          for (let j = i + 1; j < this.pedestrians.length; j++) {
            const other = this.pedestrians[j];
            if (other.behavior !== 'walk' || other.partner) continue;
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
            p.rotY += (Math.random() - 0.5) * 1.1;
            p.behaviorTimer = 4 + Math.random() * 6;
          }
        }
      }

      if (p.z > 134 || p.z < -134 || Math.abs(p.x) > 134) {
        p.rotY += Math.PI;
        p.x = THREE.MathUtils.clamp(p.x, -133, 133);
        p.z = THREE.MathUtils.clamp(p.z, -133, 133);
      }

      const col = this.resolveBuildingCollision(p.x, p.z, 0.55);
      if (col.hit) {
        p.x = col.x;
        p.z = col.z;
        if (p.behavior === 'walk' || p.behavior === 'flee') {
          p.rotY += Math.PI * 0.6;
        }
      }

      p.y = Math.max(0, this.world.groundHeightAt(p.x, p.z, this.world.ramps));

      if (p.behavior === 'walk' || p.behavior === 'flee') {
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
        (p.behavior === 'beg' && p.gratefulTimer <= 0) || p.behavior === 'music_sit' ? -0.34 : 0;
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

    // Gently re-center manual camera drag when driving or captaining
    if (!this.isDraggingCam && (this.activeVehicle || this.pilotingShip)) {
      const speed = this.pilotingShip
        ? Math.hypot(this.pilotingShip.vx, this.pilotingShip.vz)
        : Math.hypot(this.activeVehicle!.vx, this.activeVehicle!.vz);
      if (speed > 2.5) {
        this.cameraYawOffset = THREE.MathUtils.damp(this.cameraYawOffset, 0, 2.2, dt);
      }
    }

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

    const dist = this.pilotingShip
      ? this.pilotingShip.rig.halfLength * 1.45 + 9
      : this.cameraMode === 'aerial'
      ? 24
      : this.activeVehicle
      ? 9.2
      : 5.4;
    const height = this.pilotingShip
      ? this.pilotingShip.rig.deckY + 7.5 + this.cameraPitchOffset * 5.5
      : this.cameraMode === 'aerial'
      ? 19
      : this.activeVehicle
      ? 3.5 + this.cameraPitchOffset * 4.5
      : 2.3 + this.cameraPitchOffset * 2.8;

    _camDesired.set(
      px - Math.sin(totalYaw) * dist,
      py + height,
      pz - Math.cos(totalYaw) * dist,
    );

    const floorAtCam = this.world.groundHeightAt(_camDesired.x, _camDesired.z, this.world.ramps);
    if (_camDesired.y < floorAtCam + 1.1) _camDesired.y = floorAtCam + 1.1;

    _camTarget.set(
      px,
      py + (this.pilotingShip ? this.pilotingShip.rig.deckY + 1.6 : this.activeVehicle ? 1.25 : 1.45),
      pz,
    );

    const dampK = this.isSoftwareGl ? 18 : 9.5;
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-dampK * dt));
    this.camera.lookAt(_camTarget);

    // Dynamic FOV widening with vehicle speed
    const speedMag = this.pilotingShip
      ? Math.hypot(this.pilotingShip.vx, this.pilotingShip.vz)
      : this.activeVehicle
      ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz)
      : 0;
    const targetFov = this.cameraMode === 'aerial' ? 56 : 60 + Math.min(14, speedMag * 0.28);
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
      ? this.findNearestVehicle(5.2)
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
    for (const ped of this.pedestrians) {
      if (ped.behavior === 'music_sit' && ped.boomboxPos) {
        minimapEntities.push({
          x: ped.boomboxPos.x,
          z: ped.boomboxPos.z,
          rotY: 0,
          kind: 'music',
        });
      }
    }
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      minimapEntities.push({
        x: v.x,
        z: v.z,
        rotY: v.rotY,
        kind: v.isBoat ? 'boat' : v.isPolice ? 'police' : 'vehicle',
        isChasing: v.chasing,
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

    this.onHudUpdate({
      cash: Math.round(this.cash),
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      wantedLevel: this.wantedLevel,
      wantedCooldownPct: this.wantedCooldown,
      wantedSecondsLeft: this.wantedLevel > 0 ? Math.ceil(this.wantedPursuitTimer) : 0,
      inVehicle: Boolean(this.activeVehicle),
      inBoat: Boolean(this.activeVehicle?.isBoat),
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
      nearMusic: this.nearMusic,
      isDancing: this.isDancing && !this.activeVehicle && !this.pilotingShip && !this.inWater,
      playerWooferTrack: this.playerWooferTrack,
      playerWooferTitle: this.playerWooferTrack >= 0 ? STREET_SONGS[this.playerWooferTrack].title : null,
      district: this.world.getDistrictAt(px, pz),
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
    this.tracerMat.dispose();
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
