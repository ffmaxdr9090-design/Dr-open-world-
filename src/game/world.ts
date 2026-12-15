import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  buildAirportMesh,
  buildArtDecoBuilding,
  buildBheriyanSkyPlanetMesh,
  buildBriefcaseMesh,
  buildChairMesh,
  buildChristmasTreeMesh,
  buildElevatorMesh,
  buildLanternGarlandsMesh,
  buildPlayerShowroomMesh,
  buildPoliceStationMesh,
  buildResidentialHouse,
  buildRoadsideShopMesh,
  buildSchoolMesh,
  buildSkyscraper,
  buildStuntRamp,
  buildValentinePlazaMesh,
  type ElevatorRig,
  type LanternSpan,
} from './models';
import type { ProceduralTexturePack } from './textures';
import type {
  BuildingCollider,
  ChairDef,
  ChairStyle,
  CollectibleItem,
  MissionDef,
  OuterIslandDef,
  RampCollider,
  ShopDef,
} from './types';

// Grid road centers along X and Z (Expanded 6x6 avenue network -> 25 city blocks)
export const ROAD_XS = [-192, -120, -48, 24, 96, 168];
export const ROAD_ZS = [-192, -120, -48, 24, 96, 168];
export const ROAD_HALF_WIDTH = 9.5;

export const ISLAND_CENTER_X = -12;
export const ISLAND_CENTER_Z = -12;
export const ISLAND_CITY_HALF = 203; // city pad spans [-215..191] on X & Z
export const WATER_LEVEL = -0.35;
export const WORLD_PLAY_BOUND = 640; // expansive bay arena reaching outer islands & coastal hills

export const POLICE_STATION_POS = {
  x: -12,
  z: -84,
  entranceX: -12,
  entranceZ: -64,
};

export const SCHOOL_POS = {
  x: -156,
  z: 132,
  entranceX: -156,
  entranceZ: 116,
};

export const VALENTINE_PLAZA_POS = {
  x: -12,
  z: 187,
};

export const SKY_PLANET_POS = {
  x: 0,
  y: 118,
  z: -20,
  radius: 66,
  deckY: 118.2,
  helipadX: 36,
  helipadZ: -20,
};

export const AIRPORT_BOUNDS = {
  minX: -278,
  maxX: -216,
  minZ: -126,
  maxZ: 108,
  runwayX: -260,
  terminalX: -226,
  terminalZ: -12,
};

export const SHOPS: ShopDef[] = [
  {
    id: 'vice_auto',
    name: 'Vice Auto Showroom',
    category: 'vehicle',
    x: 70,
    z: 50,
    entranceX: 79.2,
    entranceZ: 50,
    rotY: Math.PI / 2,
    accentHex: 0x0ea5e9,
    desc: 'Buy Hypercars, Superbikes & 4x4 Trucks',
  },
  {
    id: 'ammu_vice',
    name: 'Ammu-Vice Armory',
    category: 'weapon',
    x: -22,
    z: 50,
    entranceX: -22,
    entranceZ: 40.8,
    rotY: Math.PI,
    accentHex: 0xf43f5e,
    desc: 'Buy Gold Magnum, Sniper & Minigun',
  },
  {
    id: 'horizon_threads',
    name: 'Horizon Threads Boutique',
    category: 'clothes',
    x: 70,
    z: -74,
    entranceX: 79.2,
    entranceZ: -74,
    rotY: Math.PI / 2,
    accentHex: 0xfacc15,
    desc: 'Buy Luxury Suits, VIP & Tactical Outfits',
  },
];

export const PLAYER_HOME_POS = {
  houseX: 54.5,
  houseZ: -12,
  porchX: 64.2,
  porchZ: -12,
  spawnX: 67.2,
  spawnZ: -12,
  spawnRotY: Math.PI / 2,
  carX: 74.5,
  carZ: -2.2,
  carRotY: Math.PI / 2,
};

export const PLAYER_SHOWROOM_POS = {
  x: 70,
  z: 70,
  entranceX: 79.5,
  entranceZ: 70,
  bays: [
    { x: 71.2, z: 65.2 },
    { x: 71.2, z: 70.0 },
    { x: 71.2, z: 74.8 },
  ],
};

export interface PierDef {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  deckY: number;
}

export const PIERS: PierDef[] = [
  { x: 218, z: 12, halfW: 19, halfD: 3.2, deckY: 0.55 },   // East Beach Pier
  { x: 24, z: 208, halfW: 3.2, halfD: 19, deckY: 0.55 },   // South Bay Marina Pier
  { x: -92, z: 208, halfW: 3.2, halfD: 19, deckY: 0.55 },  // South-West Sunset Pier
  { x: -48, z: -234, halfW: 3.2, halfD: 19, deckY: 0.55 }, // North Harbor Pier
];

export const OUTER_ISLANDS: OuterIslandDef[] = [
  {
    id: 'palm_key',
    name: 'Palm Key Island',
    x: 390,
    z: -310,
    radius: 44,
    peakHeight: 16,
    hasDock: true,
    dockX: 336,
    dockZ: -310,
  },
  {
    id: 'coral_atoll',
    name: 'Coral Atoll Island',
    x: 385,
    z: 325,
    radius: 40,
    peakHeight: 13,
    hasDock: true,
    dockX: 334,
    dockZ: 325,
  },
  {
    id: 'emerald_peak',
    name: 'Emerald Peak Island',
    x: -395,
    z: 335,
    radius: 48,
    peakHeight: 20,
    hasDock: true,
    dockX: -336,
    dockZ: 335,
  },
  {
    id: 'sunset_cay',
    name: 'Sunset Cay Island',
    x: -15,
    z: -445,
    radius: 42,
    peakHeight: 15,
    hasDock: true,
    dockX: -15,
    dockZ: -392,
  },
];

export const OUTER_ISLAND_PIERS: PierDef[] = [
  { x: 346, z: -310, halfW: 11, halfD: 3.0, deckY: 0.55 },
  { x: 344, z: 325, halfW: 11, halfD: 3.0, deckY: 0.55 },
  { x: -346, z: 335, halfW: 11, halfD: 3.0, deckY: 0.55 },
  { x: -15, z: -402, halfW: 3.0, halfD: 11, deckY: 0.55 },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'ocean_sprint',
    title: 'Ocean Drive Time Trial',
    subtitle: 'Blast through 4 coastal checkpoints along Vice Beach.',
    reward: 3500,
    kind: 'time_trial',
    startX: 96,
    startZ: -18,
    timeLimitSec: 55,
    wantedStarsOnStart: 0,
    waypoints: [
      { x: 96, z: 72, label: 'South Beach Pier' },
      { x: 24, z: 96, label: 'Palms Causeway' },
      { x: -48, z: 24, label: 'Downtown Plaza' },
      { x: 96, z: -96, label: 'Starlight Hotel' },
    ],
  },
  {
    id: 'neon_heist',
    title: 'Leonida Vault Getaway',
    subtitle: 'Grab the vault drop downtown and evade a 3-star pursuit.',
    reward: 6500,
    kind: 'heist',
    startX: -48,
    startZ: 24,
    timeLimitSec: 75,
    wantedStarsOnStart: 3,
    waypoints: [
      { x: -120, z: -48, label: 'Vault Drop Alley' },
      { x: 24, z: -120, label: 'North Canal Crossing' },
      { x: 102, z: 18, label: 'Oceanfront Safehouse' },
    ],
  },
  {
    id: 'stunt_run',
    title: 'Boardwalk Stunt Tour',
    subtitle: 'Hit the coastal ramps and clear the promenade checkpoints.',
    reward: 4200,
    kind: 'stunt',
    startX: 24,
    startZ: -48,
    timeLimitSec: 60,
    wantedStarsOnStart: 1,
    waypoints: [
      { x: 122, z: -30, label: 'East Beach Ramp' },
      { x: 122, z: 54, label: 'Dune Pier Jump' },
      { x: -48, z: 96, label: 'Midtown Finish' },
    ],
  },
];

export interface ElevatorDef {
  id: string;
  label: string;
  buildingId: string;
  roofX: number;
  roofZ: number;
  roofHalfW: number;
  roofHalfD: number;
  roofY: number;
  shaftX: number;
  shaftZ: number;
  streetCallX: number;
  streetCallZ: number;
  roofCallX: number;
  roofCallZ: number;
  cabY: number;
  rig: ElevatorRig;
}

export interface WorldBuildResult {
  worldGroup: THREE.Group;
  buildings: BuildingCollider[];
  ramps: RampCollider[];
  collectibles: CollectibleItem[];
  collectibleMeshes: Map<string, THREE.Group>;
  missionBeacons: Map<string, THREE.Group>;
  oceanMaterial: THREE.MeshPhysicalMaterial;
  oceanUniforms: {
    uTime: { value: number };
    uNightFactor: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uMoonDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
  };
  skyDome: THREE.Mesh;
  skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uMoonDir: { value: THREE.Vector3 };
    uNightFactor: { value: number };
    uTime: { value: number };
  };
  buildingNightMaterials: THREE.MeshStandardMaterial[];
  streetLampMat: THREE.MeshStandardMaterial;
  streetLampGlowMat: THREE.MeshBasicMaterial;
  christmasLightMats: THREE.MeshStandardMaterial[];
  lanternGlowMats: THREE.MeshStandardMaterial[];
  christmasTreeLocations: Array<{ x: number; z: number }>;
  chairs: ChairDef[];
  valentineFloatingHeart: THREE.Group;
  elevators: ElevatorDef[];
  airportRadar: THREE.Group;
  airportRunwayLightsMat: THREE.MeshStandardMaterial;
  shopDisplayProps: THREE.Group[];
  showroomStatusMat: THREE.MeshStandardMaterial;
  skyPlanetOrbitRing: THREE.Mesh;
  groundHeightAt: (x: number, z: number, ramps: RampCollider[]) => number;
  getDistrictAt: (x: number, z: number, y?: number) => string;
}

export function skyPlanetHeightAt(x: number, z: number): number {
  const d = Math.hypot(x - SKY_PLANET_POS.x, z - SKY_PLANET_POS.z);
  return d <= SKY_PLANET_POS.radius ? SKY_PLANET_POS.deckY : -999;
}

export function waveHeightAt(x: number, z: number, time: number): number {
  return (
    Math.sin(x * 0.08 + time * 1.8) * 0.14 +
    Math.cos(z * 0.06 + time * 1.4) * 0.11 +
    Math.sin(x * 0.14 + z * 0.11 + time * 2.3) * 0.065 +
    Math.cos(-x * 0.19 + z * 0.17 + time * 2.9) * 0.04
  );
}

export function getDistrictAt(x: number, z: number, y = 0): string {
  if (y > 95 && Math.hypot(x - SKY_PLANET_POS.x, z - SKY_PLANET_POS.z) <= SKY_PLANET_POS.radius + 14) {
    return 'Bheriyan City · Sky Planet';
  }
  for (const isl of OUTER_ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) <= isl.radius + 16) return isl.name;
  }
  if (Math.hypot(x - VALENTINE_PLAZA_POS.x, z - VALENTINE_PLAZA_POS.z) < 16) return 'Valentine Heart Plaza';
  if (Math.hypot(x - SCHOOL_POS.x, z - SCHOOL_POS.z) < 24) return 'Vice School Campus';
  if (x < -215 && x >= -282 && z >= -130 && z <= 112) return 'Vice Intl Airport';
  const dx = Math.abs(x - ISLAND_CENTER_X);
  const dz = Math.abs(z - ISLAND_CENTER_Z);
  if (dx > ISLAND_CITY_HALF + 22 || dz > ISLAND_CITY_HALF + 22) return 'Vice Bay Open Water';
  if (dx > ISLAND_CITY_HALF || dz > ISLAND_CITY_HALF) return 'Vice Coast Beaches';
  if (x >= -34 && x <= 10 && z >= -106 && z <= -62) return 'VCPD Police Precinct';
  if (x >= 36 && x <= 84 && z >= -36 && z <= 12) return 'Your Home · Palm Villa';
  if (x > 108) return 'Sunset Gold Coast';
  if (x < -126 && z < -120) return 'Skulls North Harbor';
  if (z < -126 && x >= -126) return 'Yakuza Neon District';
  if (x > 58) return 'Ocean View Villas';
  if (x > -18 && z > -80 && z < 80) return 'Midtown Palms';
  if (x <= -18 && z <= 14) return 'Downtown Financial';
  return 'Vice Suburban Heights';
}

export function islandTerrainHeightAt(x: number, z: number): number {
  const dx = Math.max(0, Math.abs(x - ISLAND_CENTER_X) - ISLAND_CITY_HALF);
  const dz = Math.max(0, Math.abs(z - ISLAND_CENTER_Z) - ISLAND_CITY_HALF);
  let edgeDist = Math.hypot(dx, dz);

  // Airport peninsula flat tarmac along West Coast
  const airDx =
    x < AIRPORT_BOUNDS.minX
      ? AIRPORT_BOUNDS.minX - x
      : x > AIRPORT_BOUNDS.maxX
      ? x - AIRPORT_BOUNDS.maxX
      : 0;
  const airDz =
    z < AIRPORT_BOUNDS.minZ
      ? AIRPORT_BOUNDS.minZ - z
      : z > AIRPORT_BOUNDS.maxZ
      ? z - AIRPORT_BOUNDS.maxZ
      : 0;
  const airDist = Math.hypot(airDx, airDz);
  edgeDist = Math.min(edgeDist, airDist);

  let mainY: number;
  if (edgeDist <= 0.001) {
    mainY = 0.02;
  } else {
    const t = Math.min(1, edgeDist / 38);
    mainY = THREE.MathUtils.lerp(0.02, -1.65, t);
  }

  // Outer Scenic Islands (sandy beach apron + lush green hill peak)
  for (const isl of OUTER_ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.radius + 18) {
      const beachEdge = isl.radius;
      const hillRadius = isl.radius * 0.72;
      if (d <= hillRadius) {
        const u = 1 - d / hillRadius;
        const hill = Math.pow(u, 1.45) * isl.peakHeight + Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.65;
        const islY = 0.55 + Math.max(0, hill);
        if (islY > mainY) mainY = islY;
      } else if (d <= beachEdge) {
        const t = (d - hillRadius) / (beachEdge - hillRadius);
        const islY = THREE.MathUtils.lerp(0.55, 0.0, t);
        if (islY > mainY) mainY = islY;
      } else {
        const t = (d - beachEdge) / 18;
        const islY = THREE.MathUtils.lerp(0.0, -1.65, t);
        if (islY > mainY) mainY = islY;
      }
    }
  }

  return mainY;
}

export function groundHeightAt(x: number, z: number, ramps: RampCollider[]): number {
  let baseY = islandTerrainHeightAt(x, z);

  // Wooden marina piers (mainland + outer islands) above water
  for (const p of PIERS) {
    if (Math.abs(x - p.x) <= p.halfW && Math.abs(z - p.z) <= p.halfD) {
      if (p.deckY > baseY) baseY = p.deckY;
    }
  }
  for (const p of OUTER_ISLAND_PIERS) {
    if (Math.abs(x - p.x) <= p.halfW && Math.abs(z - p.z) <= p.halfD) {
      if (p.deckY > baseY) baseY = p.deckY;
    }
  }

  for (const r of ramps) {
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.rotationY);
    const sin = Math.sin(-r.rotationY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= r.width * 0.5 && Math.abs(lz) <= r.length * 0.5) {
      const progress = (lz + r.length * 0.5) / r.length;
      const rampY = progress * r.height;
      if (rampY > baseY) baseY = rampY;
    }
  }
  return baseY;
}

function isOnRoad(x: number, z: number): boolean {
  for (const rx of ROAD_XS) {
    if (Math.abs(x - rx) <= ROAD_HALF_WIDTH + 3.5) return true;
  }
  for (const rz of ROAD_ZS) {
    if (Math.abs(z - rz) <= ROAD_HALF_WIDTH + 3.5) return true;
  }
  return false;
}

export function buildViceWorld(textures: ProceduralTexturePack): WorldBuildResult {
  const worldGroup = new THREE.Group();
  const buildings: BuildingCollider[] = [];
  const ramps: RampCollider[] = [];
  const buildingNightMaterials: THREE.MeshStandardMaterial[] = [];

  // 0. Atmospheric Sky Dome (Rayleigh horizon gradient, sun, luminous moon, clouds & crisp stars)
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x3a6ea5) },
    uHorizonColor: { value: new THREE.Color(0xe8997b) },
    uSunColor: { value: new THREE.Color(0xffe1a8) },
    uSunDir: { value: new THREE.Vector3(0.6, 0.35, -0.7).normalize() },
    uMoonDir: { value: new THREE.Vector3(-0.6, 0.42, 0.55).normalize() },
    uNightFactor: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1350, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uMoonDir;
        uniform float uNightFactor;
        uniform float uTime;
        varying vec3 vLocalDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float hash31(vec3 p) {
          p = fract(p * vec3(443.897, 441.423, 437.195));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));

          // Solar disc and atmospheric scatter halo (day & sunset)
          float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
          float sunHalo = pow(sunDot, 10.0) * 0.45 + pow(sunDot, 72.0) * 0.8;
          float sunDisc = smoothstep(0.9985, 0.9994, sunDot);
          col += uSunColor * (sunHalo + sunDisc * 1.45) * (1.0 - smoothstep(0.15, 0.65, uNightFactor));

          // Luminous Moon with subtle lunar maria craters and silver-blue corona
          vec3 mDir = normalize(uMoonDir);
          float moonDot = max(0.0, dot(dir, mDir));
          float moonVisible = smoothstep(0.08, 0.48, uNightFactor) * smoothstep(-0.02, 0.08, dir.y);
          float moonCorona = pow(moonDot, 14.0) * 0.24 + pow(moonDot, 110.0) * 0.65;
          float moonDisc = smoothstep(0.9981, 0.9988, moonDot);
          float craterNoise = noise2(dir.xy * 110.0 + dir.zz * 75.0);
          vec3 moonSurface = mix(vec3(0.76, 0.84, 0.96), vec3(0.98, 0.99, 1.0), smoothstep(0.32, 0.72, craterNoise));
          col += vec3(0.68, 0.82, 1.0) * moonCorona * moonVisible;
          col = mix(col, moonSurface * 1.15, moonDisc * moonVisible);

          // Soft drifting coastal clouds above horizon
          if (dir.y > 0.04) {
            vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.6 + vec2(uTime * 0.008, uTime * 0.004);
            float c = noise2(cloudUv) * 0.6 + noise2(cloudUv * 2.3) * 0.4;
            float cloudMask = smoothstep(0.55, 0.85, c) * smoothstep(0.04, 0.25, dir.y);
            vec3 cloudCol = mix(uHorizonColor * 1.18, vec3(1.0, 0.96, 0.92), 0.55) * (1.0 - uNightFactor * 0.76);
            col = mix(col, cloudCol, cloudMask * 0.42);
          }

          // Multi-layer crisp twinkling stars across the night sky
          float starVis = smoothstep(0.12, 0.55, uNightFactor) * smoothstep(0.02, 0.2, dir.y);
          if (starVis > 0.01) {
            vec3 cellA = dir * 135.0;
            vec3 idA = floor(cellA);
            vec3 fA = fract(cellA) - 0.5;
            float rA = hash31(idA);
            if (rA > 0.962) {
              float d = length(fA);
              float core = smoothstep(0.28, 0.02, d);
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.6 + rA * 90.0);
              vec3 starTint = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.94, 0.82), fract(rA * 17.0));
              col += starTint * core * twinkle * starVis * 1.35;
            }

            vec3 cellB = dir * 230.0;
            vec3 idB = floor(cellB);
            vec3 fB = fract(cellB) - 0.5;
            float rB = hash31(idB);
            if (rB > 0.972) {
              float d = length(fB);
              float core = smoothstep(0.24, 0.02, d);
              float twinkle = 0.55 + 0.45 * sin(uTime * 3.4 + rB * 120.0);
              col += vec3(0.85, 0.92, 1.0) * core * twinkle * starVis * 0.85;
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  worldGroup.add(skyDome);

  // 1. 360-degree Sandy Island Base sloping smoothly into surrounding ocean on ALL 4 sides
  const islandGeo = new THREE.PlaneGeometry(510, 510, 68, 68);
  islandGeo.rotateX(-Math.PI / 2);
  const posAttr = islandGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i) + ISLAND_CENTER_X;
    const vz = posAttr.getZ(i) + ISLAND_CENTER_Z;
    posAttr.setY(i, islandTerrainHeightAt(vx, vz));
  }
  islandGeo.computeVertexNormals();
  const islandBeachMesh = new THREE.Mesh(
    islandGeo,
    new THREE.MeshStandardMaterial({
      map: textures.sand,
      normalMap: textures.sandNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  islandBeachMesh.position.set(ISLAND_CENTER_X, 0, ISLAND_CENTER_Z);
  islandBeachMesh.receiveShadow = true;
  worldGroup.add(islandBeachMesh);

  // 2. City Concrete / Sidewalk Pad covering downtown & Ocean Drive blocks
  const cityPad = new THREE.Mesh(
    new THREE.PlaneGeometry(ISLAND_CITY_HALF * 2, ISLAND_CITY_HALF * 2),
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      roughness: 0.85,
      metalness: 0.05,
    }),
  );
  cityPad.rotation.x = -Math.PI / 2;
  cityPad.position.set(ISLAND_CENTER_X, 0.03, ISLAND_CENTER_Z);
  cityPad.receiveShadow = true;
  worldGroup.add(cityPad);

  // 3. Surrounding 360-degree Realistic PBR Ocean (Analytical Wave Normals, Fresnel Sky, Surf Foam & Specular Glitter)
  const oceanUniforms = {
    uTime: { value: 0 },
    uNightFactor: { value: 0 },
    uSunDir: skyUniforms.uSunDir,
    uMoonDir: skyUniforms.uMoonDir,
    uSunColor: skyUniforms.uSunColor,
    uHorizonColor: skyUniforms.uHorizonColor,
  };
  const oceanGeo = new THREE.PlaneGeometry(3200, 3200, 128, 128);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0b6e82,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.08,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.85,
  });
  oceanMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.uniforms.uNightFactor = oceanUniforms.uNightFactor;
    shader.uniforms.uSunDir = oceanUniforms.uSunDir;
    shader.uniforms.uMoonDir = oceanUniforms.uMoonDir;
    shader.uniforms.uSunColor = oceanUniforms.uSunColor;
    shader.uniforms.uHorizonColor = oceanUniforms.uHorizonColor;

    shader.vertexShader =
      `uniform float uTime;
       varying vec2 vWorldXZ;
       varying vec3 vOceanWorldPos;
       varying vec3 vWaveNorm;
       varying float vWaveCrest;
      ` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           float wx = position.x - 12.0;
           float wz = position.z - 12.0;
           float ph1 = wx * 0.08 + uTime * 1.8;
           float ph2 = wz * 0.06 + uTime * 1.4;
           float ph3 = wx * 0.14 + wz * 0.11 + uTime * 2.3;
           float ph4 = -wx * 0.19 + wz * 0.17 + uTime * 2.9;
           float dhdx = 0.08 * 0.14 * cos(ph1) + 0.14 * 0.065 * cos(ph3) + 0.19 * 0.04 * sin(ph4);
           float dhdz = -0.06 * 0.11 * sin(ph2) + 0.11 * 0.065 * cos(ph3) - 0.17 * 0.04 * sin(ph4);
           objectNormal = normalize(vec3(-dhdx * 1.45, 1.0, -dhdz * 1.45));
           vWaveNorm = objectNormal;
          `,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float wave = sin(ph1) * 0.14 + cos(ph2) * 0.11 + sin(ph3) * 0.065 + cos(ph4) * 0.04;
           transformed.y += wave;
           vWaveCrest = smoothstep(0.14, 0.34, wave);
           vec4 wPos = modelMatrix * vec4(transformed, 1.0);
           vWorldXZ = wPos.xz;
           vOceanWorldPos = wPos.xyz;
          `,
        );

    shader.fragmentShader =
      `uniform float uTime;
       uniform float uNightFactor;
       uniform vec3 uSunDir;
       uniform vec3 uMoonDir;
       uniform vec3 uSunColor;
       uniform vec3 uHorizonColor;
       varying vec2 vWorldXZ;
       varying vec3 vOceanWorldPos;
       varying vec3 vWaveNorm;
       varying float vWaveCrest;
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float dx = max(0.0, abs(vWorldXZ.x + 12.0) - 203.0);
           float dz = max(0.0, abs(vWorldXZ.y + 12.0) - 203.0);
           float edgeDist = length(vec2(dx, dz));

           // Deep pelagic blue-teal far offshore vs vivid shallow turquoise near beaches
           float deepMix = smoothstep(26.0, 110.0, edgeDist);
           vec3 deepWater = mix(vec3(0.02, 0.19, 0.32), vec3(0.01, 0.05, 0.12), uNightFactor);
           diffuseColor.rgb = mix(diffuseColor.rgb, deepWater, deepMix * 0.78);

           float shallowMix = 1.0 - smoothstep(6.0, 28.0, edgeDist);
           vec3 shallowCol = mix(vec3(0.1, 0.68, 0.72), vec3(0.04, 0.24, 0.34), uNightFactor);
           diffuseColor.rgb = mix(diffuseColor.rgb, shallowCol, shallowMix * 0.76);

           // Grazing Fresnel reflection of sky & sunset/moon horizon
           vec3 oceanViewDir = normalize(cameraPosition - vOceanWorldPos);
           float fresnel = pow(1.0 - max(dot(oceanViewDir, normalize(vWaveNorm)), 0.0), 3.4);
           diffuseColor.rgb = mix(diffuseColor.rgb, uHorizonColor * mix(0.88, 0.55, uNightFactor), fresnel * 0.52);

           // Shoreline breaking surf bands + subtle offshore wave-crest whitecaps
           float surfBand = smoothstep(5.5, 8.2, edgeDist) * (1.0 - smoothstep(8.2, 14.5, edgeDist));
           float surfWave = 0.5 + 0.5 * sin(edgeDist * 1.4 - uTime * 2.8 + sin(vWorldXZ.x * 0.15 + vWorldXZ.y * 0.15));
           float shoreFoam = surfBand * smoothstep(0.42, 0.85, surfWave) * (1.0 - uNightFactor * 0.4);
           float crestFoam = vWaveCrest * 0.14 * (1.0 - uNightFactor * 0.55);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.0), clamp(shoreFoam * 0.78 + crestFoam, 0.0, 0.85));
          `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           // Crisp micro-rippled solar / lunar glitter path across moving ocean waves
           float microX = sin(vWorldXZ.x * 1.9 + uTime * 3.1) * cos(vWorldXZ.y * 1.7 - uTime * 2.4) * 0.14;
           float microZ = cos(vWorldXZ.y * 2.2 + uTime * 2.8) * sin(vWorldXZ.x * 1.5 + uTime * 2.1) * 0.14;
           vec3 glitterNorm = normalize(vWaveNorm + vec3(microX, 0.0, microZ));
           vec3 vDir = normalize(cameraPosition - vOceanWorldPos);
           vec3 activeSkyLight = uNightFactor > 0.45 ? normalize(uMoonDir) : normalize(uSunDir);
           vec3 reflDir = reflect(-activeSkyLight, glitterNorm);
           float specGlint = pow(max(dot(vDir, reflDir), 0.0), 96.0);
           vec3 glintColor = uNightFactor > 0.45 ? vec3(0.72, 0.85, 1.0) * 0.95 : uSunColor * 1.35;
           totalEmissiveRadiance += glintColor * specGlint * 0.85;
          `,
        );
  };
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.set(ISLAND_CENTER_X, WATER_LEVEL, ISLAND_CENTER_Z);
  oceanMesh.receiveShadow = true;
  worldGroup.add(oceanMesh);

  // 4. Four Mainland Wooden Marina Piers + Outer Island Docks extending into the surrounding water
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.88, metalness: 0.04 });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92, metalness: 0.02 });
  for (const p of [...PIERS, ...OUTER_ISLAND_PIERS]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(p.halfW * 2, 0.24, p.halfD * 2), woodMat);
    deck.position.set(p.x, p.deckY - 0.12, p.z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    worldGroup.add(deck);

    // Support pilings along the edges
    const isHorizontal = p.halfW > p.halfD;
    const span = isHorizontal ? p.halfW : p.halfD;
    for (let s = -span + 3; s <= span - 1; s += 7) {
      for (const side of [-1, 1]) {
        const px = isHorizontal ? p.x + s : p.x + side * (p.halfW - 0.3);
        const pz = isHorizontal ? p.z + side * (p.halfD - 0.3) : p.z + s;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.6, 8), pilingMat);
        post.position.set(px, -0.35, pz);
        post.castShadow = true;
        worldGroup.add(post);
      }
    }
  }

  // 4B. Four Outer Tropical Islands & 360-degree Coastal Hills + Snow-Capped Mountains (Himal)
  const islandTerrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
  });
  const cSand = new THREE.Color(0xe6cf9a);
  const cGrass = new THREE.Color(0x2f7d44);
  const cRock = new THREE.Color(0x5b6472);
  const cSnow = new THREE.Color(0xf8fafc);

  for (const isl of OUTER_ISLANDS) {
    const span = (isl.radius + 18) * 2;
    const islGeo = new THREE.PlaneGeometry(span, span, 28, 28);
    islGeo.rotateX(-Math.PI / 2);
    const pos = islGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + isl.x;
      const wz = pos.getZ(i) + isl.z;
      const y = islandTerrainHeightAt(wx, wz);
      pos.setY(i, y);
      if (y < 0.75) {
        tmpCol.copy(cSand);
      } else if (y < isl.peakHeight * 0.65) {
        tmpCol.copy(cSand).lerp(cGrass, Math.min(1, (y - 0.75) / 2.2));
      } else {
        tmpCol.copy(cGrass).lerp(cRock, Math.min(0.65, (y - isl.peakHeight * 0.65) / 5.5));
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    islGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    islGeo.computeVertexNormals();
    const islMesh = new THREE.Mesh(islGeo, islandTerrainMat);
    islMesh.position.set(isl.x, 0, isl.z);
    islMesh.receiveShadow = true;
    islMesh.castShadow = true;
    worldGroup.add(islMesh);

    // Dock lantern post so island piers glow visibly across the bay at night
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.6, 8), pilingMat);
    lampPost.position.set(isl.dockX, 2.2, isl.dockZ);
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.2,
      }),
    );
    lampBulb.position.set(isl.dockX, 4.1, isl.dockZ);
    worldGroup.add(lampPost, lampBulb);
  }

  // Surrounding Coastal Hills & Snow-Capped Mountains forming a 360-degree scenic horizon ring
  const mountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.03,
    flatShading: true,
  });
  const mtnParts: THREE.BufferGeometry[] = [];
  const addMountainPeak = (mx: number, mz: number, baseR: number, height: number, snowStartRatio: number, segs: number, rotY: number) => {
    const cone = new THREE.ConeGeometry(baseR, height, segs, 4);
    cone.translate(0, height * 0.5, 0);
    const pAttr = cone.attributes.position;
    const cols = new Float32Array(pAttr.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pAttr.count; i++) {
      const vx = pAttr.getX(i);
      const vy = pAttr.getY(i);
      const vz = pAttr.getZ(i);
      const hNorm = Math.max(0, Math.min(1, vy / height));
      // Organic rocky ridge jitter away from apex and base
      const ridge = hNorm > 0.08 && hNorm < 0.94 ? 1 + Math.sin(vx * 0.11 + vz * 0.09 + mx) * 0.16 : 1;
      pAttr.setXYZ(i, vx * ridge, vy, vz * ridge);

      if (hNorm < 0.28) {
        tmp.copy(cGrass).lerp(cRock, hNorm / 0.28 * 0.45);
      } else if (hNorm < snowStartRatio) {
        const t = (hNorm - 0.28) / Math.max(0.05, snowStartRatio - 0.28);
        tmp.copy(cGrass).lerp(cRock, 0.45 + t * 0.55);
      } else {
        const t = Math.min(1, (hNorm - snowStartRatio) / 0.12);
        tmp.copy(cRock).lerp(cSnow, t);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    cone.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    cone.rotateY(rotY);
    cone.translate(mx, WATER_LEVEL - 2.0, mz);
    cone.computeVertexNormals();
    mtnParts.push(cone);
  };

  // Ring 1: Rolling Emerald Coastal Hills (r = 580..650m)
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2 + 0.15;
    const r = 585 + (i % 3) * 28;
    const mx = ISLAND_CENTER_X + Math.cos(ang) * r;
    const mz = ISLAND_CENTER_Z + Math.sin(ang) * r;
    const h = 42 + (i % 4) * 12;
    const rad = 72 + (i % 3) * 16;
    addMountainPeak(mx, mz, rad, h, 1.15, 7, ang);
  }
  // Ring 2: Towering Snow-Capped Himalayan Peaks (r = 690..820m)
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const r = 695 + (i % 4) * 38;
    const mx = ISLAND_CENTER_X + Math.cos(ang) * r;
    const mz = ISLAND_CENTER_Z + Math.sin(ang) * r;
    const h = 110 + (i % 5) * 24;
    const rad = 96 + (i % 3) * 24;
    addMountainPeak(mx, mz, rad, h, 0.58 + (i % 3) * 0.05, 8, ang * 1.7);
  }
  if (mtnParts.length > 0) {
    const mergedMtns = mergeGeometries(mtnParts);
    const mtnMesh = new THREE.Mesh(mergedMtns, mountainMat);
    mtnMesh.receiveShadow = true;
    worldGroup.add(mtnMesh);
  }

  // 5. Road Network + Lane Markings
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.84,
    metalness: 0.08,
  });
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const whiteLineMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roadSpan = 402;
  for (const rx of ROAD_XS) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, roadSpan), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(rx, 0.055, ISLAND_CENTER_Z);
    road.receiveShadow = true;
    worldGroup.add(road);
  }
  for (const rz of ROAD_ZS) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(roadSpan, ROAD_HALF_WIDTH * 2), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(ISLAND_CENTER_X, 0.06, rz);
    road.receiveShadow = true;
    worldGroup.add(road);
  }
  // Airport road connectors extending west from city avenues (z = -48 & z = 24) straight into tarmac
  for (const rz of [-48, 24]) {
    const conn = new THREE.Mesh(new THREE.PlaneGeometry(28, ROAD_HALF_WIDTH * 2), roadMat);
    conn.rotation.x = -Math.PI / 2;
    conn.position.set(-206, 0.062, rz);
    conn.receiveShadow = true;
    worldGroup.add(conn);
  }

  // Instanced dashed lane dividers
  const dashGeos: THREE.BufferGeometry[] = [];
  const dashGeoBase = new THREE.PlaneGeometry(0.32, 4.2);
  dashGeoBase.rotateX(-Math.PI / 2);
  for (const rx of ROAD_XS) {
    for (let z = -206; z <= 182; z += 11) {
      if (ROAD_ZS.some((rz) => Math.abs(z - rz) < ROAD_HALF_WIDTH + 2)) continue;
      const g = dashGeoBase.clone();
      g.translate(rx, 0.085, z);
      dashGeos.push(g);
    }
  }
  const dashGeoBaseH = new THREE.PlaneGeometry(4.2, 0.32);
  dashGeoBaseH.rotateX(-Math.PI / 2);
  for (const rz of ROAD_ZS) {
    for (let x = -206; x <= 182; x += 11) {
      if (ROAD_XS.some((rx) => Math.abs(x - rx) < ROAD_HALF_WIDTH + 2)) continue;
      const g = dashGeoBaseH.clone();
      g.translate(x, 0.085, rz);
      dashGeos.push(g);
    }
  }
  if (dashGeos.length > 0) {
    const mergedDashes = mergeGeometries(dashGeos);
    const dashMesh = new THREE.Mesh(mergedDashes, lineMat);
    dashMesh.receiveShadow = true;
    worldGroup.add(dashMesh);
  }

  // Crosswalk stripes at intersections
  const crossGeos: THREE.BufferGeometry[] = [];
  const stripeGeo = new THREE.PlaneGeometry(0.85, 3.2);
  stripeGeo.rotateX(-Math.PI / 2);
  for (const rx of ROAD_XS) {
    for (const rz of ROAD_ZS) {
      for (let off = -6; off <= 6; off += 2.4) {
        const g1 = stripeGeo.clone();
        g1.translate(rx + off, 0.085, rz + ROAD_HALF_WIDTH + 1.6);
        crossGeos.push(g1);
        const g2 = stripeGeo.clone();
        g2.translate(rx + off, 0.085, rz - ROAD_HALF_WIDTH - 1.6);
        crossGeos.push(g2);
      }
    }
  }
  if (crossGeos.length > 0) {
    const mergedCross = mergeGeometries(crossGeos);
    worldGroup.add(new THREE.Mesh(mergedCross, whiteLineMat));
  }

  // 6. City Blocks: Expanded 5x5 Grid with Downtown Skyscrapers, Midtown Park, Player Villa, Police HQ, School & Houses
  const blockRanges = [
    [-176, -136],
    [-104, -64],
    [-32, 8],
    [40, 80],
    [112, 152],
  ];
  const decoPastels = [0xfde2d9, 0xdcfce7, 0xfef3c7, 0xe0f2fe, 0xfce7f3];
  const decoAccents = [0xf472b6, 0x2dd4bf, 0xf59e0b, 0x38bdf8];
  const towerTints = [0x64748b, 0x475569, 0x334155, 0x526b84];
  const houseWalls = [0xfef3c7, 0xfde2d9, 0xe0f2fe, 0xdcfce7, 0xf5ebe0, 0xfce7f3];
  const houseRoofs = [0xc2410c, 0x9a3412, 0x334155, 0x0f766e, 0xb45309];

  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    roughness: 0.92,
    metalness: 0.02,
  });
  const drivewayMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.85,
    metalness: 0.05,
  });

  const treeCoords: Array<[number, number]> = [];
  const palmCoords: Array<[number, number]> = [];

  // Twinkling festive light materials shared by small houses, avenues, Christmas trees & Valentine Plaza
  const christmasLightMats: THREE.MeshStandardMaterial[] = [
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0, roughness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 2.0, roughness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 2.0, roughness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.0, roughness: 0.2 }),
  ];

  // House-to-House Glowing Red & Golden Paper Lantern Materials (Image #2)
  const lanternRedMat = new THREE.MeshStandardMaterial({
    color: 0xff2b1f,
    emissive: 0xe11d15,
    emissiveIntensity: 2.4,
    roughness: 0.35,
  });
  const lanternGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffc61a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.4,
    roughness: 0.35,
  });
  const lanternGlowMats: THREE.MeshStandardMaterial[] = [lanternRedMat, lanternGoldMat];

  interface HouseAnchor {
    x: number;
    z: number;
    halfW: number;
    halfD: number;
    hookY: number;
    xi: number;
    zi: number;
    isResidential: boolean;
  }
  const houseAnchors: HouseAnchor[] = [];

  let bIdx = 0;
  for (let xi = 0; xi < blockRanges.length; xi++) {
    const [x0, x1] = blockRanges[xi];
    for (let zi = 0; zi < blockRanges.length; zi++) {
      const [z0, z1] = blockRanges[zi];
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;

      // Center Midtown Palm Park Plaza (grassy lawn + fountain + statue + park trees) (xi === 2, zi === 2)
      if (xi === 2 && zi === 2) {
        const parkLawn = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), grassMat);
        parkLawn.rotation.x = -Math.PI / 2;
        parkLawn.position.set(cx, 0.045, cz);
        parkLawn.receiveShadow = true;
        worldGroup.add(parkLawn);

        const fountainBase = new THREE.Mesh(
          new THREE.CylinderGeometry(5.6, 6.2, 0.9, 24),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }),
        );
        fountainBase.position.set(cx, 0.45, cz);
        fountainBase.castShadow = true;
        fountainBase.receiveShadow = true;
        const fountainWater = new THREE.Mesh(
          new THREE.CylinderGeometry(4.8, 4.8, 0.96, 24),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.12, metalness: 0.4 }),
        );
        fountainWater.position.set(cx, 0.46, cz);
        const statue = new THREE.Mesh(
          new THREE.ConeGeometry(1.4, 4.4, 8),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 }),
        );
        statue.position.set(cx, 2.5, cz);
        statue.castShadow = true;
        worldGroup.add(fountainBase, fountainWater, statue);
        buildings.push({
          id: 'plaza_fountain',
          x: cx,
          z: cz,
          halfW: 5.8,
          halfD: 5.8,
          height: 5,
          district: 'Midtown Palms',
        });

        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          if (a % 2 === 0) {
            palmCoords.push([cx + Math.cos(ang) * 14, cz + Math.sin(ang) * 14]);
          } else {
            treeCoords.push([cx + Math.cos(ang) * 15, cz + Math.sin(ang) * 15]);
          }
        }
        continue;
      }

      // Player's Own Home Villa Estate (xi === 3, zi === 2)
      if (xi === 3 && zi === 2) {
        const homeLawn = new THREE.Mesh(new THREE.PlaneGeometry(41, 40), grassMat);
        homeLawn.rotation.x = -Math.PI / 2;
        homeLawn.position.set(cx, 0.045, cz);
        homeLawn.receiveShadow = true;
        worldGroup.add(homeLawn);

        // Paved front walkway & driveway connecting to Ocean Drive (x=86.5)
        const walkway = new THREE.Mesh(new THREE.PlaneGeometry(23, 3.2), drivewayMat);
        walkway.rotation.x = -Math.PI / 2;
        walkway.position.set(72.5, 0.055, PLAYER_HOME_POS.houseZ);
        walkway.receiveShadow = true;

        const driveway = new THREE.Mesh(new THREE.PlaneGeometry(26, 5.2), drivewayMat);
        driveway.rotation.x = -Math.PI / 2;
        driveway.position.set(73.5, 0.055, PLAYER_HOME_POS.carZ);
        driveway.receiveShadow = true;
        worldGroup.add(walkway, driveway);

        const homeW = 12.2;
        const homeD = 11.4;
        const homeH = 6.2;
        const homeMesh = buildResidentialHouse(
          homeW,
          homeD,
          homeH,
          0xfffbeb,
          0xb45309,
          0x38bdf8,
          textures,
          true,
          christmasLightMats,
        );
        homeMesh.position.set(PLAYER_HOME_POS.houseX, 0, PLAYER_HOME_POS.houseZ);
        worldGroup.add(homeMesh);
        homeMesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat.emissiveMap) buildingNightMaterials.push(mat);
          }
        });

        // Main Villa Collider + Attached Carport Wing Collider
        buildings.push({
          id: 'player_home_main',
          x: PLAYER_HOME_POS.houseX,
          z: PLAYER_HOME_POS.houseZ,
          halfW: homeW * 0.5 + 0.5,
          halfD: homeD * 0.5 + 0.5,
          height: homeH + 2.5,
          district: 'Your Home · Palm Villa',
        });
        buildings.push({
          id: 'player_home_garage',
          x: PLAYER_HOME_POS.houseX + 0.8,
          z: PLAYER_HOME_POS.houseZ + homeD * 0.5 + 2.2,
          halfW: homeW * 0.36 + 0.4,
          halfD: 2.3,
          height: 3.8,
          district: 'Your Home · Palm Villa',
        });

        // Lush trees around Player's Home yard
        treeCoords.push([44, -26], [64, -26], [44, 3], [75, 4]);
        palmCoords.push([77, -25], [45, -12], [77, 5]);
        houseAnchors.push({
          x: PLAYER_HOME_POS.houseX,
          z: PLAYER_HOME_POS.houseZ,
          halfW: homeW * 0.5,
          halfD: homeD * 0.5,
          hookY: 6.8,
          xi,
          zi,
          isResidential: true,
        });
        continue;
      }

      // VCPD Police Station Precinct Block (xi === 2, zi === 1, centered at (-12, -84))
      if (xi === 2 && zi === 1) {
        const stationMesh = buildPoliceStationMesh(textures);
        stationMesh.position.set(POLICE_STATION_POS.x, 0, POLICE_STATION_POS.z);
        worldGroup.add(stationMesh);
        buildings.push({
          id: 'police_station_hq',
          x: POLICE_STATION_POS.x,
          z: POLICE_STATION_POS.z - 5.0,
          halfW: 12.2,
          halfD: 8.2,
          height: 10.5,
          district: 'VCPD Police Precinct',
        });
        houseAnchors.push({
          x: POLICE_STATION_POS.x,
          z: POLICE_STATION_POS.z - 5.0,
          halfW: 11.8,
          halfD: 7.8,
          hookY: 7.0,
          xi,
          zi,
          isResidential: false,
        });
        continue;
      }

      // Vice Horizon School Campus Block (xi === 0, zi === 4, centered at (-156, 132))
      if (xi === 0 && zi === 4) {
        const schoolMesh = buildSchoolMesh(textures);
        schoolMesh.position.set(SCHOOL_POS.x, 0, SCHOOL_POS.z);
        worldGroup.add(schoolMesh);
        buildings.push({
          id: 'vice_school_campus',
          x: SCHOOL_POS.x,
          z: SCHOOL_POS.z + 2.5,
          halfW: 12.2,
          halfD: 7.5,
          height: 8.8,
          district: 'Vice School Campus',
        });
        treeCoords.push([SCHOOL_POS.x - 16, SCHOOL_POS.z - 12], [SCHOOL_POS.x + 16, SCHOOL_POS.z - 12]);
        palmCoords.push([SCHOOL_POS.x - 16, SCHOOL_POS.z + 14], [SCHOOL_POS.x + 16, SCHOOL_POS.z + 14]);
        houseAnchors.push({
          x: SCHOOL_POS.x,
          z: SCHOOL_POS.z + 2.5,
          halfW: 11.6,
          halfD: 7.0,
          hookY: 7.2,
          xi,
          zi,
          isResidential: false,
        });
        continue;
      }

      // Downtown & Harbor Skyline Blocks
      const isTallDowntownBlock =
        (xi === 1 && (zi === 1 || zi === 2 || zi === 3)) ||
        (xi === 3 && zi === 1);
      if (!isTallDowntownBlock) {
        // Grassy neighborhood block lawn under small houses
        const lawn = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), grassMat);
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.set(cx, 0.045, cz);
        lawn.receiveShadow = true;
        worldGroup.add(lawn);
      }

      const offsets = [
        [-10, -10],
        [10, -10],
        [-10, 10],
        [10, 10],
      ];
      for (const [ox, oz] of offsets) {
        const bx = cx + ox;
        const bz = cz + oz;

        // Skip lots occupied by Roadside Shops or Player's Car Showroom
        if (
          SHOPS.some((s) => Math.hypot(s.x - bx, s.z - bz) < 4.5) ||
          Math.hypot(PLAYER_SHOWROOM_POS.x - bx, PLAYER_SHOWROOM_POS.z - bz) < 4.5
        ) {
          bIdx++;
          continue;
        }

        let mesh: THREE.Group;
        let bw: number;
        let bd: number;
        let bh: number;

        if (isTallDowntownBlock) {
          bw = 13 + ((bIdx * 7) % 4);
          bd = 13 + ((bIdx * 5) % 4);
          if (zi === 0 || bIdx % 2 === 0) {
            bh = 36 + ((bIdx * 13) % 30);
            mesh = buildSkyscraper(
              bw,
              bd,
              bh,
              towerTints[bIdx % towerTints.length],
              decoAccents[(bIdx + 1) % decoAccents.length],
              textures,
            );
          } else {
            bh = 24 + ((bIdx * 9) % 16);
            mesh = buildArtDecoBuilding(
              bw,
              bd,
              bh,
              decoPastels[bIdx % decoPastels.length],
              decoAccents[bIdx % decoAccents.length],
              textures,
            );
          }
        } else {
          // Cozy 1-2 story residential small houses
          bw = 9.4 + (bIdx % 3) * 0.8;
          bd = 9.0 + ((bIdx + 1) % 3) * 0.7;
          bh = bIdx % 3 === 0 ? 5.2 : 3.5;
          mesh = buildResidentialHouse(
            bw,
            bd,
            bh,
            houseWalls[bIdx % houseWalls.length],
            houseRoofs[bIdx % houseRoofs.length],
            decoAccents[bIdx % decoAccents.length],
            textures,
            false,
            christmasLightMats,
          );
          // Rotate houses outward toward nearest street
          mesh.rotation.y = ox < 0 ? Math.PI : 0;

          // Yard shade tree beside each small house
          const tx = bx + (ox < 0 ? -6.6 : 6.6);
          const tz = bz + (oz < 0 ? -6.4 : 6.4);
          if (bIdx % 3 === 0) {
            palmCoords.push([tx, tz]);
          } else {
            treeCoords.push([tx, tz]);
          }
          // Extra courtyard shrub/shade tree inside residential blocks
          if (bIdx % 2 === 0) {
            treeCoords.push([cx + (ox < 0 ? -2.2 : 2.2), bz + (oz < 0 ? -6.8 : 6.8)]);
          }
        }

        mesh.position.set(bx, 0, bz);
        worldGroup.add(mesh);
        mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat.emissiveMap) buildingNightMaterials.push(mat);
          }
        });

        buildings.push({
          id: `b_${bIdx}`,
          x: bx,
          z: bz,
          halfW: bw * 0.5 + 0.35,
          halfD: bd * 0.5 + 0.35,
          height: bh,
          district: getDistrictAt(bx, bz),
        });
        houseAnchors.push({
          x: bx,
          z: bz,
          halfW: bw * 0.5,
          halfD: bd * 0.5,
          hookY: isTallDowntownBlock ? 7.6 : Math.max(6.2, 0.34 + bh + 1.15),
          xi,
          zi,
          isResidential: !isTallDowntownBlock,
        });
        bIdx++;
      }
    }
  }

  // 6B. Roadside Commercial Shops (Auto Dealership, Weapons Armory, Clothes Boutique)
  const shopDisplayProps: THREE.Group[] = [];
  for (const s of SHOPS) {
    const built = buildRoadsideShopMesh(s.category, s.accentHex, textures);
    built.group.position.set(s.x, 0, s.z);
    built.group.rotation.y = s.rotY;
    worldGroup.add(built.group);
    shopDisplayProps.push(built.displayProp);
    buildings.push({
      id: `shop_${s.id}`,
      x: s.x,
      z: s.z,
      halfW: 6.0,
      halfD: 5.5,
      height: 6.2,
      district: getDistrictAt(s.x, s.z),
    });
    const shopXi = s.x < -120 ? 0 : s.x < -38 ? 1 : s.x < 32 ? 2 : s.x < 104 ? 3 : 4;
    const shopZi = s.z < -120 ? 0 : s.z < -38 ? 1 : s.z < 32 ? 2 : s.z < 104 ? 3 : 4;
    houseAnchors.push({
      x: s.x,
      z: s.z,
      halfW: 5.6,
      halfD: 5.0,
      hookY: 6.4,
      xi: shopXi,
      zi: shopZi,
      isResidential: true,
    });
  }

  // 6B-2. Player's Own Car Dealership & Showroom Lot (x: 70, z: 70)
  const playerShowroom = buildPlayerShowroomMesh();
  playerShowroom.group.position.set(PLAYER_SHOWROOM_POS.x, 0, PLAYER_SHOWROOM_POS.z);
  worldGroup.add(playerShowroom.group);
  buildings.push({
    id: 'player_showroom_office',
    x: PLAYER_SHOWROOM_POS.x - 5.2,
    z: PLAYER_SHOWROOM_POS.z,
    halfW: 2.2,
    halfD: 6.1,
    height: 4.0,
    district: 'Player Auto Showroom',
  });
  houseAnchors.push({
    x: PLAYER_SHOWROOM_POS.x - 3.2,
    z: PLAYER_SHOWROOM_POS.z,
    halfW: 3.5,
    halfD: 6.0,
    hookY: 6.2,
    xi: 3,
    zi: 3,
    isResidential: true,
  });

  // 6C. Vice International Airport (Runway, Passenger Terminal, ATC Tower, Hangar & Parked Jets shifted west to [-278..-216])
  const airport = buildAirportMesh(textures);
  airport.group.position.x = -74;
  worldGroup.add(airport.group);
  buildings.push(
    {
      id: 'airport_terminal',
      x: AIRPORT_BOUNDS.terminalX,
      z: AIRPORT_BOUNDS.terminalZ,
      halfW: 6.4,
      halfD: 17.5,
      height: 7.5,
      district: 'Vice Intl Airport',
    },
    {
      id: 'airport_atc',
      x: -227,
      z: 26,
      halfW: 3.0,
      halfD: 3.0,
      height: 26,
      district: 'Vice Intl Airport',
    },
    {
      id: 'airport_hangar',
      x: -228,
      z: -64,
      halfW: 9.8,
      halfD: 9.8,
      height: 10,
      district: 'Vice Intl Airport',
    },
    {
      id: 'airport_jet_1',
      x: -242,
      z: -32,
      halfW: 5.8,
      halfD: 5.8,
      height: 4.5,
      district: 'Vice Intl Airport',
    },
    {
      id: 'airport_jet_2',
      x: -242,
      z: 46,
      halfW: 5.8,
      halfD: 5.8,
      height: 4.5,
      district: 'Vice Intl Airport',
    },
  );

  // 7. Instanced Palm Trees & Leafy Shade Trees across Houses, Parks, Streets & Beaches
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.2, 7);
  trunkGeo.translate(0, 3.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5b3e, roughness: 0.92, metalness: 0.02 });

  const frondPieces: THREE.BufferGeometry[] = [];
  for (let a = 0; a < 7; a++) {
    const angle = (a / 7) * Math.PI * 2;
    const leaf = new THREE.ConeGeometry(0.85, 3.4, 4);
    leaf.scale(1, 1, 0.22);
    leaf.rotateX(Math.PI * 0.62);
    leaf.rotateY(angle);
    leaf.translate(Math.sin(angle) * 1.45, 7.0, Math.cos(angle) * 1.45);
    frondPieces.push(leaf);
  }
  const crownGeo = mergeGeometries(frondPieces);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x2f855a,
    roughness: 0.72,
    metalness: 0.04,
  });

  for (let z = -196; z <= 174; z += 18) {
    if (!isOnRoad(181, z)) palmCoords.push([181, z]);
    if (!isOnRoad(155, z)) palmCoords.push([155, z]);
    if (!isOnRoad(83, z) && (z < -34 || z > 10)) palmCoords.push([83, z]);
    if (!isOnRoad(-206, z)) palmCoords.push([-206, z]);
  }
  // Beach palms on East, North, South sandy shores (West edge connects to Airport tarmac)
  for (let z = -185; z <= 165; z += 22) {
    palmCoords.push([195, z]);
  }
  for (let x = -185; x <= 165; x += 24) {
    if (Math.hypot(x - VALENTINE_PLAZA_POS.x, 195 - VALENTINE_PLAZA_POS.z) > 12) {
      palmCoords.push([x, 195]);
    }
    palmCoords.push([x, -218]);
  }
  // Roadside leafy shade trees along avenues & greenbelt strips (off asphalt & clear of buildings)
  for (const xStrip of [-134, -62, -34, 10, 38, 82, 154]) {
    for (let z = -182; z <= 158; z += 24) {
      if (!isOnRoad(xStrip, z) && !(xStrip === 82 && z > -28 && z < 8)) {
        treeCoords.push([xStrip, z]);
      }
    }
  }
  for (const zStrip of [-204, 182]) {
    for (let x = -182; x <= 156; x += 24) {
      if (
        !isOnRoad(x, zStrip) &&
        Math.hypot(x - VALENTINE_PLAZA_POS.x, zStrip - VALENTINE_PLAZA_POS.z) > 12
      ) {
        treeCoords.push([x, zStrip]);
      }
    }
  }

  // Scatter lush tropical Palms & Shade Trees on all 4 Outer Islands
  for (const isl of OUTER_ISLANDS) {
    for (let k = 0; k < 14; k++) {
      const ang = (k / 14) * Math.PI * 2 + 0.3;
      const dist = 6 + ((k * 7) % Math.max(8, Math.floor(isl.radius - 10)));
      const tx = isl.x + Math.cos(ang) * dist;
      const tz = isl.z + Math.sin(ang) * dist;
      if (Math.hypot(tx - isl.dockX, tz - isl.dockZ) < 6) continue;
      if (k % 2 === 0) palmCoords.push([tx, tz]);
      else treeCoords.push([tx, tz]);
    }
  }

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCoords.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, palmCoords.length);
  trunkInst.castShadow = true;
  crownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  palmCoords.forEach(([px, pz], idx) => {
    const scale = 0.85 + ((idx * 19) % 30) * 0.01;
    const py = Math.max(-0.1, islandTerrainHeightAt(px, pz));
    dummy.position.set(px, py, pz);
    dummy.rotation.set(((idx % 5) - 2) * 0.03, idx * 1.1, ((idx % 3) - 1) * 0.03);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    crownInst.setMatrixAt(idx, dummy.matrix);
    cColor.setHSL(0.36 + ((idx % 7) - 3) * 0.012, 0.48, 0.34 + (idx % 4) * 0.025);
    crownInst.setColorAt(idx, cColor);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  worldGroup.add(trunkInst, crownInst);

  // Leafy Tropical Shade Trees (instanced hardwood trunks + multi-cluster canopies)
  if (treeCoords.length > 0) {
    const treeTrunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 3.6, 7);
    treeTrunkGeo.translate(0, 1.8, 0);
    const canopyParts: THREE.BufferGeometry[] = [];
    const mainCanopy = new THREE.IcosahedronGeometry(2.0, 1);
    mainCanopy.translate(0, 4.4, 0);
    const sideL = new THREE.IcosahedronGeometry(1.35, 1);
    sideL.translate(1.1, 3.8, 0.5);
    const sideR = new THREE.IcosahedronGeometry(1.35, 1);
    sideR.translate(-1.05, 3.9, -0.55);
    canopyParts.push(mainCanopy, sideL, sideR);
    const treeCanopyGeo = mergeGeometries(canopyParts);

    const treeCanopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
    });

    const treeTrunkInst = new THREE.InstancedMesh(treeTrunkGeo, trunkMat, treeCoords.length);
    const treeCanopyInst = new THREE.InstancedMesh(treeCanopyGeo, treeCanopyMat, treeCoords.length);
    treeTrunkInst.castShadow = true;
    treeCanopyInst.castShadow = true;
    treeCanopyInst.receiveShadow = true;

    treeCoords.forEach(([tx, tz], idx) => {
      const scale = 0.8 + ((idx * 17) % 36) * 0.01;
      const py = Math.max(0.0, islandTerrainHeightAt(tx, tz));
      dummy.position.set(tx, py, tz);
      dummy.rotation.set(0, idx * 1.7, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      treeTrunkInst.setMatrixAt(idx, dummy.matrix);
      treeCanopyInst.setMatrixAt(idx, dummy.matrix);
      cColor.setHSL(0.31 + ((idx % 5) - 2) * 0.018, 0.52, 0.29 + (idx % 4) * 0.03);
      treeCanopyInst.setColorAt(idx, cColor);
    });
    treeTrunkInst.instanceMatrix.needsUpdate = true;
    treeCanopyInst.instanceMatrix.needsUpdate = true;
    if (treeCanopyInst.instanceColor) treeCanopyInst.instanceColor.needsUpdate = true;
    treeTrunkInst.computeBoundingSphere();
    treeCanopyInst.computeBoundingSphere();
    worldGroup.add(treeTrunkInst, treeCanopyInst);
  }

  // 8. Tall Glowing Streetlights, Ground Light Pools & High Overhead Electric Utility Wires
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.18, 7.9, 8);
  poleGeo.translate(0, 3.95, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.78 });
  const crossArmGeo = new THREE.BoxGeometry(1.45, 0.12, 0.14);
  const lampArmGeo = new THREE.BoxGeometry(0.12, 0.1, 1.1);
  const lampGeo = new THREE.BoxGeometry(0.48, 0.18, 0.86);
  const streetLampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.2,
    roughness: 0.18,
  });
  const streetLampGlowMat = new THREE.MeshBasicMaterial({
    map: textures.lightGlow,
    color: 0xffd27d,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowPoolGeo = new THREE.PlaneGeometry(10.5, 10.5);
  glowPoolGeo.rotateX(-Math.PI / 2);

  interface LampPoleItem {
    lx: number;
    lz: number;
    rot: number;
    lineId: string;
  }
  const lampCoords: LampPoleItem[] = [];

  for (const rx of ROAD_XS) {
    for (let z = -196; z <= 172; z += 26) {
      if (ROAD_ZS.some((rz) => Math.abs(z - rz) < 12.2)) continue;
      lampCoords.push({ lx: rx + ROAD_HALF_WIDTH + 0.95, lz: z, rot: -Math.PI / 2, lineId: `x_${rx}_r` });
      lampCoords.push({ lx: rx - ROAD_HALF_WIDTH - 0.95, lz: z, rot: Math.PI / 2, lineId: `x_${rx}_l` });
    }
  }
  for (const rz of ROAD_ZS) {
    for (let x = -196; x <= 172; x += 26) {
      if (ROAD_XS.some((rx) => Math.abs(x - rx) < 12.2)) continue;
      lampCoords.push({ lx: x, lz: rz + ROAD_HALF_WIDTH + 0.95, rot: Math.PI, lineId: `z_${rz}_t` });
      lampCoords.push({ lx: x, lz: rz - ROAD_HALF_WIDTH - 0.95, rot: 0, lineId: `z_${rz}_b` });
    }
  }

  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
  const crossArmInst = new THREE.InstancedMesh(crossArmGeo, poleMat, lampCoords.length);
  const lampArmInst = new THREE.InstancedMesh(lampArmGeo, poleMat, lampCoords.length);
  const lampInst = new THREE.InstancedMesh(lampGeo, streetLampMat, lampCoords.length);
  const glowInst = new THREE.InstancedMesh(glowPoolGeo, streetLampGlowMat, lampCoords.length);

  const POLE_TOP_Y = 7.72;
  lampCoords.forEach(({ lx, lz, rot }, idx) => {
    dummy.position.set(lx, 0, lz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, POLE_TOP_Y, lz);
    dummy.rotation.set(0, rot, 0);
    dummy.updateMatrix();
    crossArmInst.setMatrixAt(idx, dummy.matrix);

    const armX = lx + Math.sin(rot) * 0.52;
    const armZ = lz + Math.cos(rot) * 0.52;
    dummy.position.set(armX, 7.32, armZ);
    dummy.updateMatrix();
    lampArmInst.setMatrixAt(idx, dummy.matrix);

    const headX = lx + Math.sin(rot) * 0.95;
    const headZ = lz + Math.cos(rot) * 0.95;
    dummy.position.set(headX, 7.24, headZ);
    dummy.updateMatrix();
    lampInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx + Math.sin(rot) * 2.1, 0.09, lz + Math.cos(rot) * 2.1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    glowInst.setMatrixAt(idx, dummy.matrix);
  });
  for (const inst of [poleInst, crossArmInst, lampArmInst, lampInst, glowInst]) {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }
  worldGroup.add(poleInst, crossArmInst, lampArmInst, lampInst, glowInst);

  // High-Altitude Overhead Electric Power Lines & Pole-to-Pole / House-to-Pole Festive String Lights
  const wireGeos: THREE.BufferGeometry[] = [];
  const wireUp = new THREE.Vector3(0, 1, 0);
  const xmasBulbGeo = new THREE.SphereGeometry(0.16, 6, 6);
  const garlandGroups = [0, 1, 2, 3].map(() => [] as THREE.Vector3[]);
  let garlandSpanCounter = 0;

  const addBulbSpan = (p1: THREE.Vector3, p2: THREE.Vector3, sag: number, spacing = 2.6) => {
    const dist = p1.distanceTo(p2);
    const bulbs = Math.max(4, Math.min(16, Math.floor(dist / spacing)));
    for (let k = 1; k < bulbs; k++) {
      const t = k / bulbs;
      const pt = new THREE.Vector3().lerpVectors(p1, p2, t);
      pt.y -= 4 * sag * t * (1 - t) + 0.14;
      garlandGroups[(garlandSpanCounter + k) % 4].push(pt);
    }
    garlandSpanCounter++;
  };

  const addCatenarySpan = (p1: THREE.Vector3, p2: THREE.Vector3, sag = 0.55, steps = 6) => {
    let prev = p1.clone();
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const cur = new THREE.Vector3().lerpVectors(p1, p2, t);
      cur.y -= 4 * sag * t * (1 - t);
      const dir = new THREE.Vector3().subVectors(cur, prev);
      const len = dir.length();
      if (len > 0.01) {
        const cyl = new THREE.CylinderGeometry(0.032, 0.032, len, 4);
        const q = new THREE.Quaternion().setFromUnitVectors(wireUp, dir.normalize());
        const mid = new THREE.Vector3().addVectors(prev, cur).multiplyScalar(0.5);
        const mat4 = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
        cyl.applyMatrix4(mat4);
        wireGeos.push(cyl);
      }
      prev = cur;
    }
  };

  // Pole-to-Pole along every street sidewalk (electric lines + bright overhead twinkling garlands)
  const lineGroups = new Map<string, LampPoleItem[]>();
  for (const item of lampCoords) {
    const arr = lineGroups.get(item.lineId) ?? [];
    arr.push(item);
    lineGroups.set(item.lineId, arr);
  }
  for (const [lineId, poles] of lineGroups.entries()) {
    const isXLine = lineId.startsWith('x_');
    poles.sort((a, b) => (isXLine ? a.lz - b.lz : a.lx - b.lx));
    for (let i = 0; i < poles.length - 1; i++) {
      const a = poles[i];
      const b = poles[i + 1];
      const spanDist = Math.hypot(b.lx - a.lx, b.lz - a.lz);
      if (spanDist > 42) continue;
      for (const offset of [-0.52, 0.52]) {
        const ax = a.lx + Math.cos(a.rot) * offset;
        const az = a.lz - Math.sin(a.rot) * offset;
        const bx = b.lx + Math.cos(b.rot) * offset;
        const bz = b.lz - Math.sin(b.rot) * offset;
        addCatenarySpan(new THREE.Vector3(ax, POLE_TOP_Y, az), new THREE.Vector3(bx, POLE_TOP_Y, bz), 0.58, 6);
      }
      addBulbSpan(new THREE.Vector3(a.lx, POLE_TOP_Y, a.lz), new THREE.Vector3(b.lx, POLE_TOP_Y, b.lz), 0.54, 2.7);
    }
  }

  // Pole-to-Pole across roads at high overhead altitude
  for (let i = 0; i < lampCoords.length; i++) {
    const a = lampCoords[i];
    const partner = lampCoords.find(
      (b) =>
        b !== a &&
        Math.abs(b.lx - a.lx) < (a.lineId.startsWith('x_') ? 24 : 1.5) &&
        Math.abs(b.lz - a.lz) < (a.lineId.startsWith('z_') ? 24 : 1.5) &&
        Math.hypot(b.lx - a.lx, b.lz - a.lz) > 15,
    );
    if (partner && a.lx <= partner.lx && a.lz <= partner.lz) {
      const p1 = new THREE.Vector3(a.lx, POLE_TOP_Y, a.lz);
      const p2 = new THREE.Vector3(partner.lx, POLE_TOP_Y, partner.lz);
      if (i % 2 === 0) addCatenarySpan(p1, p2, 0.48, 5);
      addBulbSpan(p1, p2, 0.48, 2.5);
    }
  }

  // House-Rooftop-to-Pole high overhead spans (linking house peaks straight up to nearest street light poles)
  for (const h of houseAnchors) {
    let nearestPole: LampPoleItem | null = null;
    let bestD = 32;
    for (const lp of lampCoords) {
      const d = Math.hypot(lp.lx - h.x, lp.lz - h.z);
      if (d < bestD) {
        bestD = d;
        nearestPole = lp;
      }
    }
    if (nearestPole) {
      const dx = nearestPole.lx - h.x;
      const dz = nearestPole.lz - h.z;
      const ex = Math.abs(dx) > 0.01 ? Math.sign(dx) * Math.min(h.halfW * 0.8, Math.abs(dx) * 0.28) : 0;
      const ez = Math.abs(dz) > 0.01 ? Math.sign(dz) * Math.min(h.halfD * 0.8, Math.abs(dz) * 0.28) : 0;
      const pHouse = new THREE.Vector3(h.x + ex, Math.max(6.2, h.hookY), h.z + ez);
      const pPole = new THREE.Vector3(nearestPole.lx, POLE_TOP_Y, nearestPole.lz);
      addCatenarySpan(pHouse, pPole, 0.44, 5);
      addBulbSpan(pHouse, pPole, 0.44, 2.4);
    }
  }

  if (wireGeos.length > 0) {
    const mergedWires = mergeGeometries(wireGeos);
    const wireMesh = new THREE.Mesh(
      mergedWires,
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.25 }),
    );
    worldGroup.add(wireMesh);
  }

  garlandGroups.forEach((pts, cIdx) => {
    if (pts.length === 0) return;
    const inst = new THREE.InstancedMesh(xmasBulbGeo, christmasLightMats[cIdx], pts.length);
    pts.forEach((pt, idx) => {
      dummy.position.copy(pt);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    worldGroup.add(inst);
  });

  // High Overhead House-to-House Glowing Red & Golden Paper Lantern Garlands
  const lanternSpans: LanternSpan[] = [];
  const edgeAnchorPoint = (from: HouseAnchor, to: HouseAnchor): THREE.Vector3 => {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const absX = Math.abs(dx);
    const absZ = Math.abs(dz);
    const ex = absX > 0.01 ? Math.sign(dx) * Math.min(from.halfW * 0.85, absX * 0.25) : 0;
    const ez = absZ > 0.01 ? Math.sign(dz) * Math.min(from.halfD * 0.85, absZ * 0.25) : 0;
    return new THREE.Vector3(from.x + ex, Math.max(6.2, from.hookY), from.z + ez);
  };

  for (let i = 0; i < houseAnchors.length; i++) {
    const a = houseAnchors[i];
    for (let j = i + 1; j < houseAnchors.length; j++) {
      const b = houseAnchors[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);

      const sameBlock = a.xi === b.xi && a.zi === b.zi;
      // Within-block house-to-house garlands (sides + courtyard diagonals)
      const connectInBlock = sameBlock && dist >= 14 && dist <= 31;
      // Across-street house-to-house garlands between facing houses/buildings
      const connectAcrossStreet =
        !sameBlock &&
        dist >= 22 &&
        dist <= 44 &&
        ((Math.abs(dx) < 7.5 && Math.abs(a.zi - b.zi) === 1) ||
          (Math.abs(dz) < 7.5 && Math.abs(a.xi - b.xi) === 1));
      // Extra festive spans radiating from Player's Palm Villa to nearby houses
      const isPlayerHomeSpan =
        (a.xi === 3 && a.zi === 2) || (b.xi === 3 && b.zi === 2)
          ? dist >= 28 && dist <= 56 && (Math.abs(dx) < 22 || Math.abs(dz) < 22)
          : false;

      if (connectInBlock || connectAcrossStreet || isPlayerHomeSpan) {
        const p1 = edgeAnchorPoint(a, b);
        const p2 = edgeAnchorPoint(b, a);
        const spanLen = p1.distanceTo(p2);
        const sag = Math.min(0.68, Math.max(0.38, spanLen * 0.025));
        lanternSpans.push({ p1, p2, sag });
      }
    }
  }
  const lanternGarlands = buildLanternGarlandsMesh(lanternSpans, lanternRedMat, lanternGoldMat);
  worldGroup.add(lanternGarlands);

  // Decorated Christmas Trees across Parks, Player Villa, School, Shops, Police Station, Airport & Piers
  const christmasTreeLocations: Array<{ x: number; z: number }> = [];
  const treeSpecs: Array<{ x: number; z: number; scale: number; id: string }> = [
    { id: 'xmas_park_main', x: -12, z: -1.6, scale: 1.6 },        // Grand Midtown Palm Park Christmas Tree
    { id: 'xmas_villa', x: 63.0, z: -4.2, scale: 0.72 },          // Player's Home Palm Villa Yard
    { id: 'xmas_ocean', x: 84.5, z: -31.5, scale: 0.76 },         // Ocean Drive Sidewalk
    { id: 'xmas_auto', x: 78.5, z: 40.5, scale: 0.68 },           // Vice Auto Showroom Corner
    { id: 'xmas_armory', x: -12.0, z: 40.5, scale: 0.68 },        // Ammu-Vice Armory Plaza
    { id: 'xmas_clothes', x: 78.5, z: -64.5, scale: 0.68 },       // Horizon Threads Corner
    { id: 'xmas_police', x: 1.5, z: -65.5, scale: 0.7 },          // VCPD Police Precinct
    { id: 'xmas_school', x: -140.0, z: 117.0, scale: 0.78 },      // Vice School Campus
    { id: 'xmas_east_coast', x: 158.0, z: -84.0, scale: 0.76 },   // Sunset Gold Coast
    { id: 'xmas_airport', x: -218.5, z: -2.0, scale: 0.84 },      // Vice Intl Airport Terminal
    { id: 'xmas_pier_s', x: 18.5, z: 186.0, scale: 0.78 },        // South Marina Pier Promenade
    { id: 'xmas_pier_e', x: 195.5, z: 5.5, scale: 0.78 },         // East Beach Pier Promenade
  ];
  for (const ts of treeSpecs) {
    const tree = buildChristmasTreeMesh(ts.scale, christmasLightMats);
    const ty = Math.max(0.02, islandTerrainHeightAt(ts.x, ts.z));
    tree.position.set(ts.x, ty, ts.z);
    worldGroup.add(tree);
    christmasTreeLocations.push({ x: ts.x, z: ts.z });
    buildings.push({
      id: ts.id,
      x: ts.x,
      z: ts.z,
      halfW: 1.35 * ts.scale,
      halfD: 1.35 * ts.scale,
      height: 6.8 * ts.scale,
      district: getDistrictAt(ts.x, ts.z),
    });
  }

  // Working Panoramic Glass Lifts (Elevators) on 2 Tall Downtown Skyscrapers
  const elevators: ElevatorDef[] = [];
  const liftConfigs = [
    { targetX: -74, targetZ: -74, label: 'Downtown Sky Tower Lift', accent: 0x38bdf8 },
    { targetX: -74, targetZ: -2, label: 'Midtown Skyline Lift', accent: 0xf43f5e },
  ];
  for (let li = 0; li < liftConfigs.length; li++) {
    const cfg = liftConfigs[li];
    const b = buildings.find(
      (col) => Math.abs(col.x - cfg.targetX) < 3.5 && Math.abs(col.z - cfg.targetZ) < 3.5,
    );
    if (!b) continue;
    const roofHalfW = b.halfW - 0.35;
    const roofHalfD = b.halfD - 0.35;
    const shaftX = b.x + roofHalfW + 1.85;
    const shaftZ = b.z;
    const rig = buildElevatorMesh(b.height, roofHalfW, roofHalfD, cfg.accent);
    rig.group.position.set(shaftX, 0, shaftZ);
    worldGroup.add(rig.group);

    // Rooftop festive Christmas tree on the observation deck
    const roofTree = buildChristmasTreeMesh(0.65, christmasLightMats);
    roofTree.position.set(b.x - roofHalfW * 0.35, b.height, b.z + roofHalfD * 0.3);
    worldGroup.add(roofTree);

    elevators.push({
      id: `lift_${li}`,
      label: cfg.label,
      buildingId: b.id,
      roofX: b.x,
      roofZ: b.z,
      roofHalfW: roofHalfW + 0.3,
      roofHalfD: roofHalfD + 0.3,
      roofY: b.height,
      shaftX,
      shaftZ,
      streetCallX: shaftX + 2.8,
      streetCallZ: shaftZ,
      roofCallX: shaftX - 3.2,
      roofCallZ: shaftZ,
      cabY: 0.15,
      rig,
    });
  }

  // 9. Coastal Stunt Ramps
  const rampSpecs: RampCollider[] = [
    { id: 'ramp_beach_1', x: 194, z: -30, rotationY: 0, width: 6.5, length: 13, height: 3.1 },
    { id: 'ramp_beach_2', x: 194, z: 54, rotationY: Math.PI, width: 6.5, length: 13, height: 3.1 },
    { id: 'ramp_downtown', x: -12, z: 24, rotationY: Math.PI / 2, width: 6.0, length: 12, height: 2.6 },
    { id: 'ramp_port', x: 24, z: -84, rotationY: 0, width: 6.0, length: 12, height: 2.8 },
    { id: 'ramp_south_coast', x: -120, z: 180, rotationY: Math.PI / 2, width: 6.5, length: 13, height: 3.2 },
  ];
  for (const r of rampSpecs) {
    ramps.push(r);
    const mesh = buildStuntRamp(r.width, r.length, r.height, textures);
    mesh.position.set(r.x, 0, r.z);
    mesh.rotation.y = r.rotationY;
    worldGroup.add(mesh);
  }

  // 10. Cash Briefcase Collectibles (including pier, airport, school, island & beach stashes)
  const collectibles: CollectibleItem[] = [
    { id: 'cash_1', x: 232, z: 12, value: 1500, collected: false }, // East Pier tip
    { id: 'cash_2', x: 24, z: 222, value: 1500, collected: false }, // South Pier tip
    { id: 'cash_3', x: -12, z: -12, value: 2000, collected: false },
    { id: 'cash_4', x: -84, z: -12, value: 1800, collected: false },
    { id: 'cash_5', x: -84, z: 60, value: 2200, collected: false },
    { id: 'cash_6', x: 60, z: -84, value: 1600, collected: false },
    { id: 'cash_7', x: 60, z: 60, value: 1500, collected: false },
    { id: 'cash_8', x: -92, z: 222, value: 2500, collected: false }, // South-West Pier tip
    { id: 'cash_9', x: -260, z: 80, value: 2500, collected: false }, // Airport Runway South end
    { id: 'cash_10', x: -156, z: 114, value: 2000, collected: false }, // Vice School courtyard
    { id: 'cash_11', x: 390, z: -310, value: 4500, collected: false }, // Palm Key Island peak
  ];
  const collectibleMeshes = new Map<string, THREE.Group>();
  for (const item of collectibles) {
    const mesh = buildBriefcaseMesh();
    mesh.position.set(item.x, groundHeightAt(item.x, item.z, ramps) + 1.15, item.z);
    worldGroup.add(mesh);
    collectibleMeshes.set(item.id, mesh);
  }

  // 11. Mission Start Beacons
  const missionBeacons = new Map<string, THREE.Group>();
  for (const m of MISSIONS) {
    const beacon = new THREE.Group();
    const color = m.kind === 'heist' ? 0xf43f5e : m.kind === 'stunt' ? 0xf59e0b : 0x22d3ee;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.3, 2.85, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.8, 12, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    beam.position.y = 6.0;
    beacon.add(ring, beam);
    beacon.position.set(m.startX, groundHeightAt(m.startX, m.startZ, ramps), m.startZ);
    worldGroup.add(beacon);
    missionBeacons.set(m.id, beacon);
  }

  // 12. Romantic Valentine Heart Plaza (South Promenade overlooking Vice Bay)
  const valentinePlaza = buildValentinePlazaMesh(christmasLightMats);
  valentinePlaza.group.position.set(VALENTINE_PLAZA_POS.x, 0, VALENTINE_PLAZA_POS.z);
  worldGroup.add(valentinePlaza.group);
  buildings.push(
    {
      id: 'valentine_arch',
      x: VALENTINE_PLAZA_POS.x,
      z: VALENTINE_PLAZA_POS.z + 3.1,
      halfW: 2.9,
      halfD: 0.85,
      height: 6.5,
      district: 'Valentine Heart Plaza',
    },
    {
      id: 'valentine_fountain',
      x: VALENTINE_PLAZA_POS.x,
      z: VALENTINE_PLAZA_POS.z - 0.8,
      halfW: 1.85,
      halfD: 1.85,
      height: 2.6,
      district: 'Valentine Heart Plaza',
    },
  );

  // 13. Scenic Random Sittable Chairs across Valentine Plaza, Parks, Beaches, Sidewalks & Home Yards
  const chairSpecs: Array<{ x: number; z: number; rotY: number; style: ChairStyle }> = [
    // 4 Romantic chairs at Valentine Heart Plaza facing the central fountain & Heart Arch
    { x: VALENTINE_PLAZA_POS.x - 4.2, z: VALENTINE_PLAZA_POS.z - 1.5, rotY: Math.PI * 0.42, style: 'valentine' },
    { x: VALENTINE_PLAZA_POS.x + 4.2, z: VALENTINE_PLAZA_POS.z - 1.5, rotY: -Math.PI * 0.42, style: 'valentine' },
    { x: VALENTINE_PLAZA_POS.x - 4.4, z: VALENTINE_PLAZA_POS.z + 1.8, rotY: Math.PI * 0.65, style: 'valentine' },
    { x: VALENTINE_PLAZA_POS.x + 4.4, z: VALENTINE_PLAZA_POS.z + 1.8, rotY: -Math.PI * 0.65, style: 'valentine' },
    // 4 Park benches in Midtown Palm Park
    { x: -19.5, z: -12, rotY: Math.PI * 0.5, style: 'bench' },
    { x: -4.5, z: -12, rotY: -Math.PI * 0.5, style: 'bench' },
    { x: -12, z: -20.5, rotY: 0, style: 'bench' },
    { x: -12, z: -27, rotY: Math.PI, style: 'bench' },
    // 3 Chairs in Player's Home Yard & Residential small house yards
    { x: 66.2, z: -16.5, rotY: Math.PI * 0.5, style: 'cafe' },
    { x: 66.2, z: -7.5, rotY: Math.PI * 0.5, style: 'cafe' },
    { x: 46.5, z: 48.0, rotY: 0, style: 'bench' },
    // 4 Sidewalk & Downtown Cafe / Bench chairs
    { x: 84.8, z: -28.0, rotY: -Math.PI * 0.5, style: 'cafe' },
    { x: 84.8, z: 10.0, rotY: -Math.PI * 0.5, style: 'bench' },
    { x: -36.5, z: -32.0, rotY: Math.PI * 0.5, style: 'cafe' },
    { x: -60.5, z: 54.0, rotY: 0, style: 'bench' },
    // 3 Coastal Beach & Pier Benches overlooking the ocean + 2 Vice School Campus benches
    { x: 190.5, z: 12.0, rotY: Math.PI * 0.5, style: 'bench' },
    { x: 24.0, z: 196.0, rotY: 0, style: 'bench' },
    { x: -92.0, z: 196.0, rotY: 0, style: 'bench' },
    { x: SCHOOL_POS.x - 7.0, z: SCHOOL_POS.z - 15.0, rotY: 0, style: 'bench' },
    { x: SCHOOL_POS.x + 7.0, z: SCHOOL_POS.z - 15.0, rotY: 0, style: 'bench' },
  ];
  const chairs: ChairDef[] = chairSpecs.map((spec, idx) => {
    const chairMesh = buildChairMesh(spec.style);
    const cy = Math.max(0.02, groundHeightAt(spec.x, spec.z, ramps));
    chairMesh.position.set(spec.x, cy, spec.z);
    chairMesh.rotation.y = spec.rotY;
    worldGroup.add(chairMesh);
    return {
      id: `chair_${idx}`,
      x: spec.x,
      z: spec.z,
      rotY: spec.rotY,
      seatY: spec.style === 'valentine' ? 0.48 : spec.style === 'cafe' ? 0.46 : 0.44,
      style: spec.style,
    };
  });

  // 14. Floating Sky Planet: Bheriyan City (High above Vice City at Y=118.2)
  const bheriyan = buildBheriyanSkyPlanetMesh();
  bheriyan.group.position.set(SKY_PLANET_POS.x, SKY_PLANET_POS.deckY, SKY_PLANET_POS.z);
  worldGroup.add(bheriyan.group);
  for (const lm of bheriyan.lanternMats) {
    lanternGlowMats.push(lm);
  }
  buildings.push(
    {
      id: 'bheriyan_mahal',
      x: SKY_PLANET_POS.x,
      z: SKY_PLANET_POS.z - 28,
      halfW: 14.2,
      halfD: 9.2,
      minY: SKY_PLANET_POS.deckY - 2,
      height: SKY_PLANET_POS.deckY + 23,
      district: 'Bheriyan City · Sky Planet',
    },
    {
      id: 'bheriyan_stall_w1',
      x: SKY_PLANET_POS.x - 26,
      z: SKY_PLANET_POS.z + 8,
      halfW: 1.6,
      halfD: 3.1,
      minY: SKY_PLANET_POS.deckY - 2,
      height: SKY_PLANET_POS.deckY + 4,
      district: 'Bheriyan City · Sky Planet',
    },
    {
      id: 'bheriyan_stall_w2',
      x: SKY_PLANET_POS.x - 26,
      z: SKY_PLANET_POS.z - 8,
      halfW: 1.6,
      halfD: 3.1,
      minY: SKY_PLANET_POS.deckY - 2,
      height: SKY_PLANET_POS.deckY + 4,
      district: 'Bheriyan City · Sky Planet',
    },
    {
      id: 'bheriyan_stall_e1',
      x: SKY_PLANET_POS.x + 26,
      z: SKY_PLANET_POS.z + 10,
      halfW: 1.6,
      halfD: 3.1,
      minY: SKY_PLANET_POS.deckY - 2,
      height: SKY_PLANET_POS.deckY + 4,
      district: 'Bheriyan City · Sky Planet',
    },
  );

  return {
    worldGroup,
    buildings,
    ramps,
    collectibles,
    collectibleMeshes,
    missionBeacons,
    oceanMaterial,
    oceanUniforms,
    skyDome,
    skyUniforms,
    buildingNightMaterials,
    streetLampMat,
    streetLampGlowMat,
    christmasLightMats,
    lanternGlowMats,
    christmasTreeLocations,
    chairs,
    valentineFloatingHeart: valentinePlaza.floatingHeart,
    elevators,
    airportRadar: airport.radarDish,
    airportRunwayLightsMat: airport.runwayLightsMat,
    shopDisplayProps,
    showroomStatusMat: playerShowroom.statusMat,
    skyPlanetOrbitRing: bheriyan.orbitRing,
    groundHeightAt,
    getDistrictAt,
  };
}
