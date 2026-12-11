import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import type { ShipKind, ShopCategory, VehicleKind, WeaponId } from './types';

export interface VehicleRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheelMeshes: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  npcDriverGroup: THREE.Group;
  playerDriverGroup: THREE.Group;
  playerDriverShirtMat?: THREE.MeshStandardMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
}

export interface ShipCrewMember {
  rig: CharacterRig;
  baseX: number;
  baseZ: number;
  baseY: number;
  baseRotY: number;
  patrolAmp: number;
  patrolAxis: 'x' | 'z';
  phase: number;
}

export interface ShipBoxObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export interface LargeShipRig {
  name: string;
  root: THREE.Group;
  hullPivot: THREE.Group;
  radarMesh: THREE.Group;
  cabinGlowMat: THREE.MeshStandardMaterial;
  halfWidth: number;
  halfLength: number;
  deckY: number;
  walkBounds: { halfW: number; minZ: number; maxZ: number };
  cabinObstacles: ShipBoxObstacle[];
  boardPos: { x: number; z: number };
  helmPos: { x: number; y: number; z: number };
  npcCrew: ShipCrewMember[];
}

export interface CharacterRig {
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  weaponMeshes: Partial<Record<WeaponId, THREE.Group>>;
  minigunBarrels?: THREE.Group;
  muzzleFlash: THREE.Mesh;
  wooferGroup?: THREE.Group;
  wooferCones?: THREE.Mesh[];
  wooferLedMat?: THREE.MeshStandardMaterial;
}

function makeRoundedBoxProfile(length: number, height: number, hoodSlope: number, rearSlope: number): THREE.Shape {
  const hl = length * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hl, 0.28);
  s.lineTo(hl, 0.28);
  s.lineTo(hl, height * 0.52);
  s.lineTo(hl - length * 0.22, height * 0.62 + hoodSlope);
  s.lineTo(hl - length * 0.38, height);
  s.lineTo(-hl + length * 0.28, height);
  s.lineTo(-hl + length * 0.1, height * 0.65 + rearSlope);
  s.lineTo(-hl, height * 0.56);
  s.closePath();
  return s;
}

function buildWheel(radius: number, width: number): THREE.Group {
  const wheel = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.86,
    metalness: 0.08,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4dae3,
    roughness: 0.22,
    metalness: 0.92,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.04, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x22252e,
    roughness: 0.35,
    metalness: 0.85,
  });
  wheel.add(new THREE.Mesh(hubGeo, hubMat));

  return wheel;
}

function buildSeatedDriverMesh(
  shirtHex: number,
  skinHex: number,
  isPolice: boolean,
  includeWheel: boolean,
): { group: THREE.Group; shirtMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68 });
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.65 });

  // Torso
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.24), shirtMat);
  chest.position.y = 0.22;
  g.add(chest);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skinMat);
  head.position.set(0, 0.56, 0.02);
  g.add(head);

  if (isPolice) {
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.11, 10), capMat);
    capCrown.position.set(0, 0.68, 0.02);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.14), capMat);
    capBrim.position.set(0, 0.63, 0.15);
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
    );
    badge.position.set(0, 0.68, 0.16);
    g.add(capCrown, capBrim, badge);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0x231a15, roughness: 0.85 }),
    );
    hair.position.set(0, 0.58, 0.0);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.07), shadesMat);
    shades.position.set(0, 0.57, 0.15);
    g.add(hair, shades);
  }

  // Arms reaching forward to wheel / handlebars
  for (const sx of [-0.24, 0.24]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.36), shirtMat);
    arm.position.set(sx, 0.34, 0.19);
    arm.rotation.x = 0.25;
    g.add(arm);
  }

  if (includeWheel) {
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.022, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 }),
    );
    wheel.position.set(0, 0.31, 0.36);
    wheel.rotation.x = 0.45;
    g.add(wheel);
  }

  return { group: g, shirtMat };
}

function buildBoatMesh(
  kind: 'speedboat' | 'jetski',
  primaryHex: number,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): VehicleRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const isJet = kind === 'jetski';
  const l = isJet ? 3.2 : 6.1;
  const w = isJet ? 1.25 : 2.3;

  // Soft water contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.45, l * 1.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.35,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.42,
    metalness: 0.1,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.88,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x16253b,
    roughness: 0.08,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.66,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 0.48,
    clearcoat: 1.0,
  });

  // Sculpted V-hull side profile extruded across beam width
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-l * 0.46, 0.08);
  hullShape.lineTo(l * 0.36, 0.06);
  hullShape.lineTo(l * 0.52, isJet ? 0.52 : 0.72);
  hullShape.lineTo(l * 0.22, isJet ? 0.62 : 0.85);
  hullShape.lineTo(-l * 0.48, isJet ? 0.48 : 0.68);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    steps: 1,
    depth: w - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  hullGeo.center();
  hullGeo.rotateY(Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.position.y = isJet ? 0.38 : 0.48;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyPivot.add(hullMesh);

  // Upper deck trim
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.82, 0.14, l * 0.78),
    deckMat,
  );
  deck.position.set(0, isJet ? 0.62 : 0.82, -0.1);
  deck.castShadow = true;
  bodyPivot.add(deck);

  const wheelMeshes: THREE.Group[] = [];
  const frontLeftPivot = new THREE.Group();
  const frontRightPivot = new THREE.Group();

  if (isJet) {
    // Jet Ski seat + handlebars + jet nozzle
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 1.15), seatMat);
    seat.position.set(0, 0.76, -0.25);
    const consolePod = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.55), hullMat);
    consolePod.position.set(0, 0.82, 0.48);
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 8), trimMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.0, 0.44);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 10), seatMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.26, -l * 0.5);
    bodyPivot.add(seat, consolePod, handleBar, nozzle);
  } else {
    // Speedboat cockpit, wrap-around windshield, dual seats, twin outboards + spinning props
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.22, l * 0.42), seatMat);
    cockpit.position.set(0, 0.82, -0.45);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.36, 0.75), glassMat);
    windshield.position.set(0, 1.05, 0.48);
    windshield.rotation.x = -0.35;
    bodyPivot.add(cockpit, windshield);

    for (const sx of [-0.46, 0.46]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.44, 0.46), seatMat);
      seat.position.set(sx, 0.98, -0.15);
      bodyPivot.add(seat);

      // Twin outboard engine pods
      const eng = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.44), seatMat);
      eng.position.set(sx, 0.64, -l * 0.52);
      const prop = new THREE.Group();
      prop.position.set(sx, 0.25, -l * 0.56);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.04), trimMat);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.04), trimMat);
      prop.add(blade, blade2);
      bodyPivot.add(eng, prop);
      wheelMeshes.push(prop);
    }

    // Chrome bow rail
    const bowRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w * 0.6, 8), trimMat);
    bowRail.rotation.z = Math.PI / 2;
    bowRail.position.set(0, 0.98, l * 0.36);
    bodyPivot.add(bowRail);
  }

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const bowLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.1), headlightMat);
  bowLight.position.set(0, isJet ? 0.66 : 0.88, l * 0.44);
  const sternLight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.08), taillightMat);
  sternLight.position.set(0, isJet ? 0.7 : 0.94, -l * 0.46);
  bodyPivot.add(bowLight, sternLight);

  const npcColors = [0x38bdf8, 0xfacc15, 0x34d399, 0xfb923c, 0xf472b6, 0xe2e8f0];
  const npcShirt = npcColors[Math.abs(primaryHex) % npcColors.length];
  const npcDriver = buildSeatedDriverMesh(npcShirt, 0xd49b78, false, !isJet);
  const playerDriver = buildSeatedDriverMesh(0xf43f5e, 0xd49b78, false, !isJet);
  if (isJet) {
    npcDriver.group.position.set(0, 0.8, -0.15);
    playerDriver.group.position.set(0, 0.8, -0.15);
  } else {
    npcDriver.group.position.set(0.46, 0.92, -0.15);
    playerDriver.group.position.set(0.46, 0.92, -0.15);
  }
  npcDriver.group.visible = false;
  playerDriver.group.visible = false;
  bodyPivot.add(npcDriver.group, playerDriver.group);

  return {
    root,
    bodyPivot,
    frontLeftPivot,
    frontRightPivot,
    wheelMeshes,
    headlightMat,
    taillightMat,
    npcDriverGroup: npcDriver.group,
    playerDriverGroup: playerDriver.group,
    playerDriverShirtMat: playerDriver.shirtMat,
  };
}

function buildBikeMesh(
  primaryHex: number,
  textures: ProceduralTexturePack,
): VehicleRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 2.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    metalness: 0.55,
    roughness: 0.2,
    clearcoat: 1.0,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

  // Central engine & frame spine
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 1.35), frameMat);
  frame.position.set(0, 0.56, 0);
  frame.castShadow = true;
  // Sculpted fuel tank & aerodynamic sport fairing
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.72), paintMat);
  tank.position.set(0, 0.84, 0.22);
  tank.castShadow = true;
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.62), paintMat);
  cowl.position.set(0, 0.82, 0.68);
  cowl.rotation.x = 0.35;
  cowl.castShadow = true;
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.22, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x0b1524, roughness: 0.1, metalness: 0.6 }),
  );
  visor.position.set(0, 1.02, 0.62);
  visor.rotation.x = 0.55;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.78), seatMat);
  seat.position.set(0, 0.8, -0.35);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.15;
  exhaust.position.set(0.24, 0.44, -0.58);
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.74, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.96, 0.52);
  bodyPivot.add(frame, tank, cowl, visor, seat, exhaust, handlebar);

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.8,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a38,
    emissive: 0xef4444,
    emissiveIntensity: 1.0,
  });
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), headlightMat);
  hl.position.set(0, 0.84, 0.98);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), taillightMat);
  tl.position.set(0, 0.82, -0.86);
  bodyPivot.add(hl, tl);

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(0, 0.34, 0.82);
  const wFront = buildWheel(0.34, 0.18);
  frontLeftPivot.add(wFront);
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8), chromeMat);
  forkL.position.set(0.12, 0.28, -0.06);
  forkL.rotation.x = -0.32;
  const forkR = forkL.clone();
  forkR.position.x = -0.12;
  frontLeftPivot.add(forkL, forkR);
  root.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  const wRear = buildWheel(0.35, 0.22);
  wRear.position.set(0, 0.35, -0.78);
  root.add(wRear);

  const npcDriver = buildSeatedDriverMesh(0x38bdf8, 0xd49b78, false, false);
  const playerDriver = buildSeatedDriverMesh(0xf43f5e, 0xd49b78, false, false);
  npcDriver.group.position.set(0, 0.82, -0.25);
  npcDriver.group.rotation.x = 0.26;
  playerDriver.group.position.set(0, 0.82, -0.25);
  playerDriver.group.rotation.x = 0.26;
  npcDriver.group.visible = false;
  playerDriver.group.visible = false;
  bodyPivot.add(npcDriver.group, playerDriver.group);

  return {
    root,
    bodyPivot,
    frontLeftPivot,
    frontRightPivot,
    wheelMeshes: [wFront, wRear],
    headlightMat,
    taillightMat,
    npcDriverGroup: npcDriver.group,
    playerDriverGroup: playerDriver.group,
    playerDriverShirtMat: playerDriver.shirtMat,
  };
}

export function buildVehicleMesh(
  kind: VehicleKind,
  primaryHex: number,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): VehicleRig {
  if (kind === 'speedboat' || kind === 'jetski') {
    return buildBoatMesh(kind, primaryHex, textures, isSoftwareGl);
  }
  if (kind === 'sportbike') {
    return buildBikeMesh(primaryHex, textures);
  }

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Ground contact shadow plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  const dims =
    kind === 'hypercar'
      ? { w: 2.16, l: 4.86, h: 1.08, wheelR: 0.37, hoodSlope: 0.02, rearSlope: 0.06 }
      : kind === 'offroad'
      ? { w: 2.26, l: 4.95, h: 1.72, wheelR: 0.52, hoodSlope: 0.12, rearSlope: 0.16 }
      : kind === 'supercar'
      ? { w: 2.05, l: 4.75, h: 1.18, wheelR: 0.36, hoodSlope: 0.04, rearSlope: 0.08 }
      : kind === 'muscle'
      ? { w: 2.05, l: 4.7, h: 1.3, wheelR: 0.38, hoodSlope: 0.08, rearSlope: 0.05 }
      : kind === 'suv'
      ? { w: 2.18, l: 4.85, h: 1.66, wheelR: 0.44, hoodSlope: 0.14, rearSlope: 0.28 }
      : kind === 'police'
      ? { w: 2.02, l: 4.65, h: 1.36, wheelR: 0.37, hoodSlope: 0.06, rearSlope: 0.08 }
      : { w: 1.9, l: 4.2, h: 1.28, wheelR: 0.35, hoodSlope: 0.05, rearSlope: 0.06 };

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: kind === 'police' ? 0x131720 : primaryHex,
    metalness: kind === 'supercar' || kind === 'hypercar' ? 0.62 : 0.42,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e222b,
    roughness: 0.72,
    metalness: 0.35,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.94,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x16253b,
    roughness: 0.08,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.68,
    transparent: true,
    opacity: isSoftwareGl ? 0.44 : 0.48,
    clearcoat: 1.0,
  });

  // Extrude main chassis profile along X, then center on Z/X
  const profile = makeRoundedBoxProfile(dims.l, dims.h, dims.hoodSlope, dims.rearSlope);
  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    steps: 1,
    depth: dims.w - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.center();
  // Rotate so length is along +Z (forward = +Z)
  bodyGeo.rotateY(Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.position.y = dims.h * 0.5 + 0.16;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);

  // Police white doors & roof panel
  if (kind === 'police') {
    const whiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.2,
      roughness: 0.25,
      clearcoat: 0.9,
    });
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.03, 0.5, 1.85), whiteMat);
    doorPanel.position.set(0, 0.66, -0.05);
    bodyPivot.add(doorPanel);

    const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.32, 0.06, 1.45), whiteMat);
    roofPanel.position.set(0, dims.h + 0.02, -0.1);
    bodyPivot.add(roofPanel);
  }

  // Tinted greenhouse / windshield wrap
  const cabinW = dims.w - 0.28;
  const cabinL = kind === 'suv' ? dims.l * 0.54 : dims.l * 0.42;
  const cabinH = dims.h * 0.4;
  const cabinGeo = new THREE.BoxGeometry(cabinW, cabinH, cabinL);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.position.set(0, dims.h * 0.78 + 0.1, kind === 'suv' ? -0.32 : -0.15);
  bodyPivot.add(cabinMesh);

  // Front & rear bumpers / grille
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.96, 0.22, 0.18), trimMat);
  frontBumper.position.set(0, 0.36, dims.l * 0.5 + 0.02);
  bodyPivot.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.96, 0.22, 0.18), trimMat);
  rearBumper.position.set(0, 0.36, -dims.l * 0.5 - 0.02);
  bodyPivot.add(rearBumper);

  // Dual chrome exhaust tips
  for (const side of [-0.48, 0.48]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(side, 0.32, -dims.l * 0.5 - 0.06);
    bodyPivot.add(exhaust);
  }

  // Kind-specific silhouette accents
  if (kind === 'supercar' || kind === 'hypercar') {
    const wingPylonL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.22), trimMat);
    wingPylonL.position.set(-0.58, dims.h * 0.72 + 0.12, -dims.l * 0.44);
    const wingPylonR = wingPylonL.clone();
    wingPylonR.position.x = 0.58;
    const spoiler = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w - 0.04, 0.07, kind === 'hypercar' ? 0.42 : 0.34),
      kind === 'hypercar' ? trimMat : paintMat,
    );
    spoiler.position.set(0, dims.h * 0.85 + 0.14, -dims.l * 0.46);
    spoiler.castShadow = true;
    bodyPivot.add(wingPylonL, wingPylonR, spoiler);

    if (kind === 'hypercar') {
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.08, 0.07, 0.45), trimMat);
      splitter.position.set(0, 0.25, dims.l * 0.48);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.03, dims.l * 0.9),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 }),
      );
      stripe.position.set(0, dims.h * 0.66 + 0.16, 0);
      bodyPivot.add(splitter, stripe);
    }
  } else if (kind === 'muscle') {
    const blower = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.72), chromeMat);
    blower.position.set(0, dims.h * 0.65 + 0.18, dims.l * 0.22);
    bodyPivot.add(blower);
  } else if (kind === 'suv') {
    const rackL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 2.2), trimMat);
    rackL.position.set(-0.72, dims.h + 0.12, -0.35);
    const rackR = rackL.clone();
    rackR.position.x = 0.72;
    bodyPivot.add(rackL, rackR);
  } else if (kind === 'offroad') {
    const rollBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 0.14), trimMat);
    rollBar.position.set(0, dims.h + 0.25, -0.65);
    const lightBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.16, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.5 }),
    );
    lightBar.position.set(0, dims.h + 0.56, -0.62);
    const spareTire = buildWheel(0.46, 0.28);
    spareTire.rotation.y = Math.PI / 2;
    spareTire.position.set(0, 1.02, -dims.l * 0.52);
    bodyPivot.add(rollBar, lightBar, spareTire);
  }

  // Headlights & Taillights
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    emissive: 0xffe4b5,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a38,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  for (const side of [-dims.w * 0.33, dims.w * 0.33]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.08), headlightMat);
    hl.position.set(side, 0.58, dims.l * 0.5 + 0.04);
    bodyPivot.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.08), taillightMat);
    tl.position.set(side, 0.62, -dims.l * 0.5 - 0.04);
    bodyPivot.add(tl);
  }

  // Police Roof Lightbar
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
  if (kind === 'police') {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.28), trimMat);
    barBase.position.set(0, dims.h + 0.08, -0.05);
    bodyPivot.add(barBase);

    sirenRedMat = new THREE.MeshStandardMaterial({
      color: 0xff2442,
      emissive: 0xef4444,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    });
    sirenBlueMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    });
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.11, 0.24), sirenRedMat);
    redPod.position.set(-0.32, dims.h + 0.14, -0.05);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.11, 0.24), sirenBlueMat);
    bluePod.position.set(0.32, dims.h + 0.14, -0.05);
    bodyPivot.add(redPod, bluePod);
  }

  // 4 Wheels (front pair inside steering pivots)
  const trackX = dims.w * 0.48;
  const wheelZFront = dims.l * 0.31;
  const wheelZRear = -dims.l * 0.32;
  const wheelW = 0.28;

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(trackX, dims.wheelR, wheelZFront);
  const wFL = buildWheel(dims.wheelR, wheelW);
  frontLeftPivot.add(wFL);
  root.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(-trackX, dims.wheelR, wheelZFront);
  const wFR = buildWheel(dims.wheelR, wheelW);
  frontRightPivot.add(wFR);
  root.add(frontRightPivot);

  const wRL = buildWheel(dims.wheelR, wheelW);
  wRL.position.set(trackX, dims.wheelR, wheelZRear);
  root.add(wRL);

  const wRR = buildWheel(dims.wheelR, wheelW);
  wRR.position.set(-trackX, dims.wheelR, wheelZRear);
  root.add(wRR);

  // Seated NPC Driver & Player Driver inside the cabin
  const isCop = kind === 'police';
  const npcShirtPalette = [0x38bdf8, 0xfacc15, 0x34d399, 0xfb923c, 0xf472b6, 0xe2e8f0];
  const npcShirt = isCop ? 0x1e3a8a : npcShirtPalette[Math.abs(primaryHex) % npcShirtPalette.length];
  const skinPalette = [0xd49b78, 0xf1c27d, 0xc68642, 0x8d5524];
  const npcSkin = skinPalette[Math.abs(primaryHex) % skinPalette.length];
  const driverY = kind === 'supercar' ? 0.68 : kind === 'suv' ? 0.96 : 0.78;
  const driverZ = kind === 'suv' ? -0.15 : -0.02;

  const npcDriver = buildSeatedDriverMesh(npcShirt, npcSkin, isCop, true);
  npcDriver.group.scale.setScalar(0.84);
  npcDriver.group.position.set(0.36, driverY, driverZ);
  npcDriver.group.visible = false;

  const playerDriver = buildSeatedDriverMesh(0xf43f5e, 0xd49b78, false, true);
  playerDriver.group.scale.setScalar(0.84);
  playerDriver.group.position.set(0.36, driverY, driverZ);
  playerDriver.group.visible = false;

  bodyPivot.add(npcDriver.group, playerDriver.group);

  return {
    root,
    bodyPivot,
    frontLeftPivot,
    frontRightPivot,
    wheelMeshes: [wFL, wFR, wRL, wRR],
    headlightMat,
    taillightMat,
    npcDriverGroup: npcDriver.group,
    playerDriverGroup: playerDriver.group,
    playerDriverShirtMat: playerDriver.shirtMat,
    sirenRedMat,
    sirenBlueMat,
  };
}

export function buildCharacterMesh(
  shirtHex: number,
  pantsHex: number,
  skinHex: number,
  textures: ProceduralTexturePack,
  hasWoofer = false,
): CharacterRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68, metalness: 0.04 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.78, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.85, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x231a15, roughness: 0.8, metalness: 0.05 });
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 });

  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.82, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.56, 4, 8), pantsMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.75, 0.05);
    shoe.castShadow = true;
    pivot.add(leg, shoe);
    return pivot;
  };

  const leftLeg = makeLeg(0.15);
  const rightLeg = makeLeg(-0.15);
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 0.86, 0);
  root.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.3), shirtMat);
  chest.position.y = 0.31;
  chest.castShadow = true;
  torso.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skinMat);
  head.position.y = 0.79;
  head.castShadow = true;
  torso.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 0.82, -0.02);
  torso.add(hair);

  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), shadesMat);
  shades.position.set(0, 0.81, 0.16);
  torso.add(shades);

  const makeArm = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.56, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.38, 4, 8), shirtMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), skinMat);
    hand.position.y = -0.46;
    pivot.add(sleeve, hand);
    return pivot;
  };

  const leftArm = makeArm(0.36);
  const rightArm = makeArm(-0.36);
  torso.add(leftArm, rightArm);

  // Handheld Weapons attached to right hand (y = -0.46)
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.85 });
  const gunDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.3 });
  const gunWood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65, metalness: 0.1 });

  const weaponHold = new THREE.Group();
  weaponHold.position.set(0, -0.46, 0.08);
  rightArm.add(weaponHold);

  // Pistol
  const pistol = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.28), gunMetal);
  pSlide.position.set(0, 0.04, 0.1);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), gunDark);
  pGrip.position.set(0, -0.04, 0.01);
  pistol.add(pSlide, pGrip);
  pistol.visible = false;
  weaponHold.add(pistol);

  // Micro SMG
  const smg = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.36), gunMetal);
  sBody.position.set(0, 0.05, 0.14);
  const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.06), gunDark);
  sMag.position.set(0, -0.07, 0.16);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), gunMetal);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.05, 0.36);
  smg.add(sBody, sMag, sBarrel);
  smg.visible = false;
  weaponHold.add(smg);

  // Pump Shotgun
  const shotgun = new THREE.Group();
  const shReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.34), gunMetal);
  shReceiver.position.set(0, 0.05, 0.12);
  const shBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.48, 8), gunMetal);
  shBarrel.rotation.x = Math.PI / 2;
  shBarrel.position.set(0, 0.07, 0.42);
  const shPump = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.2), gunWood);
  shPump.position.set(0, 0.02, 0.34);
  const shStock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.22), gunWood);
  shStock.position.set(0, 0.02, -0.1);
  shotgun.add(shReceiver, shBarrel, shPump, shStock);
  shotgun.visible = false;
  weaponHold.add(shotgun);

  // Vice Carbine
  const carbine = new THREE.Group();
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.48), gunDark);
  cBody.position.set(0, 0.05, 0.18);
  const cBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), gunMetal);
  cBarrel.rotation.x = Math.PI / 2;
  cBarrel.position.set(0, 0.06, 0.52);
  const cMag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.08), gunMetal);
  cMag.position.set(0, -0.09, 0.24);
  carbine.add(cBody, cBarrel, cMag);
  carbine.visible = false;
  weaponHold.add(carbine);

  // Gold Magnum .50
  const gunGold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.94 });
  const gold_deagle = new THREE.Group();
  const gSlide = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.105, 0.36), gunGold);
  gSlide.position.set(0, 0.05, 0.14);
  const gGrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, 0.09), gunDark);
  gGrip.position.set(0, -0.04, 0.01);
  gold_deagle.add(gSlide, gGrip);
  gold_deagle.visible = false;
  weaponHold.add(gold_deagle);

  // Marksman Sniper Rifle
  const sniper = new THREE.Group();
  const snBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.54), gunDark);
  snBody.position.set(0, 0.05, 0.22);
  const snBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.58, 8), gunMetal);
  snBarrel.rotation.x = Math.PI / 2;
  snBarrel.position.set(0, 0.06, 0.68);
  const snScope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 8), gunMetal);
  snScope.rotation.x = Math.PI / 2;
  snScope.position.set(0, 0.14, 0.25);
  sniper.add(snBody, snBarrel, snScope);
  sniper.visible = false;
  weaponHold.add(sniper);

  // Vulcan 6-Barrel Rotary Minigun
  const minigun = new THREE.Group();
  const mDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10), gunDark);
  mDrum.rotation.x = Math.PI / 2;
  mDrum.position.set(0, 0.04, 0.16);
  const minigunBarrels = new THREE.Group();
  minigunBarrels.position.set(0, 0.04, 0.58);
  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2;
    const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.55, 6), gunMetal);
    brl.rotation.x = Math.PI / 2;
    brl.position.set(Math.cos(ang) * 0.065, Math.sin(ang) * 0.065, 0);
    minigunBarrels.add(brl);
  }
  const mClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 10), gunGold);
  mClamp.rotation.x = Math.PI / 2;
  mClamp.position.z = 0.18;
  minigunBarrels.add(mClamp);
  minigun.add(mDrum, minigunBarrels);
  minigun.visible = false;
  weaponHold.add(minigun);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 }),
  );
  muzzleFlash.position.set(0, 0.06, 0.72);
  muzzleFlash.visible = false;
  weaponHold.add(muzzleFlash);

  let wooferGroup: THREE.Group | undefined;
  let wooferCones: THREE.Mesh[] | undefined;
  let wooferLedMat: THREE.MeshStandardMaterial | undefined;

  if (hasWoofer) {
    wooferGroup = new THREE.Group();
    wooferGroup.position.set(0, 0.34, -0.22);
    const wBoxMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42, metalness: 0.6 });
    const wChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
    const wConeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.35 });
    wooferLedMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    });

    const wCase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.16), wBoxMat);
    wCase.castShadow = true;
    const wHandle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), wChromeMat);
    wHandle.position.set(0, 0.18, 0);
    const wEq = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.03), wooferLedMat);
    wEq.position.set(0, 0.05, -0.082);
    wooferGroup.add(wCase, wHandle, wEq);

    wooferCones = [];
    const coneGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.04, 14);
    coneGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.17, 0.17]) {
      const cone = new THREE.Mesh(coneGeo, wConeMat);
      cone.position.set(sx, 0, -0.082);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 8, 16), wChromeMat);
      ring.position.set(sx, 0, -0.09);
      wooferGroup.add(cone, ring);
      wooferCones.push(cone);
    }
    torso.add(wooferGroup);
  }

  return {
    root,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shirtMat,
    pantsMat,
    shoeMat,
    weaponMeshes: { pistol, smg, shotgun, carbine, gold_deagle, sniper, minigun },
    minigunBarrels,
    muzzleFlash,
    wooferGroup,
    wooferCones,
    wooferLedMat,
  };
}

export function buildArtDecoBuilding(
  w: number,
  d: number,
  h: number,
  pastelHex: number,
  accentHex: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: pastelHex,
    map: textures.buildingArtDeco,
    emissive: 0xffffff,
    emissiveMap: textures.buildingEmissive,
    emissiveIntensity: 0.2,
    roughness: 0.68,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.52,
    metalness: 0.12,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  // Main tower block
  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  main.position.y = h * 0.5;
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  // Ground colonnade podium
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 3.2, d + 0.6), trimMat);
  podium.position.y = 1.6;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Stepped Art Deco parapet crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.2, d * 0.72), trimMat);
  crown.position.y = h + 1.1;
  crown.castShadow = true;
  group.add(crown);

  // Subtle horizontal neon trim band near roofline
  const neonBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.38, d + 0.16), neonMat);
  neonBand.position.y = h - 0.6;
  group.add(neonBand);

  // Rooftop mechanical unit
  const mech = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.28, 1.4, d * 0.28),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75, metalness: 0.4 }),
  );
  mech.position.set(w * 0.14, h + 2.6, -d * 0.14);
  group.add(mech);

  return group;
}

export function buildSkyscraper(
  w: number,
  d: number,
  h: number,
  tintHex: number,
  accentHex: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();

  const glassMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    map: textures.buildingTower,
    emissive: 0xffffff,
    emissiveMap: textures.buildingEmissive,
    emissiveIntensity: 0.32,
    roughness: 0.16,
    metalness: 0.82,
    envMapIntensity: 1.45,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.25,
  });

  const beaconMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 5.5, d + 1.0), stoneMat);
  podium.position.y = 2.75;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  const lowerH = h * 0.7;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), glassMat);
  shaft.position.y = lowerH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  const upperH = h * 0.3;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, upperH, d * 0.76), glassMat);
  upper.position.y = lowerH + upperH * 0.5;
  upper.castShadow = true;
  group.add(upper);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.79, 0.5, d * 0.79), beaconMat);
  crown.position.y = h + 0.25;
  group.add(crown);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 6.5, 8), stoneMat);
  spire.position.y = h + 3.5;
  group.add(spire);

  return group;
}

export function buildResidentialHouse(
  w: number,
  d: number,
  wallH: number,
  wallHex: number,
  roofHex: number,
  accentHex: number,
  textures: ProceduralTexturePack,
  isPlayerHome = false,
): THREE.Group {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.55,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofHex,
    roughness: 0.72,
    metalness: 0.1,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a2d,
    roughness: 0.8,
    metalness: 0.05,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveMap: textures.buildingEmissive,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.15,
  });

  // Raised concrete foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.34, d + 0.5), trimMat);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main stucco house walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
  walls.position.y = 0.34 + wallH * 0.5;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Hipped pitched roof (4-sided cone rotated 45 deg + scaled to match w & d)
  const roofH = isPlayerHome ? 2.5 : 1.85;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1, roofH, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set((w + 1.2) / Math.SQRT2, 1, (d + 1.2) / Math.SQRT2);
  roof.position.y = 0.34 + wallH + roofH * 0.5;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Chimney
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.5, 0.75),
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 }),
  );
  chimney.position.set(-w * 0.24, 0.34 + wallH + roofH * 0.55, -d * 0.2);
  chimney.castShadow = true;
  group.add(chimney);

  // Windows on all 4 facades (1 story or 2 stories if wallH > 4.6)
  const stories = wallH > 4.6 ? 2 : 1;
  for (let s = 0; s < stories; s++) {
    const wy = 1.65 + s * 2.45;
    for (const sideZ of [-d * 0.5 - 0.04, d * 0.5 + 0.04]) {
      for (const wx of [-w * 0.26, w * 0.26]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 0.09), windowGlowMat);
        win.position.set(wx, wy, sideZ);
        group.add(win);
      }
    }
    for (const sideX of [-w * 0.5 - 0.04, w * 0.5 + 0.04]) {
      for (const wz of [-d * 0.25, d * 0.25]) {
        if (s === 0 && sideX > 0 && Math.abs(wz) < 1.3) continue; // leave space for front door
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.15, 1.45), windowGlowMat);
        win.position.set(sideX, wy, wz);
        group.add(win);
      }
    }
  }

  // Front Door & Covered Porch facing +X
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.25), woodMat);
  door.position.set(w * 0.5 + 0.04, 1.45, 0);
  group.add(door);

  const porchW = isPlayerHome ? 2.8 : 1.9;
  const porchD = Math.min(d * 0.65, isPlayerHome ? 6.4 : 4.2);
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.32, porchD), trimMat);
  porchDeck.position.set(w * 0.5 + porchW * 0.5, 0.16, 0);
  porchDeck.receiveShadow = true;
  group.add(porchDeck);

  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.35, 0.22, porchD + 0.3), roofMat);
  porchAwning.position.set(w * 0.5 + porchW * 0.5, 3.15, 0);
  porchAwning.castShadow = true;
  group.add(porchAwning);

  for (const pz of [-porchD * 0.42, porchD * 0.42]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.85, 8), trimMat);
    col.position.set(w * 0.5 + porchW - 0.2, 1.65, pz);
    col.castShadow = true;
    group.add(col);
  }

  // Warm porch lantern
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: accentHex,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );
  lantern.position.set(w * 0.5 + 0.35, 2.75, 1.0);
  group.add(lantern);

  if (isPlayerHome) {
    // Attached Carport / Garage wing on South side of Player's Villa
    const garage = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 3.2, 4.4), wallMat);
    garage.position.set(0.8, 1.94, d * 0.5 + 2.2);
    garage.castShadow = true;
    garage.receiveShadow = true;
    const garageDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 3.3), trimMat);
    garageDoor.position.set(0.8 + w * 0.36 + 0.04, 1.55, d * 0.5 + 2.2);
    const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.26, 4.8), roofMat);
    garageRoof.position.set(0.8, 3.65, d * 0.5 + 2.2);
    garageRoof.castShadow = true;

    // Upper Balcony Trim + Neon Coastal Strip
    const trimBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.14, 0.24, d + 0.14),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    );
    trimBand.position.y = 0.34 + wallH - 0.15;

    // Glowing Home Safehouse Beacon Ring on front porch steps
    const homeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    homeRing.rotation.x = -Math.PI / 2;
    homeRing.position.set(w * 0.5 + porchW + 1.4, 0.08, 0);

    group.add(garage, garageDoor, garageRoof, trimBand, homeRing);
  }

  return group;
}

export function buildStuntRamp(
  width: number,
  length: number,
  height: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-length * 0.5, 0);
  shape.lineTo(length * 0.5, 0);
  shape.lineTo(length * 0.5, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -width * 0.5);
  // Rotate so ramp climbs along +Z
  geo.rotateY(-Math.PI / 2);

  const rampMat = new THREE.MeshStandardMaterial({
    map: textures.rampStripes,
    roughness: 0.55,
    metalness: 0.2,
  });
  const mesh = new THREE.Mesh(geo, rampMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.6,
    roughness: 0.35,
  });
  for (const side of [-width * 0.48, width * 0.48]) {
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.6), railMat);
    beacon.position.set(side, height + 0.12, length * 0.46);
    group.add(beacon);
  }

  return group;
}

export function buildBriefcaseMesh(): THREE.Group {
  const group = new THREE.Group();
  const caseMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.65,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.7,
    roughness: 0.2,
    metalness: 0.9,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.32), caseMat);
  body.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16, Math.PI), trimMat);
  handle.position.y = 0.34;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.35), trimMat);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.65;

  group.add(body, handle, band, ring);
  return group;
}

const SHIP_SPECS: Record<
  ShipKind,
  {
    name: string;
    length: number;
    width: number;
    hullHeight: number;
    deckY: number;
    hullColor: number;
    lowerHullColor: number;
    deckColor: number;
    clearcoat: number;
  }
> = {
  cargo: {
    name: 'Atlantic Freighter',
    length: 34,
    width: 7.6,
    hullHeight: 3.2,
    deckY: 3.46,
    hullColor: 0x1e293b,
    lowerHullColor: 0x991b1b,
    deckColor: 0x334155,
    clearcoat: 0.3,
  },
  yacht: {
    name: 'Serenity Mega-Yacht',
    length: 28,
    width: 6.8,
    hullHeight: 2.65,
    deckY: 2.86,
    hullColor: 0xf8fafc,
    lowerHullColor: 0x1e3a8a,
    deckColor: 0xb48454,
    clearcoat: 1.0,
  },
  cruise: {
    name: 'Leonida Star Cruise',
    length: 42,
    width: 9.4,
    hullHeight: 3.4,
    deckY: 3.64,
    hullColor: 0xf8fafc,
    lowerHullColor: 0x0284c7,
    deckColor: 0x0ea5e9,
    clearcoat: 0.9,
  },
  tanker: {
    name: 'Horizon Oil Tanker',
    length: 38,
    width: 8.2,
    hullHeight: 3.1,
    deckY: 3.34,
    hullColor: 0x0f172a,
    lowerHullColor: 0xb91c1c,
    deckColor: 0xc2410c,
    clearcoat: 0.35,
  },
  coastguard: {
    name: 'Vice Patrol Cutter',
    length: 26,
    width: 6.2,
    hullHeight: 2.55,
    deckY: 2.74,
    hullColor: 0xf8fafc,
    lowerHullColor: 0xea580c,
    deckColor: 0x475569,
    clearcoat: 0.85,
  },
  trawler: {
    name: 'Bayou Trawler',
    length: 22,
    width: 6.0,
    hullHeight: 2.25,
    deckY: 2.45,
    hullColor: 0x0f766e,
    lowerHullColor: 0x7f1d1d,
    deckColor: 0x855836,
    clearcoat: 0.25,
  },
};

export function buildLargeShipMesh(
  kind: ShipKind,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): LargeShipRig {
  const spec = SHIP_SPECS[kind];
  const root = new THREE.Group();
  const hullPivot = new THREE.Group();
  root.add(hullPivot);

  const length = spec.length;
  const width = spec.width;
  const deckY = spec.deckY;
  const cabinObstacles: ShipBoxObstacle[] = [];
  const npcCrew: ShipCrewMember[] = [];

  // Soft water contact shadow beneath ship hull
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.45, length * 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.38,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  root.add(shadow);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: spec.hullColor,
    roughness: spec.clearcoat > 0.7 ? 0.18 : 0.48,
    metalness: spec.clearcoat > 0.7 ? 0.15 : 0.42,
    clearcoat: spec.clearcoat,
    clearcoatRoughness: 0.1,
  });
  const lowerHullMat = new THREE.MeshStandardMaterial({
    color: spec.lowerHullColor,
    roughness: 0.52,
    metalness: 0.25,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: spec.deckColor,
    roughness: 0.76,
    metalness: 0.08,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.32,
    metalness: 0.18,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.9,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1524,
    roughness: 0.08,
    metalness: 0.15,
    transmission: isSoftwareGl ? 0 : 0.45,
    transparent: true,
    opacity: isSoftwareGl ? 0.8 : 0.9,
    clearcoat: 1.0,
  });
  const cabinGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  // Sculpted beveled ship hull profile
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-length * 0.46, 0.2);
  hullShape.lineTo(length * 0.36, 0.2);
  hullShape.lineTo(length * 0.52, spec.hullHeight - 0.1);
  hullShape.lineTo(length * 0.3, spec.hullHeight);
  hullShape.lineTo(-length * 0.48, spec.hullHeight - 0.3);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    steps: 1,
    depth: width - 0.4,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.22,
    bevelSegments: 2,
  });
  hullGeo.center();
  hullGeo.rotateY(Math.PI / 2);
  const mainHull = new THREE.Mesh(hullGeo, hullMat);
  mainHull.position.y = spec.hullHeight * 0.56;
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  hullPivot.add(mainHull);

  // Lower anti-fouling waterline band
  const lowerHull = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.12, 0.9, length * 0.9),
    lowerHullMat,
  );
  lowerHull.position.set(0, 0.42, -0.3);
  hullPivot.add(lowerHull);

  // Main walkable deck
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.88, 0.22, length * 0.86),
    deckMat,
  );
  deck.position.set(0, deckY - 0.11, -0.3);
  deck.receiveShadow = true;
  hullPivot.add(deck);

  // Perimeter deck safety rails (low waist rails with stern/mid boarding gap)
  const railW = width * 0.86;
  const railL = length * 0.82;
  for (const sx of [-railW * 0.5, railW * 0.5]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, railL), whiteTrimMat);
    rail.position.set(sx, deckY + 0.27, -0.3);
    hullPivot.add(rail);
  }
  const bowRail = new THREE.Mesh(new THREE.BoxGeometry(railW * 0.72, 0.55, 0.08), whiteTrimMat);
  bowRail.position.set(0, deckY + 0.27, railL * 0.5 - 0.2);
  hullPivot.add(bowRail);

  const addCrew = (
    shirt: number,
    pants: number,
    skin: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    patrolAmp = 0,
    patrolAxis: 'x' | 'z' = 'z',
  ) => {
    const rig = buildCharacterMesh(shirt, pants, skin, textures);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    hullPivot.add(rig.root);
    npcCrew.push({
      rig,
      baseX: x,
      baseZ: z,
      baseY: y,
      baseRotY: rotY,
      patrolAmp,
      patrolAxis,
      phase: Math.random() * Math.PI * 2,
    });
  };

  // Radar mast group (animated spinning radar bar)
  const radarMesh = new THREE.Group();
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.32), whiteTrimMat);
  radarMesh.add(radarBar);

  let boardPos = { x: 0, z: -length * 0.36 };
  let helmPos = { x: 0, y: deckY, z: -length * 0.16 };

  if (kind === 'cargo') {
    // Stacked containers down center with walkable aisles on both sides + open aft/bow decks
    const containerPalette = [0xdc2626, 0x0d9488, 0xd97706, 0x2563eb, 0x059669, 0x475569];
    let cIdx = 0;
    for (const cz of [8.2, 2.2, -3.8]) {
      for (const cx of [-1.45, 1.45]) {
        const layers = cIdx % 3 === 0 ? 2 : 1;
        for (let ly = 0; ly < layers; ly++) {
          const contMat = new THREE.MeshStandardMaterial({
            color: containerPalette[cIdx % containerPalette.length],
            roughness: 0.62,
            metalness: 0.32,
          });
          const cont = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 5.0), contMat);
          cont.position.set(cx, deckY + 1.0 + ly * 2.05, cz);
          cont.castShadow = true;
          cont.receiveShadow = true;
          hullPivot.add(cont);
          cIdx++;
        }
      }
    }
    cabinObstacles.push({ x: 0, z: 2.2, halfW: 2.75, halfD: 8.6 });

    // Aft Bridge Superstructure
    const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 4.4, 4.8), whiteTrimMat);
    bridgeBase.position.set(0, deckY + 2.2, -11.5);
    bridgeBase.castShadow = true;
    cabinObstacles.push({ x: 0, z: -11.5, halfW: width * 0.4, halfD: 2.5 });

    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 1.5, 3.6), whiteTrimMat);
    bridgeDeck.position.set(0, deckY + 5.1, -11.2);
    bridgeDeck.castShadow = true;
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.95, 3.1), glassMat);
    bridgeGlass.position.set(0, deckY + 5.25, -10.8);
    const bridgeGlow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.75, 2.6), cabinGlowMat);
    bridgeGlow.position.set(0, deckY + 5.25, -11.0);

    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 3.2, 12), lowerHullMat);
    funnel.position.set(0, deckY + 5.8, -13.9);
    const funnelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.55, 12), hullMat);
    funnelTop.position.set(0, deckY + 7.4, -13.9);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 3.8, 8), chromeMat);
    mast.position.set(0, deckY + 7.7, -11.2);
    radarMesh.position.set(0, deckY + 9.2, -11.2);

    const helmStand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 8), chromeMat);
    helmStand.position.set(2.4, deckY + 4.9, -9.95);
    const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 16), chromeMat);
    helmWheel.position.set(2.4, deckY + 5.45, -9.9);
    helmWheel.rotation.x = 0.3;

    // Deck helm console forward of bridge so player can walk right up
    const deckHelm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.65), whiteTrimMat);
    deckHelm.position.set(0, deckY + 0.5, -8.3);
    hullPivot.add(bridgeBase, bridgeDeck, bridgeGlass, bridgeGlow, funnel, funnelTop, mast, radarMesh, helmStand, helmWheel, deckHelm);

    boardPos = { x: 0, z: -7.2 };
    helmPos = { x: 0, y: deckY, z: -8.9 };

    addCrew(0xf8fafc, 0x0f172a, 0xd49b78, 2.4, deckY + 4.4, -10.4, 0);
    addCrew(0xf97316, 0x1e293b, 0xc68642, -1.2, deckY, 12.6, 0.2, 1.4, 'x');
    addCrew(0x38bdf8, 0x0f172a, 0xf1c27d, 3.1, deckY, 1.5, 0, 3.2, 'z');
    addCrew(0xfacc15, 0x1e293b, 0x8d5524, -3.1, deckY, -2.5, Math.PI, 2.8, 'z');
  } else if (kind === 'yacht') {
    const mainSaloon = new THREE.Mesh(new THREE.BoxGeometry(width * 0.64, 2.2, 11.5), whiteTrimMat);
    mainSaloon.position.set(0, deckY + 1.1, -2.0);
    mainSaloon.castShadow = true;
    cabinObstacles.push({ x: 0, z: -2.0, halfW: width * 0.33, halfD: 5.8 });

    const saloonWindows = new THREE.Mesh(new THREE.BoxGeometry(width * 0.67, 1.1, 9.8), glassMat);
    saloonWindows.position.set(0, deckY + 1.25, -1.7);
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 1.5, 8.2), whiteTrimMat);
    upperDeck.position.set(0, deckY + 2.95, -2.7);
    upperDeck.castShadow = true;
    const upperGlow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.48, 0.7, 6.8), cabinGlowMat);
    upperGlow.position.set(0, deckY + 2.95, -2.5);

    const heliPad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 }),
    );
    heliPad.position.set(0, deckY + 0.04, 7.6);
    const heliRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.75, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
    );
    heliRing.rotation.x = -Math.PI / 2;
    heliRing.position.set(0, deckY + 0.1, 7.6);

    const arch = new THREE.Mesh(new THREE.BoxGeometry(width * 0.58, 1.8, 0.6), whiteTrimMat);
    arch.position.set(0, deckY + 4.45, -4.1);
    radarMesh.position.set(0, deckY + 5.6, -4.1);

    const helmConsole = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.7), whiteTrimMat);
    helmConsole.position.set(0, deckY + 4.15, -0.2);

    hullPivot.add(mainSaloon, saloonWindows, upperDeck, upperGlow, heliPad, heliRing, arch, radarMesh, helmConsole);

    boardPos = { x: 0, z: -10.0 };
    helmPos = { x: 0, y: deckY + 3.7, z: -0.9 };

    addCrew(0xffffff, 0x1e293b, 0xd49b78, 0, deckY + 3.7, -0.9, 0);
    addCrew(0xf472b6, 0xf8fafc, 0xf1c27d, 1.5, deckY, 9.6, -0.5, 1.1, 'x');
    addCrew(0x38bdf8, 0x0f172a, 0xc68642, -1.7, deckY, -10.5, Math.PI * 0.8, 1.2, 'x');
    addCrew(0xfacc15, 0x334155, 0xd49b78, 2.55, deckY, -1.5, 0, 2.4, 'z');
  } else if (kind === 'cruise') {
    // 42m Resort Cruise Liner with Lido Pool, Lifeboats & Multi-tier Suites
    const superLower = new THREE.Mesh(new THREE.BoxGeometry(width * 0.74, 2.8, 19.5), whiteTrimMat);
    superLower.position.set(0, deckY + 1.4, 2.5);
    superLower.castShadow = true;
    cabinObstacles.push({ x: 0, z: 2.5, halfW: width * 0.38, halfD: 9.8 });

    const suiteGlass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 1.1, 18.0), glassMat);
    suiteGlass.position.set(0, deckY + 1.65, 2.5);
    const superUpper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.64, 2.4, 15.0), whiteTrimMat);
    superUpper.position.set(0, deckY + 4.0, 2.0);
    superUpper.castShadow = true;
    const upperGlow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, 0.9, 13.5), cabinGlowMat);
    upperGlow.position.set(0, deckY + 4.1, 2.0);

    // Panoramic Sky Bridge
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 1.5, 3.8), whiteTrimMat);
    bridge.position.set(0, deckY + 5.95, 7.6);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.95, 3.4), glassMat);
    bridgeGlass.position.set(0, deckY + 6.1, 7.9);

    // Twin Cruise Funnels
    for (const fz of [-1.2, -4.6]) {
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 3.1, 12), lowerHullMat);
      funnel.position.set(0, deckY + 6.6, fz);
      hullPivot.add(funnel);
    }
    radarMesh.position.set(0, deckY + 7.5, 7.6);

    // Glowing Turquoise Lido Pool on open aft deck
    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.44, 0.14, 5.2),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.75,
        roughness: 0.1,
      }),
    );
    pool.position.set(0, deckY + 0.06, -11.8);

    // Orange Lifeboats hung along upper side davits
    const lifeboatMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    for (const sx of [-width * 0.43, width * 0.43]) {
      for (const lz of [-2.5, 3.5]) {
        const lb = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 2.4, 4, 8), lifeboatMat);
        lb.rotation.x = Math.PI / 2;
        lb.position.set(sx, deckY + 3.1, lz);
        hullPivot.add(lb);
      }
    }

    hullPivot.add(superLower, suiteGlass, superUpper, upperGlow, bridge, bridgeGlass, radarMesh, pool);

    boardPos = { x: 0, z: -15.8 };
    helmPos = { x: 0, y: deckY + 5.2, z: 7.4 };

    addCrew(0xffffff, 0x0f172a, 0xd49b78, 3.5, deckY + 5.2, 7.4, 0);
    addCrew(0xf472b6, 0xf8fafc, 0xf1c27d, -2.8, deckY, -11.5, Math.PI * 0.5, 2.4, 'z');
    addCrew(0x38bdf8, 0x1e293b, 0xc68642, 2.8, deckY, -12.5, -Math.PI * 0.5, 2.2, 'z');
    addCrew(0xfacc15, 0x0f172a, 0x8d5524, 0, deckY, -16.2, 0, 2.0, 'x');
    addCrew(0x34d399, 0x334155, 0xd49b78, 3.85, deckY, 2.0, 0, 4.2, 'z');
    addCrew(0xfb923c, 0x1e293b, 0xf1c27d, -3.85, deckY, 3.5, Math.PI, 4.0, 'z');
  } else if (kind === 'tanker') {
    // 38m Harbor Energy Tanker with Cylindrical Tanks, Pipeline Spine & Catwalk
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.55 });
    for (const tz of [9.5, 3.0, -3.5]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 4.8, 16), tankMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(0, deckY + 1.45, tz);
      tank.castShadow = true;
      hullPivot.add(tank);
    }
    cabinObstacles.push({ x: 0, z: 3.0, halfW: 2.05, halfD: 9.2 });

    // Twin silver pipeline spine + orange aft bridge
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 22, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(0, deckY + 3.45, 2.5);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 4.6, 5.0), whiteTrimMat);
    bridge.position.set(0, deckY + 2.3, -12.8);
    bridge.castShadow = true;
    cabinObstacles.push({ x: 0, z: -12.8, halfW: width * 0.42, halfD: 2.6 });

    const bridgeGlow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.85, 3.2), cabinGlowMat);
    bridgeGlow.position.set(0, deckY + 4.1, -12.2);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 3.0, 12), lowerHullMat);
    funnel.position.set(0, deckY + 5.8, -14.8);
    radarMesh.position.set(0, deckY + 6.4, -12.2);

    hullPivot.add(pipe, bridge, bridgeGlow, funnel, radarMesh);

    boardPos = { x: 2.8, z: -8.6 };
    helmPos = { x: 0, y: deckY + 4.6, z: -11.5 };

    addCrew(0xf8fafc, 0x0f172a, 0xd49b78, 2.5, deckY + 4.6, -11.6, 0);
    addCrew(0xfacc15, 0x1e293b, 0x8d5524, 2.85, deckY, 2.5, 0, 4.5, 'z');
    addCrew(0xf97316, 0x1e293b, 0xc68642, -2.85, deckY, 4.0, Math.PI, 4.2, 'z');
    addCrew(0xfacc15, 0x0f172a, 0xf1c27d, 0, deckY, 13.8, 0, 1.2, 'x');
  } else if (kind === 'coastguard') {
    // 26m White & Orange-Striped Patrol Cutter
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
    const blueMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    for (const sx of [-width * 0.49, width * 0.49]) {
      const slash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 4.5), stripeMat);
      slash.position.set(sx, deckY - 1.1, 4.2);
      slash.rotation.x = -0.35;
      hullPivot.add(slash);
    }

    // Command Superstructure + Strobe Mast
    const pilothouse = new THREE.Mesh(new THREE.BoxGeometry(width * 0.6, 2.3, 7.6), whiteTrimMat);
    pilothouse.position.set(0, deckY + 1.15, 0.5);
    pilothouse.castShadow = true;
    cabinObstacles.push({ x: 0, z: 0.5, halfW: width * 0.31, halfD: 3.9 });

    const houseGlass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 0.9, 6.2), glassMat);
    houseGlass.position.set(0, deckY + 1.55, 0.8);
    const strobe = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.35), blueMat);
    strobe.position.set(0, deckY + 2.45, 2.2);
    radarMesh.position.set(0, deckY + 3.4, -0.5);

    // Foredeck water cannon turret + aft inflatable rescue craft
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.85, 10), whiteTrimMat);
    turret.position.set(0, deckY + 0.42, 8.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 8), chromeMat);
    barrel.rotation.x = Math.PI * 0.42;
    barrel.position.set(0, deckY + 0.88, 8.85);
    const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 2.4, 4, 8), stripeMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(0, deckY + 0.5, -7.8);

    hullPivot.add(pilothouse, houseGlass, strobe, radarMesh, turret, barrel, rib);

    boardPos = { x: 2.0, z: -6.4 };
    helmPos = { x: 0, y: deckY + 2.3, z: 1.6 };

    addCrew(0x1e3a8a, 0x0f172a, 0xd49b78, 0, deckY + 2.3, 1.6, 0);
    addCrew(0x1e3a8a, 0x0f172a, 0xf1c27d, 2.2, deckY, 2.5, 0, 2.5, 'z');
    addCrew(0xf97316, 0x1e293b, 0x8d5524, -2.2, deckY, -4.5, Math.PI, 2.2, 'z');
    addCrew(0x1e3a8a, 0x0f172a, 0xc68642, 0, deckY, 6.2, 0, 1.0, 'x');
  } else {
    // 22m Bayou Deep-Sea Trawler with Forward Wheelhouse & Aft A-Frame Net Gantry
    const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 2.6, 5.2), whiteTrimMat);
    wheelhouse.position.set(0, deckY + 1.3, 4.4);
    wheelhouse.castShadow = true;
    cabinObstacles.push({ x: 0, z: 4.4, halfW: width * 0.32, halfD: 2.7 });

    const houseGlass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.64, 0.9, 4.2), glassMat);
    houseGlass.position.set(0, deckY + 1.9, 4.6);
    const houseGlow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.5, 0.65, 3.4), cabinGlowMat);
    houseGlow.position.set(0, deckY + 1.9, 4.5);
    radarMesh.position.set(0, deckY + 3.2, 4.2);

    // Rust-orange A-frame gantry + fishing net spool on aft working deck
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65, metalness: 0.35 });
    for (const sx of [-width * 0.36, width * 0.36]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.4, 8), gantryMat);
      leg.position.set(sx, deckY + 2.1, -7.8);
      hullPivot.add(leg);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.32, 0.32), gantryMat);
    crossBeam.position.set(0, deckY + 4.3, -7.8);
    const netDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 2.4, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }),
    );
    netDrum.rotation.z = Math.PI / 2;
    netDrum.position.set(0, deckY + 0.8, -5.6);

    hullPivot.add(wheelhouse, houseGlass, houseGlow, radarMesh, crossBeam, netDrum);

    boardPos = { x: 0, z: -2.2 };
    helmPos = { x: 0, y: deckY + 2.6, z: 4.4 };

    addCrew(0xfacc15, 0x1e293b, 0xd49b78, 0, deckY + 2.6, 4.4, 0);
    addCrew(0xf97316, 0x0f172a, 0xc68642, -1.6, deckY, -2.5, 0, 1.4, 'x');
    addCrew(0x38bdf8, 0x1e293b, 0x8d5524, 1.7, deckY, -3.8, Math.PI, 1.8, 'z');
  }

  // Port (Red) & Starboard (Green) Marine Navigation Lights + Masthead Light
  const navY = deckY + 2.8;
  const portLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 }),
  );
  portLight.position.set(width * 0.45, navY, 0);
  const starboardLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 2.2 }),
  );
  starboardLight.position.set(-width * 0.45, navY, 0);
  const mastHeadLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 8, 8),
    cabinGlowMat,
  );
  mastHeadLight.position.copy(radarMesh.position).add(new THREE.Vector3(0, 0.45, 0));
  hullPivot.add(portLight, starboardLight, mastHeadLight);

  return {
    name: spec.name,
    root,
    hullPivot,
    radarMesh,
    cabinGlowMat,
    halfWidth: width * 0.5,
    halfLength: length * 0.5,
    deckY,
    walkBounds: {
      halfW: width * 0.42,
      minZ: -length * 0.42,
      maxZ: length * 0.4,
    },
    cabinObstacles,
    boardPos,
    helmPos,
    npcCrew,
  };
}

export interface AirplaneRig {
  root: THREE.Group;
  strobeWhiteMat: THREE.MeshStandardMaterial;
  wingStrobeMat: THREE.MeshStandardMaterial;
}

export function buildAirplaneMesh(): AirplaneRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.25,
    clearcoat: 1.0,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.35,
    metalness: 0.2,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.35,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.3,
    metalness: 0.85,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde047,
    emissiveIntensity: 1.1,
  });

  // Sleek fuselage aligned along +Z
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.88, 12.5, 14), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.92, 3.0, 14), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 7.75;
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.88, 2.8, 14), bodyMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.z = -7.65;

  // Cockpit visor + glowing passenger window strips
  const cockpit = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.42, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.8 }),
  );
  cockpit.position.set(0, 0.45, 6.7);
  for (const sx of [-0.9, 0.9]) {
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 9.2), windowGlowMat);
    winStrip.position.set(sx, 0.18, 0.5);
    const cheatline = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 11.4), stripeMat);
    cheatline.position.set(sx, -0.05, 0.2);
    root.add(winStrip, cheatline);
  }

  // Swept main wings
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 2.6), bodyMat);
    wing.position.set(side * 4.1, -0.25, 0.2);
    wing.rotation.y = side * -0.28;
    wing.rotation.z = side * 0.05;
    root.add(wing);

    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.8, 0.9), stripeMat);
    winglet.position.set(side * 7.5, 0.25, -0.75);
    root.add(winglet);

    // Underwing jet engine pod
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 2.2, 10), metalMat);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(side * 2.9, -0.68, 0.7);
    root.add(eng);
  }

  // Vertical stabilizer & horizontal tailplane
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 2.4), accentMat);
  tailFin.position.set(0, 1.6, -6.3);
  tailFin.rotation.x = -0.35;
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 1.3), bodyMat);
  hStab.position.set(0, 0.3, -6.8);

  // Port (red), starboard (green), and pulsing white tail/belly strobes
  const portLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 }),
  );
  portLight.position.set(7.55, 0.55, -0.75);
  const starLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 2.5 }),
  );
  starLight.position.set(-7.55, 0.55, -0.75);

  const strobeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf8fafc,
    emissiveIntensity: 3.0,
  });
  const wingStrobeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 2.0,
  });
  const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), strobeWhiteMat);
  tailStrobe.position.set(0, 3.0, -7.1);
  const bellyBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), wingStrobeMat);
  bellyBeacon.position.set(0, -1.0, 0.4);

  root.add(fuselage, nose, tailCone, cockpit, tailFin, hStab, portLight, starLight, tailStrobe, bellyBeacon);
  return { root, strobeWhiteMat, wingStrobeMat };
}

export function buildBeggarPropsMesh(): THREE.Group {
  const g = new THREE.Group();
  // Small woven mat
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.04, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.95 }),
  );
  matMesh.position.set(0, 0.03, 0.1);

  // Brass / tin begging bowl with glinting coins
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.14, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.75 }),
  );
  bowl.position.set(0, 0.11, 0.62);
  const coins = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.03, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35, metalness: 0.85 }),
  );
  coins.position.set(0, 0.16, 0.62);

  // Cardboard plea sign propped beside the bowl
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.38, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.9 }),
  );
  signBoard.position.set(0.42, 0.22, 0.48);
  signBoard.rotation.set(-0.35, -0.35, 0);

  g.add(matMesh, bowl, coins, signBoard);
  return g;
}

export function buildPoliceStationMesh(textures: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.84, metalness: 0.08 });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.buildingArtDeco,
    roughness: 0.55,
    metalness: 0.12,
  });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.42, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.42,
    roughness: 0.15,
    metalness: 0.6,
  });
  const blueNeonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x2563eb,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const redBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
  });

  // Precinct concrete plaza pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(38, 0.14, 38), concreteMat);
  pad.position.y = 0.07;
  pad.receiveShadow = true;
  g.add(pad);

  // Main Precinct Building (positioned slightly north so patrol cars park cleanly in front)
  const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(24, 9.5, 16), wallMat);
  mainBlock.position.set(0, 4.75, -5.0);
  mainBlock.castShadow = true;
  mainBlock.receiveShadow = true;
  g.add(mainBlock);

  // Police Blue Architectural Band & Illuminated Signage Canopy facing South (+Z)
  const band = new THREE.Mesh(new THREE.BoxGeometry(24.4, 1.4, 16.4), navyMat);
  band.position.set(0, 8.6, -5.0);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.5, 3.6), navyMat);
  canopy.position.set(0, 3.8, 4.6);
  canopy.castShadow = true;
  const neonSign = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.55, 0.25), blueNeonMat);
  neonSign.position.set(0, 4.35, 6.25);

  // Lobby glass entrance & side garage bays
  const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.4, 0.3), glassMat);
  lobbyGlass.position.set(0, 1.8, 3.05);
  for (const sx of [-8.2, 8.2]) {
    const garageDoor = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 3.2, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.65 }),
    );
    garageDoor.position.set(sx, 1.7, 3.05);
    g.add(garageDoor);
  }

  // Rooftop Helipad + Radio Comms Tower + Twin Police Beacons
  const heliPad = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.8, 0.22, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
  );
  heliPad.position.set(-4.5, 9.6, -5.0);
  const heliRing = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 3.9, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
  );
  heliRing.rotation.x = -Math.PI / 2;
  heliRing.position.set(-4.5, 9.73, -5.0);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.35, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 }),
  );
  mast.position.set(6.5, 12.1, -5.0);
  const mastTip = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), redBeaconMat);
  mastTip.position.set(6.5, 14.8, -5.0);

  for (const bx of [-5.2, 5.2]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), blueNeonMat);
    b.position.set(bx, 4.35, 6.2);
    g.add(b);
  }

  g.add(band, canopy, neonSign, lobbyGlass, heliPad, heliRing, mast, mastTip);
  return g;
}

export function buildAirportMesh(textures: ProceduralTexturePack): {
  group: THREE.Group;
  radarDish: THREE.Group;
  runwayLightsMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const tarmacMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    normalMap: textures.asphaltNormal,
    roughness: 0.88,
    metalness: 0.06,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.15 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.38,
    roughness: 0.12,
    metalness: 0.72,
  });
  const atcGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.1,
    roughness: 0.18,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });

  // Main Airport Concrete / Asphalt Peninsula Pad (spans X [-204..-142], Z [-126..108] centered around (-173, -9))
  const apron = new THREE.Mesh(new THREE.BoxGeometry(62, 0.24, 234), tarmacMat);
  apron.position.set(-173, 0.03, -9);
  apron.receiveShadow = true;
  group.add(apron);

  // Runway 36/18 Strip along X = -186 (length 210m, width 22m)
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(22, 210), tarmacMat);
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-186, 0.17, -9);
  runway.receiveShadow = true;
  group.add(runway);

  // Dashed centerlines + threshold piano keys + taxiway yellow lead line
  for (let z = -104; z <= 86; z += 14) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 7.2), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(-186, 0.185, z);
    group.add(dash);
  }
  for (const endZ of [-109, 91]) {
    for (let sx = -8; sx <= 8; sx += 2.6) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.8), stripeMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(-186 + sx, 0.185, endZ);
      group.add(bar);
    }
  }
  const taxiLine = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 165), yellowLineMat);
  taxiLine.rotation.x = -Math.PI / 2;
  taxiLine.position.set(-168, 0.185, -9);
  group.add(taxiLine);

  // Pulsing Runway Edge & Approach Lights
  const runwayLightsMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.0,
  });
  for (let z = -108; z <= 90; z += 18) {
    for (const rx of [-197.5, -174.5]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), runwayLightsMat);
      bulb.position.set(rx, 0.34, z);
      group.add(bulb);
    }
  }

  // Curved Passenger Terminal Building at X = -152, Z = -12
  const termBase = new THREE.Mesh(new THREE.BoxGeometry(12, 6.2, 34), wallMat);
  termBase.position.set(-152, 3.1, -12);
  termBase.castShadow = true;
  termBase.receiveShadow = true;
  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.85, 36), darkMetalMat);
  termRoof.position.set(-152, 6.5, -12);
  termRoof.castShadow = true;
  const termGlass = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.6, 28), glassMat);
  termGlass.position.set(-152, 3.2, -12);
  const jetBridge = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.8, 2.4), wallMat);
  jetBridge.position.set(-162, 3.2, -12);
  jetBridge.castShadow = true;
  group.add(termBase, termRoof, termGlass, jetBridge);

  // Air Traffic Control (ATC) Tower at X = -153, Z = 26
  const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 22, 12), wallMat);
  atcShaft.position.set(-153, 11, 26);
  atcShaft.castShadow = true;
  const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.1, 3.2, 12), atcGlowMat);
  atcCab.position.set(-153, 23.2, 26);
  const atcCap = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.7, 12), darkMetalMat);
  atcCap.position.set(-153, 25.1, 26);
  const radarDish = new THREE.Group();
  radarDish.position.set(-153, 26.8, 26);
  const rBar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 0.45), wallMat);
  radarDish.add(rBar);
  group.add(atcShaft, atcCab, atcCap, radarDish);

  // Aircraft Hangar at X = -154, Z = -64
  const hangarBody = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 18, 14, 1, false, 0, Math.PI), darkMetalMat);
  hangarBody.rotation.z = Math.PI / 2;
  hangarBody.rotation.y = Math.PI / 2;
  hangarBody.position.set(-154, 0.2, -64);
  hangarBody.castShadow = true;
  group.add(hangarBody);

  // Two Parked Regional Private Jets on the Tarmac Apron
  for (const [jx, jz, jrot] of [
    [-168, -32, -Math.PI * 0.35],
    [-168, 46, Math.PI * 0.42],
  ] as const) {
    const jet = buildAirplaneMesh();
    jet.root.scale.setScalar(0.76);
    jet.root.position.set(jx, 1.35, jz);
    jet.root.rotation.y = jrot;
    group.add(jet.root);
  }

  return { group, radarDish, runwayLightsMat };
}

export function buildRoadsideShopMesh(
  category: ShopCategory,
  accentHex: number,
  textures: ProceduralTexturePack,
): { group: THREE.Group; displayProp: THREE.Group } {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: textures.buildingArtDeco,
    roughness: 0.62,
    metalness: 0.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: accentHex,
    emissiveIntensity: 0.32,
    roughness: 0.14,
    metalness: 0.72,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // Main Corner Storefront
  const body = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.4, 10.5), wallMat);
  body.position.y = 2.7;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Wide Glass Showroom Windows + Neon Roof Fascia
  const glass = new THREE.Mesh(new THREE.BoxGeometry(11.7, 2.7, 8.8), glassMat);
  glass.position.set(0, 1.65, 0);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.45, 12.2), trimMat);
  awning.position.set(0, 3.65, 0);
  awning.castShadow = true;
  const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.28, 12.4), neonMat);
  neonStrip.position.set(0, 3.92, 0);
  const rooftopSign = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 0.4), neonMat);
  rooftopSign.position.set(0, 6.0, 0);
  group.add(glass, awning, neonStrip, rooftopSign);

  // Rotating Sidewalk Showroom Emblem Prop on Pedestal
  const displayProp = new THREE.Group();
  displayProp.position.set(0, 1.0, 6.8);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.98, 0.45, 16), trimMat);
  ped.position.y = -0.75;
  displayProp.add(ped);

  if (category === 'vehicle') {
    const miniCar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.8), neonMat);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.3, 0.85), trimMat);
    cab.position.y = 0.34;
    displayProp.add(miniCar, cab);
  } else if (category === 'weapon') {
    const bodyBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 0.22), neonMat);
    const gripBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, 0.2), trimMat);
    gripBar.position.set(-0.4, -0.28, 0);
    displayProp.add(bodyBar, gripBar);
  } else {
    const standBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.9, 10), neonMat);
    const standHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), trimMat);
    standHead.position.y = 0.65;
    displayProp.add(standBody, standHead);
  }

  // Glowing Sidewalk Shop Entry Ring
  const entryRing = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.9, 28),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  entryRing.rotation.x = -Math.PI / 2;
  entryRing.position.set(0, 0.08, 9.2);

  group.add(displayProp, entryRing);
  return { group, displayProp };
}

export interface BoomboxRig {
  group: THREE.Group;
  leftSpeaker: THREE.Mesh;
  rightSpeaker: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
}

export function buildChristmasTreeMesh(
  scale = 1,
  lightMats: THREE.MeshStandardMaterial[],
): THREE.Group {
  const g = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.78, metalness: 0.04 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, metalness: 0.05 });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.6,
  });

  // Trunk & snowy festive tree skirt
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.35, 8), trunkMat);
  trunk.position.y = 0.68;
  trunk.castShadow = true;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.14, 16), snowMat);
  skirt.position.y = 0.07;
  skirt.receiveShadow = true;
  g.add(trunk, skirt);

  // 4 layered evergreen pine tiers with snow frosting + glowing festive lights
  const tiers = [
    { y: 2.1, r: 2.15, h: 2.2, bulbs: 10 },
    { y: 3.45, r: 1.72, h: 1.95, bulbs: 8 },
    { y: 4.65, r: 1.32, h: 1.7, bulbs: 6 },
    { y: 5.7, r: 0.9, h: 1.4, bulbs: 5 },
  ];

  const bulbGeo = new THREE.SphereGeometry(0.11, 8, 6);
  tiers.forEach((tier, tIdx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 12), pineMat);
    cone.position.y = tier.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);

    // Snow cap crown near top of tier
    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(tier.r * 0.62, tier.h * 0.45, 12), snowMat);
    snowCap.position.y = tier.y + tier.h * 0.27;
    g.add(snowCap);

    // Colorful twinkling ornaments & lights around rim
    for (let b = 0; b < tier.bulbs; b++) {
      const ang = (b / tier.bulbs) * Math.PI * 2 + tIdx * 0.4;
      const mat = lightMats[(b + tIdx) % lightMats.length];
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(
        Math.cos(ang) * (tier.r * 0.88),
        tier.y - tier.h * 0.36 + (b % 2) * 0.24,
        Math.sin(ang) * (tier.r * 0.88),
      );
      g.add(bulb);
    }
  });

  // Glowing Golden Star Topper
  const starA = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starMat);
  starA.position.y = 6.72;
  const starB = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), starMat);
  starB.rotation.y = Math.PI / 4;
  starB.position.y = 6.72;
  g.add(starA, starB);

  // Wrapped Christmas gift boxes around base
  const giftDefs = [
    { x: 0.95, z: 0.72, w: 0.56, h: 0.46, col: 0xef4444, rib: 0xfacc15 },
    { x: -0.9, z: 0.85, w: 0.62, h: 0.38, col: 0x0ea5e9, rib: 0xf8fafc },
    { x: 0.45, z: -1.05, w: 0.52, h: 0.54, col: 0x10b981, rib: 0xfef08a },
    { x: -0.82, z: -0.78, w: 0.48, h: 0.42, col: 0xf59e0b, rib: 0xdc2626 },
  ];
  for (const gd of giftDefs) {
    const boxMat = new THREE.MeshStandardMaterial({ color: gd.col, roughness: 0.45 });
    const ribMat = new THREE.MeshStandardMaterial({ color: gd.rib, roughness: 0.35, metalness: 0.25 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(gd.w, gd.h, gd.w), boxMat);
    box.position.set(gd.x, gd.h * 0.5 + 0.08, gd.z);
    box.rotation.y = gd.x * 1.4;
    box.castShadow = true;
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(gd.w + 0.03, gd.h + 0.03, 0.09), ribMat);
    rib1.position.copy(box.position);
    rib1.rotation.y = box.rotation.y;
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, gd.h + 0.03, gd.w + 0.03), ribMat);
    rib2.position.copy(box.position);
    rib2.rotation.y = box.rotation.y;
    g.add(box, rib1, rib2);
  }

  g.scale.setScalar(scale);
  return g;
}

export function buildBoomboxPropsMesh(): BoomboxRig {
  const group = new THREE.Group();

  const matCarpet = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42, metalness: 0.55 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // Sidewalk rug + wooden speaker stand crate
  const rug = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.04, 1.35), matCarpet);
  rug.position.set(0, 0.02, -0.35);
  rug.receiveShadow = true;

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.46), crateMat);
  crate.position.set(0, 0.16, 0.28);
  crate.castShadow = true;

  // Main Stereo Boombox Cabinet
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.42, 0.32), bodyMat);
  box.position.set(0, 0.51, 0.28);
  box.castShadow = true;

  const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), chromeMat);
  handleTop.position.set(0, 0.79, 0.28);
  for (const sx of [-0.28, 0.28]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.06), chromeMat);
    post.position.set(sx, 0.74, 0.28);
    group.add(post);
  }

  const speakerGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16);
  speakerGeo.rotateX(Math.PI / 2);
  const leftSpeaker = new THREE.Mesh(speakerGeo, coneMat);
  leftSpeaker.position.set(-0.28, 0.51, 0.44);
  const rightSpeaker = new THREE.Mesh(speakerGeo, coneMat);
  rightSpeaker.position.set(0.28, 0.51, 0.44);

  for (const sx of [-0.28, 0.28]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 8, 18), chromeMat);
    rim.position.set(sx, 0.51, 0.455);
    group.add(rim);
  }

  const eqBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.03), ledMat);
  eqBar.position.set(0, 0.57, 0.445);

  const deckDoor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.03), chromeMat);
  deckDoor.position.set(0, 0.41, 0.445);

  // Glowing sidewalk ring around boombox so player notices live street music spot
  const musicRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.38, 24),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
  );
  musicRing.rotation.x = -Math.PI / 2;
  musicRing.position.set(0, 0.05, 0.05);

  group.add(rug, crate, box, handleTop, leftSpeaker, rightSpeaker, eqBar, deckDoor, musicRing);
  return { group, leftSpeaker, rightSpeaker, ledMat };
}

export interface ElevatorRig {
  group: THREE.Group;
  cab: THREE.Group;
  bottomRingMat: THREE.MeshBasicMaterial;
  topRingMat: THREE.MeshBasicMaterial;
}

export function buildElevatorMesh(
  roofHeight: number,
  roofHalfW: number,
  roofHalfD: number,
  accentHex = 0x38bdf8,
): ElevatorRig {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: accentHex,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.46,
    roughness: 0.1,
    metalness: 0.7,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 });

  // Vertical exterior shaft steel guide rails (placed at local origin; shaft sits against building east wall)
  const railHeight = roofHeight + 3.2;
  for (const [rx, rz] of [
    [-1.4, -1.4],
    [1.4, -1.4],
    [-1.4, 1.4],
    [1.4, 1.4],
  ] as const) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, railHeight, 0.18), steelMat);
    rail.position.set(rx, railHeight * 0.5, rz);
    rail.castShadow = true;
    group.add(rail);
  }

  // Glowing horizontal shaft frames every 8m
  for (let y = 4; y <= roofHeight; y += 8) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 3.0), steelMat);
    collar.position.set(0, y, 0);
    group.add(collar);
  }

  // Top headhouse crown frame
  const crown = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 3.4), steelMat);
  crown.position.set(0, railHeight, 0);
  const crownGlow = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.24, 3.5), neonMat);
  crownGlow.position.set(0, railHeight + 0.38, 0);
  group.add(crown, crownGlow);

  // Street-level call platform & boarding ring (on +X side of shaft)
  const streetPad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 3.4), floorMat);
  streetPad.position.set(2.8, 0.06, 0);
  const bottomRingMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const bottomRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 24), bottomRingMat);
  bottomRing.rotation.x = -Math.PI / 2;
  bottomRing.position.set(2.8, 0.14, 0);
  group.add(streetPad, bottomRing);

  // Rooftop connecting gangway bridge from elevator shaft (-X into building roof)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 3.4), steelMat);
  bridge.position.set(-2.2, roofHeight - 0.14, 0);
  group.add(bridge);

  const topRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const topRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 24), topRingMat);
  topRing.rotation.x = -Math.PI / 2;
  topRing.position.set(-3.2, roofHeight + 0.06, 0);
  group.add(topRing);

  // Rooftop perimeter observation deck safety railings (mounted relative to shaft at x = -(roofHalfW + 1.85))
  const roofCenterX = -(roofHalfW + 1.85);
  const rw = roofHalfW * 2 - 0.4;
  const rd = roofHalfD * 2 - 0.4;
  const railY = roofHeight + 0.55;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 });
  const rNorth = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.12, 0.12), postMat);
  rNorth.position.set(roofCenterX, railY, -rd * 0.5);
  const rSouth = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.12, 0.12), postMat);
  rSouth.position.set(roofCenterX, railY, rd * 0.5);
  const rWest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, rd), postMat);
  rWest.position.set(roofCenterX - rw * 0.5, railY, 0);
  const rEastN = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, rd * 0.36), postMat);
  rEastN.position.set(roofCenterX + rw * 0.5, railY, -rd * 0.32);
  const rEastS = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, rd * 0.36), postMat);
  rEastS.position.set(roofCenterX + rw * 0.5, railY, rd * 0.32);
  group.add(rNorth, rSouth, rWest, rEastN, rEastS);

  // Moving Panoramic Glass Lift Cab
  const cab = new THREE.Group();
  cab.position.set(0, 0.15, 0);
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 2.6), floorMat);
  cabFloor.position.y = 0.08;
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 2.6), steelMat);
  cabRoof.position.y = 2.65;
  const cabNeon = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.12, 2.72), neonMat);
  cabNeon.position.y = 2.55;
  const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.35, 2.45), glassMat);
  cabBack.position.set(-1.24, 1.38, 0);
  const cabSideN = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.35, 0.08), glassMat);
  cabSideN.position.set(0, 1.38, -1.24);
  const cabSideS = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.35, 0.08), glassMat);
  cabSideS.position.set(0, 1.38, 1.24);
  cab.add(cabFloor, cabRoof, cabNeon, cabBack, cabSideN, cabSideS);

  group.add(cab);
  return { group, cab, bottomRingMat, topRingMat };
}


