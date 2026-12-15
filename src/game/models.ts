import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import type { ChairStyle, ShipKind, ShopCategory, VehicleKind, WeaponId } from './types';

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
  passengerGroups: THREE.Group[];
  playerDriverShirtMat?: THREE.MeshStandardMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  turretGroup?: THREE.Group;
  mainRotor?: THREE.Group;
  tailRotor?: THREE.Group;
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
  passengerRigs: CharacterRig[];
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
  capePivot?: THREE.Group;
  weaponMeshes: Partial<Record<WeaponId, THREE.Group>>;
  minigunBarrels?: THREE.Group;
  muzzleFlash: THREE.Mesh;
  wooferGroup?: THREE.Group;
  wooferCones?: THREE.Mesh[];
  wooferLedMat?: THREE.MeshStandardMaterial;
  begProps?: THREE.Group;
  mayorCrown?: THREE.Group;
  jobBriefcase?: THREE.Group;
  gangBadge?: THREE.Group;
  gangBadgeMat?: THREE.MeshStandardMaterial;
  phoneMesh?: THREE.Group;
  schoolBag?: THREE.Group;
  bossCrown?: THREE.Group;
  careerHat?: THREE.Group;
  careerHatMat?: THREE.MeshStandardMaterial;
  capeOuterMat?: THREE.MeshStandardMaterial;
  heroArcReactor?: THREE.Group;
  heroMandalaShield?: THREE.Group;
  heroSpiderGear?: THREE.Group;
  heroSupermanEmblem?: THREE.Group;
  heroHulkAura?: THREE.Group;
}

export interface CharacterMeshOptions {
  isPlayer?: boolean;
  npcVariant?: number;
  indianStyle?: boolean;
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

function buildWheel(
  radius: number,
  width: number,
  style: 'standard' | 'cyber' | 'spiked' | 'hubless' = 'standard',
  accentHex = 0x38bdf8,
): THREE.Group {
  const wheel = new THREE.Group();

  if (style === 'hubless') {
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.78,
      metalness: 0.15,
    });
    const tireRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.82, radius * 0.22, 12, 24),
      tireMat,
    );
    tireRing.rotation.y = Math.PI / 2;
    tireRing.castShadow = true;
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.62, radius * 0.08, 10, 24),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.9,
        roughness: 0.2,
      }),
    );
    glowRing.rotation.y = Math.PI / 2;
    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.72, radius * 0.04, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.8 }),
    );
    trimRing.rotation.y = Math.PI / 2;
    wheel.add(tireRing, glowRing, trimRing);
    return wheel;
  }

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161c,
    roughness: 0.84,
    metalness: 0.12,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.02, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: style === 'standard' ? 0xd4dae3 : 0x1e293b,
    roughness: 0.22,
    metalness: 0.92,
  });
  wheel.add(new THREE.Mesh(rimGeo, rimMat));

  if (style === 'cyber' || style === 'spiked') {
    const neonMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });
    for (const side of [-1, 1]) {
      const neonRing = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.54, 0.026, 6, 16),
        neonMat,
      );
      neonRing.rotation.y = Math.PI / 2;
      neonRing.position.x = side * (width * 0.5 + 0.015);
      wheel.add(neonRing);

      // 3-spoke cyber star
      for (let k = 0; k < 3; k++) {
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, radius * 0.96, 0.055),
          neonMat,
        );
        spoke.rotation.x = (k / 3) * Math.PI;
        spoke.position.x = side * (width * 0.5 + 0.012);
        wheel.add(spoke);
      }
    }
    if (style === 'spiked') {
      const spikeMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.4,
        metalness: 0.7,
        roughness: 0.25,
      });
      for (let s = 0; s < 8; s++) {
        const ang = (s / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 5), spikeMat);
        spike.position.set(0, Math.cos(ang) * (radius + 0.04), Math.sin(ang) * (radius + 0.04));
        spike.rotation.x = ang;
        wheel.add(spike);
      }
    }
  } else {
    const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.04, 8);
    hubGeo.rotateZ(Math.PI / 2);
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0x22252e,
      roughness: 0.35,
      metalness: 0.85,
    });
    wheel.add(new THREE.Mesh(hubGeo, hubMat));
  }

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

  const passengerGroups: THREE.Group[] = [];
  if (isJet) {
    const p1 = buildSeatedDriverMesh(0x38bdf8, 0xf1c27d, false, false);
    p1.group.position.set(0, 0.84, -0.78);
    p1.group.visible = false;
    bodyPivot.add(p1.group);
    passengerGroups.push(p1.group);
  } else {
    const p1 = buildSeatedDriverMesh(0xf472b6, 0xf1c27d, false, !isJet);
    p1.group.position.set(-0.46, 0.92, -0.15);
    p1.group.visible = false;
    const p2 = buildSeatedDriverMesh(0xfacc15, 0xc68642, false, !isJet);
    p2.group.position.set(0.0, 0.92, -0.95);
    p2.group.visible = false;
    bodyPivot.add(p1.group, p2.group);
    passengerGroups.push(p1.group, p2.group);
  }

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
    passengerGroups,
    playerDriverShirtMat: playerDriver.shirtMat,
  };
}

function buildBikeMesh(
  textures: ProceduralTexturePack,
): VehicleRig {
  // Emerald Lion Cyberbike (Photo #6: Pearl white, forest green & gold cyber lion fairing + hubless green ring wheels)
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 2.95),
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

  const whiteArmor = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.3,
    roughness: 0.18,
    clearcoat: 1.0,
  });
  const forestGreen = new THREE.MeshPhysicalMaterial({
    color: 0x166534,
    metalness: 0.45,
    roughness: 0.24,
    clearcoat: 0.9,
  });
  const goldTrim = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.22,
    metalness: 0.88,
  });
  const neonGreen = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.72 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82 });

  // Lower core & green gill-vented belly pan
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 1.38), frameMat);
  frame.position.set(0, 0.56, 0);
  frame.castShadow = true;
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.88), whiteArmor);
  belly.position.set(0, 0.42, 0.14);
  for (const side of [-1, 1]) {
    for (let g = 0; g < 3; g++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.34), neonGreen);
      vent.position.set(side * 0.235, 0.37 + g * 0.065, 0.15);
      vent.rotation.x = 0.25;
      bodyPivot.add(vent);
    }
    const shieldBadge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.18), goldTrim);
    shieldBadge.position.set(side * 0.24, 0.76, -0.04);
    bodyPivot.add(shieldBadge);
  }

  // Sculpted white/green/gold fuel tank & cyber lion-head front fairing
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.74), forestGreen);
  tank.position.set(0, 0.84, 0.18);
  tank.castShadow = true;
  const tankTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.76), goldTrim);
  tankTrim.position.set(0, 0.96, 0.18);

  const lionSnout = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.68), whiteArmor);
  lionSnout.position.set(0, 0.84, 0.72);
  lionSnout.rotation.x = 0.28;
  lionSnout.castShadow = true;
  const lionCrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.52), forestGreen);
  lionCrest.position.set(0, 1.02, 0.62);
  lionCrest.rotation.x = 0.38;

  // Lion ears, glowing green fangs & gold brow
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), whiteArmor);
    ear.position.set(side * 0.18, 1.06, 0.58);
    ear.rotation.x = -0.35;
    ear.rotation.z = -side * 0.25;
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), neonGreen);
    fang.position.set(side * 0.14, 0.62, 1.02);
    fang.rotation.x = Math.PI;
    bodyPivot.add(ear, fang);
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.78), seatMat);
  seat.position.set(0, 0.82, -0.36);
  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.56), whiteArmor);
  tailCowl.position.set(0, 0.86, -0.78);
  tailCowl.rotation.x = -0.18;
  const tailGold = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.54), goldTrim);
  tailGold.position.set(0, 0.93, -0.78);
  tailGold.rotation.x = -0.18;
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.76, 8), frameMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.98, 0.48);

  bodyPivot.add(frame, belly, tank, tankTrim, lionSnout, lionCrest, seat, tailCowl, tailGold, handlebar);

  const headlightMat = neonGreen;
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.5,
  });
  for (const side of [-0.14, 0.14]) {
    const lionEye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.12), headlightMat);
    lionEye.position.set(side, 0.87, 1.0);
    lionEye.rotation.z = side > 0 ? -0.22 : 0.22;
    bodyPivot.add(lionEye);
  }
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), taillightMat);
  tl.position.set(0, 0.86, -1.04);
  bodyPivot.add(tl);

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(0, 0.36, 0.86);
  const wFront = buildWheel(0.38, 0.18, 'hubless', 0x4ade80);
  frontLeftPivot.add(wFront);
  const forkL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.14), whiteArmor);
  forkL.position.set(0.14, 0.24, -0.08);
  forkL.rotation.x = -0.32;
  const forkR = forkL.clone();
  forkR.position.x = -0.14;
  frontLeftPivot.add(forkL, forkR);
  root.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  const wRear = buildWheel(0.4, 0.22, 'hubless', 0x4ade80);
  wRear.position.set(0, 0.4, -0.82);
  root.add(wRear);

  const npcDriver = buildSeatedDriverMesh(0x166534, 0xd49b78, false, false);
  const playerDriver = buildSeatedDriverMesh(0xf43f5e, 0xd49b78, false, false);
  npcDriver.group.position.set(0, 0.84, -0.25);
  npcDriver.group.rotation.x = 0.26;
  playerDriver.group.position.set(0, 0.84, -0.25);
  playerDriver.group.rotation.x = 0.26;
  npcDriver.group.visible = false;
  playerDriver.group.visible = false;
  bodyPivot.add(npcDriver.group, playerDriver.group);

  const passenger = buildSeatedDriverMesh(0xfacc15, 0xf1c27d, false, false);
  passenger.group.position.set(0, 0.88, -0.72);
  passenger.group.rotation.x = 0.22;
  passenger.group.visible = false;
  bodyPivot.add(passenger.group);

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
    passengerGroups: [passenger.group],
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
    return buildBikeMesh(textures);
  }
  if (kind === 'tank') {
    return buildTankMesh(textures);
  }
  if (kind === 'chopper') {
    return buildChopperVehicleMesh(primaryHex, textures, isSoftwareGl);
  }

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Ground contact shadow plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 5.9),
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
    kind === 'hypercar' || kind === 'reno_mecha' || kind === 'angel_wing'
      ? { w: 2.22, l: 4.92, h: 1.06, wheelR: 0.38, hoodSlope: 0.02, rearSlope: 0.05 }
      : kind === 'offroad'
      ? { w: 2.38, l: 4.88, h: 1.48, wheelR: 0.56, hoodSlope: 0.1, rearSlope: 0.14 }
      : kind === 'supercar'
      ? { w: 2.16, l: 4.84, h: 1.12, wheelR: 0.37, hoodSlope: 0.03, rearSlope: 0.06 }
      : kind === 'muscle'
      ? { w: 2.14, l: 4.82, h: 1.16, wheelR: 0.38, hoodSlope: 0.04, rearSlope: 0.05 }
      : kind === 'suv'
      ? { w: 2.16, l: 4.8, h: 1.32, wheelR: 0.4, hoodSlope: 0.06, rearSlope: 0.12 }
      : kind === 'police'
      ? { w: 2.02, l: 4.65, h: 1.36, wheelR: 0.37, hoodSlope: 0.06, rearSlope: 0.08 }
      : kind === 'taxi'
      ? { w: 1.98, l: 4.55, h: 1.38, wheelR: 0.36, hoodSlope: 0.06, rearSlope: 0.08 }
      : { w: 2.06, l: 4.58, h: 1.14, wheelR: 0.37, hoodSlope: 0.04, rearSlope: 0.06 };

  // Signature Photo Paint Color per Futuristic Cyber Vehicle
  const baseBodyColor =
    kind === 'police'
      ? 0x131720
      : kind === 'taxi'
      ? 0xfacc15
      : kind === 'hypercar'
      ? 0x3b4252 // Bao Cyber Prism Gunmetal
      : kind === 'supercar'
      ? 0xf8fafc // Zeus Arwen Pearl White
      : kind === 'offroad'
      ? 0x151822 // Shadow Panther Matte Obsidian
      : kind === 'muscle'
      ? 0x16181f // Inferno Bat Stealth Black
      : kind === 'reno_mecha'
      ? 0xdc2626 // Reno XQ2020 Crimson Red
      : kind === 'angel_wing'
      ? 0xf8fafc // Angel Wing Pearl Silver-White
      : kind === 'suv'
      ? 0xf8fafc // Seraph Imperial White-Gold
      : kind === 'coupe'
      ? 0x221e38 // Dark Volt Graphite Purple
      : primaryHex;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: baseBodyColor,
    metalness: kind === 'police' || kind === 'taxi' ? 0.42 : 0.68,
    roughness: kind === 'muscle' || kind === 'offroad' ? 0.32 : 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x181c26,
    roughness: 0.58,
    metalness: 0.48,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.94,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color:
      kind === 'supercar'
        ? 0x0ea5e9
        : kind === 'hypercar'
        ? 0xa855f7
        : kind === 'angel_wing'
        ? 0xf472b6
        : kind === 'suv'
        ? 0xf59e0b
        : 0x16253b,
    roughness: 0.08,
    metalness: 0.18,
    transmission: isSoftwareGl ? 0 : 0.62,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 0.6,
    clearcoat: 1.0,
  });

  // Extrude main chassis profile along X, then center on Z/X
  const profile = makeRoundedBoxProfile(dims.l, dims.h, dims.hoodSlope, dims.rearSlope);
  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    steps: 1,
    depth: dims.w - 0.18,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  bodyGeo.center();
  bodyGeo.rotateY(Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.position.y = dims.h * 0.5 + 0.18;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);

  // Police white doors & roof panel or Taxi side stripe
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
  } else if (kind === 'taxi') {
    const checkerMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
    const sideBand = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.03, 0.14, 2.3), checkerMat);
    sideBand.position.set(0, 0.66, -0.04);
    const roofTaxiBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.32), trimMat);
    roofTaxiBase.position.set(0, dims.h + 0.04, -0.08);
    const roofTaxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.16, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
    );
    roofTaxiSign.position.set(0, dims.h + 0.14, -0.08);
    bodyPivot.add(sideBand, roofTaxiBase, roofTaxiSign);
  }

  // Tinted / Futuristic Canopy
  const cabinW = dims.w - 0.34;
  const cabinL = dims.l * 0.42;
  const cabinH = dims.h * 0.38;
  const cabinGeo = new THREE.BoxGeometry(cabinW, cabinH, cabinL);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.position.set(0, dims.h * 0.78 + 0.1, -0.1);
  bodyPivot.add(cabinMesh);

  // Front & rear splitters / bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 1.04, 0.16, 0.34), trimMat);
  frontBumper.position.set(0, 0.28, dims.l * 0.5 + 0.04);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 1.02, 0.22, 0.24), trimMat);
  rearBumper.position.set(0, 0.34, -dims.l * 0.5 - 0.02);
  bodyPivot.add(frontBumper, rearBumper);

  // Dual thruster / exhaust pods
  const thrusterColor =
    kind === 'hypercar'
      ? 0xe879f9
      : kind === 'supercar'
      ? 0x38bdf8
      : kind === 'offroad'
      ? 0xa855f7
      : kind === 'muscle' || kind === 'reno_mecha'
      ? 0xf97316
      : kind === 'angel_wing'
      ? 0x22d3ee
      : kind === 'coupe'
      ? 0x8b5cf6
      : 0x38bdf8;
  const thrusterGlowMat = new THREE.MeshStandardMaterial({
    color: thrusterColor,
    emissive: thrusterColor,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  for (const side of [-0.46, 0.46]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 8), trimMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(side, 0.42, -dims.l * 0.5 - 0.06);
    bodyPivot.add(exhaust);
    if (kind !== 'police' && kind !== 'taxi') {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 8), thrusterGlowMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(side, 0.42, -dims.l * 0.5 - 0.18);
      bodyPivot.add(core);
    }
  }

  // Photo-accurate Futuristic Cyber / Mecha Silhouettes
  if (kind === 'hypercar') {
    // Photo #1: Bao Cyber Prism — Magenta crystal wing blades, faceted armor & rear prism
    const prismMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xd946ef,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.88,
      roughness: 0.12,
    });
    for (const side of [-1, 1]) {
      // Swept neon pink front & rear crystal blades
      const frontBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 1.55), prismMat);
      frontBlade.position.set(side * 0.72, 0.78, 0.65);
      frontBlade.rotation.set(0.24, side * 0.14, -side * 0.28);
      const rearFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 1.45), paintMat);
      rearFin.position.set(side * 0.94, 1.02, -1.65);
      rearFin.rotation.set(-0.48, 0, -side * 0.22);
      const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.65), prismMat);
      finTip.position.set(side * 1.04, 1.38, -2.18);
      finTip.rotation.set(-0.48, 0, -side * 0.22);
      const sideCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), prismMat);
      sideCore.rotation.z = Math.PI / 2;
      sideCore.position.set(side * 1.08, 0.58, -0.1);
      bodyPivot.add(frontBlade, rearFin, finTip, sideCore);
    }
    const rearTriangle = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.26, 3), prismMat);
    rearTriangle.rotation.x = -Math.PI / 2;
    rearTriangle.position.set(0, 0.88, -dims.l * 0.5 - 0.08);
    bodyPivot.add(rearTriangle);
  } else if (kind === 'supercar') {
    // Photo #2: Zeus Arwen GT — White & gold aero body, electric blue plasma side pods & twin gold-trimmed fins
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.22 });
    const blueGlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 2.0,
    });
    const goldNose = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.96, 0.1, 0.45), goldMat);
    goldNose.position.set(0, 0.34, dims.l * 0.48);
    const blueGem = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.36), blueGlow);
    blueGem.position.set(0, 0.66, dims.l * 0.38);
    bodyPivot.add(goldNose, blueGem);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 12), trimMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(side * 1.08, 0.72, -1.15);
      const podGlow = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 16), blueGlow);
      podGlow.rotation.y = Math.PI / 2;
      podGlow.position.set(side * 1.2, 0.72, -1.15);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.64, 1.25), paintMat);
      fin.position.set(side * 0.96, 1.08, -1.7);
      fin.rotation.set(-0.46, 0, -side * 0.18);
      const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 1.3), goldMat);
      goldEdge.position.set(side * 1.02, 1.28, -1.72);
      goldEdge.rotation.set(-0.46, 0, -side * 0.18);
      bodyPivot.add(pod, podGlow, fin, goldEdge);
    }
  } else if (kind === 'offroad') {
    // Photo #3: Shadow Panther 4x4 — Obsidian beast head, glowing orange eyes, fangs, neon purple claw fenders & boosters
    const purpleGlow = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });
    const beastEye = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 2.4,
    });
    const noseHead = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.56, 1.05), trimMat);
    noseHead.position.set(0, 0.94, dims.l * 0.36);
    bodyPivot.add(noseHead);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.14), beastEye);
      eye.position.set(side * 0.44, 1.05, dims.l * 0.47);
      eye.rotation.z = side * 0.25;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 5), chromeMat);
      fang.position.set(side * 0.32, 0.62, dims.l * 0.49);
      fang.rotation.x = Math.PI;
      // Glowing purple triple claws over front wheel arches
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.65), purpleGlow);
        claw.position.set(side * (1.02 + c * 0.12), 0.88, 1.48);
        claw.rotation.x = 0.48;
        bodyPivot.add(claw);
      }
      // Twin rear purple jet boosters
      const booster = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.95, 10), trimMat);
      booster.rotation.x = Math.PI / 2;
      booster.position.set(side * 0.58, 1.28, -1.65);
      const boosterRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 14), purpleGlow);
      boosterRing.position.set(side * 0.58, 1.28, -2.14);
      const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 1.2), trimMat);
      wingBlade.position.set(side * 0.98, 1.38, -1.85);
      wingBlade.rotation.set(-0.45, 0, -side * 0.25);
      bodyPivot.add(eye, fang, booster, boosterRing, wingBlade);
    }
  } else if (kind === 'muscle') {
    // Photo #5: Inferno Bat GT — Matte black bat-wings, crimson jagged teeth grille, dual hex exhausts & side flame
    const redGlow = new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xdc2626,
      emissiveIntensity: 2.2,
    });
    for (let t = -3; t <= 3; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 4), redGlow);
      tooth.position.set(t * 0.22, 0.38, dims.l * 0.52);
      tooth.rotation.x = t % 2 === 0 ? 0 : Math.PI;
      bodyPivot.add(tooth);
    }
    for (const side of [-1, 1]) {
      const batWing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 1.65), trimMat);
      batWing.position.set(side * 0.98, 1.05, -1.55);
      batWing.rotation.set(-0.42, 0, -side * 0.26);
      const frontSpike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 4), trimMat);
      frontSpike.position.set(side * 0.96, 0.94, 1.25);
      frontSpike.rotation.x = 0.25;
      const sideFlame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.55), redGlow);
      sideFlame.position.set(side * 1.12, 0.34, -0.2);
      bodyPivot.add(batWing, frontSpike, sideFlame);
    }
  } else if (kind === 'reno_mecha') {
    // Photo #7: Reno XQ2020 Mecha — Crimson-red & gunmetal layered blades, glowing amber intakes, multi-thruster rear
    const amberGlow = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.1,
    });
    const gunmetal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.28 });
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 1.8), paintMat);
      blade.position.set(side * 0.92, 0.84, 0.85);
      blade.rotation.set(0.14, side * 0.1, -side * 0.15);
      const sidePod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 1.65), gunmetal);
      sidePod.position.set(side * 1.05, 0.62, -0.45);
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.65), amberGlow);
      intake.position.set(side * 1.16, 0.66, 0.2);
      const rearWing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.4), paintMat);
      rearWing.position.set(side * 0.95, 1.02, -1.75);
      rearWing.rotation.set(-0.4, 0, -side * 0.22);
      bodyPivot.add(blade, sidePod, intake, rearWing);
    }
    const centerJet = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.22, 10), thrusterGlowMat);
    centerJet.rotation.x = Math.PI / 2;
    centerJet.position.set(0, 0.72, -dims.l * 0.5 - 0.1);
    bodyPivot.add(centerJet);
  } else if (kind === 'angel_wing') {
    // Photo #8: Angel Wing Speedster — Silver-white & pink chassis, glowing pink angel wings, cyan vents, huge rear turbine
    const pinkMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const cyanVent = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.0,
    });
    const pinkHood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.8), pinkMat);
    pinkHood.position.set(0, 0.68, 1.25);
    const frontCyan = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), cyanVent);
    frontCyan.position.set(0, 0.36, dims.l * 0.5 + 0.05);
    const rearTurbine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.72, 14), trimMat);
    rearTurbine.rotation.x = Math.PI / 2;
    rearTurbine.position.set(0, 1.02, -1.55);
    const turbineCore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), cyanVent);
    turbineCore.rotation.x = Math.PI / 2;
    turbineCore.position.set(0, 1.02, -1.92);
    bodyPivot.add(pinkHood, frontCyan, rearTurbine, turbineCore);

    for (const side of [-1, 1]) {
      // Feathered 3-tier glowing pink angel wings!
      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 1.15 - f * 0.2), pinkMat);
        feather.position.set(side * (1.16 + f * 0.1), 0.92 + f * 0.18, -1.35 - f * 0.14);
        feather.rotation.set(-0.32 - f * 0.08, side * 0.15, -side * (0.45 + f * 0.1));
        bodyPivot.add(feather);
      }
      const sideSkirtWing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 1.2), pinkMat);
      sideSkirtWing.position.set(side * 1.14, 0.42, -0.3);
      sideSkirtWing.rotation.z = -side * 0.35;
      bodyPivot.add(sideSkirtWing);
    }
  } else if (kind === 'coupe') {
    // Photo #4 #2: Dark Volt Cyber Coupe — Dark purple-graphite with neon violet/cyan aero blades
    const voltGlow = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7c3aed,
      emissiveIntensity: 1.9,
    });
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 1.35), voltGlow);
      fin.position.set(side * 0.96, 0.95, -1.45);
      fin.rotation.set(-0.4, 0, -side * 0.2);
      const sideNeon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.2), voltGlow);
      sideNeon.position.set(side * 1.05, 0.42, 0);
      bodyPivot.add(fin, sideNeon);
    }
  } else if (kind === 'suv') {
    // Photo #4 #3: Seraph Imperial GT — Pearl white & gold winged luxury speedster
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      metalness: 0.88,
      roughness: 0.2,
    });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 1.35), paintMat);
      wing.position.set(side * 0.98, 1.12, -1.55);
      wing.rotation.set(-0.38, 0, -side * 0.18);
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.5), goldMat);
      goldTrim.position.set(side * 1.08, 0.55, 0);
      bodyPivot.add(wing, goldTrim);
    }
  }

  // Headlights & Taillights
  const headlightColor =
    kind === 'hypercar'
      ? 0xf0abfc
      : kind === 'offroad'
      ? 0xc084fc
      : kind === 'muscle' || kind === 'reno_mecha'
      ? 0xf87171
      : kind === 'angel_wing'
      ? 0x67e8f9
      : 0xfff8e7;
  const headlightMat = new THREE.MeshStandardMaterial({
    color: headlightColor,
    emissive: headlightColor,
    emissiveIntensity: 1.7,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: thrusterColor,
    emissive: thrusterColor,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });

  for (const side of [-dims.w * 0.33, dims.w * 0.33]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.1), headlightMat);
    hl.position.set(side, 0.56, dims.l * 0.5 + 0.04);
    bodyPivot.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.1), taillightMat);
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

  // 4 Wheels (front pair inside steering pivots) with photo-matched cyber rims
  const wheelStyle: 'standard' | 'cyber' | 'spiked' =
    kind === 'offroad'
      ? 'spiked'
      : kind === 'police' || kind === 'taxi'
      ? 'standard'
      : 'cyber';
  const wheelAccent =
    kind === 'hypercar'
      ? 0xe879f9
      : kind === 'supercar'
      ? 0x38bdf8
      : kind === 'offroad'
      ? 0xa855f7
      : kind === 'muscle' || kind === 'reno_mecha'
      ? 0xef4444
      : kind === 'angel_wing'
      ? 0xf472b6
      : kind === 'suv'
      ? 0xfbbf24
      : 0x8b5cf6;

  const trackX = dims.w * 0.48;
  const wheelZFront = dims.l * 0.31;
  const wheelZRear = -dims.l * 0.32;
  const wheelW = kind === 'offroad' ? 0.38 : 0.28;

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(trackX, dims.wheelR, wheelZFront);
  const wFL = buildWheel(dims.wheelR, wheelW, wheelStyle, wheelAccent);
  frontLeftPivot.add(wFL);
  root.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(-trackX, dims.wheelR, wheelZFront);
  const wFR = buildWheel(dims.wheelR, wheelW, wheelStyle, wheelAccent);
  frontRightPivot.add(wFR);
  root.add(frontRightPivot);

  const wRL = buildWheel(dims.wheelR, wheelW, wheelStyle, wheelAccent);
  wRL.position.set(trackX, dims.wheelR, wheelZRear);
  root.add(wRL);

  const wRR = buildWheel(dims.wheelR, wheelW, wheelStyle, wheelAccent);
  wRR.position.set(-trackX, dims.wheelR, wheelZRear);
  root.add(wRR);

  // Seated NPC Driver & Player Driver inside the cabin
  const isCop = kind === 'police';
  const npcShirtPalette = [0x38bdf8, 0xfacc15, 0x34d399, 0xfb923c, 0xf472b6, 0xe2e8f0];
  const npcShirt = isCop ? 0x1e3a8a : npcShirtPalette[Math.abs(primaryHex) % npcShirtPalette.length];
  const skinPalette = [0xd49b78, 0xf1c27d, 0xc68642, 0x8d5524];
  const npcSkin = skinPalette[Math.abs(primaryHex) % skinPalette.length];
  const driverY = kind === 'suv' ? 0.86 : 0.72;
  const driverZ = kind === 'suv' ? -0.15 : -0.02;

  const npcDriver = buildSeatedDriverMesh(npcShirt, npcSkin, isCop, true);
  npcDriver.group.scale.setScalar(0.84);
  npcDriver.group.position.set(0.36, driverY, driverZ);
  npcDriver.group.visible = false;

  const playerDriver = buildSeatedDriverMesh(0x18181b, 0xe8bfa0, false, true);
  playerDriver.group.scale.setScalar(0.84);
  playerDriver.group.position.set(0.36, driverY, driverZ);
  playerDriver.group.visible = false;

  const passenger = buildSeatedDriverMesh(0xf472b6, 0xf1c27d, false, true);
  passenger.group.scale.setScalar(0.84);
  passenger.group.position.set(-0.36, driverY, driverZ);
  passenger.group.visible = false;

  bodyPivot.add(npcDriver.group, playerDriver.group, passenger.group);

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
    passengerGroups: [passenger.group],
    playerDriverShirtMat: playerDriver.shirtMat,
    sirenRedMat,
    sirenBlueMat,
  };
}

type NpcHairStyle = 'parted' | 'bob' | 'twin_tails' | 'flattop' | 'spiky' | 'bun' | 'curly' | 'crop';

interface NpcLookPreset {
  hairStyle: NpcHairStyle;
  hairHex: number;
  glasses: 'none' | 'rect' | 'round';
  headgear: 'none' | 'bow' | 'headphones' | 'headband';
  facialHair: 'none' | 'beard' | 'white_beard' | 'mustache';
  outfitAccent: 'none' | 'collar' | 'apron' | 'stripe';
  blush: boolean;
}

const NPC_LOOK_PRESETS: NpcLookPreset[] = [
  { hairStyle: 'bob', hairHex: 0x6b4226, glasses: 'none', headgear: 'none', facialHair: 'none', outfitAccent: 'collar', blush: true },
  { hairStyle: 'parted', hairHex: 0x1b191c, glasses: 'rect', headgear: 'none', facialHair: 'none', outfitAccent: 'collar', blush: false },
  { hairStyle: 'twin_tails', hairHex: 0xf472b6, glasses: 'none', headgear: 'bow', facialHair: 'none', outfitAccent: 'apron', blush: true },
  { hairStyle: 'flattop', hairHex: 0xeab308, glasses: 'none', headgear: 'none', facialHair: 'beard', outfitAccent: 'none', blush: false },
  { hairStyle: 'bun', hairHex: 0xe2e8f0, glasses: 'round', headgear: 'none', facialHair: 'none', outfitAccent: 'apron', blush: true },
  { hairStyle: 'spiky', hairHex: 0x6b4226, glasses: 'none', headgear: 'none', facialHair: 'beard', outfitAccent: 'none', blush: false },
  { hairStyle: 'bob', hairHex: 0x67e8f9, glasses: 'none', headgear: 'headband', facialHair: 'none', outfitAccent: 'collar', blush: true },
  { hairStyle: 'curly', hairHex: 0x1b191c, glasses: 'none', headgear: 'none', facialHair: 'none', outfitAccent: 'stripe', blush: false },
  { hairStyle: 'crop', hairHex: 0xe2e8f0, glasses: 'none', headgear: 'none', facialHair: 'white_beard', outfitAccent: 'collar', blush: false },
  { hairStyle: 'parted', hairHex: 0x1b191c, glasses: 'none', headgear: 'headphones', facialHair: 'none', outfitAccent: 'stripe', blush: false },
  { hairStyle: 'bob', hairHex: 0x4338ca, glasses: 'none', headgear: 'bow', facialHair: 'none', outfitAccent: 'collar', blush: true },
  { hairStyle: 'spiky', hairHex: 0xfacc15, glasses: 'none', headgear: 'none', facialHair: 'none', outfitAccent: 'none', blush: false },
  { hairStyle: 'twin_tails', hairHex: 0x9a3412, glasses: 'round', headgear: 'none', facialHair: 'none', outfitAccent: 'apron', blush: true },
  { hairStyle: 'parted', hairHex: 0x1b191c, glasses: 'round', headgear: 'none', facialHair: 'mustache', outfitAccent: 'collar', blush: false },
  { hairStyle: 'bun', hairHex: 0x6b4226, glasses: 'none', headgear: 'none', facialHair: 'none', outfitAccent: 'stripe', blush: true },
  { hairStyle: 'flattop', hairHex: 0x9a3412, glasses: 'none', headgear: 'none', facialHair: 'none', outfitAccent: 'none', blush: false },
];

let _autoNpcVariantCounter = 0;

function addExpressiveFace(
  headGroup: THREE.Group,
  headR: number,
  hairMat: THREE.Material,
  skinMat: THREE.Material,
  blush: boolean,
  angryBrows: boolean,
): void {
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  const eyeZ = headR * 0.89;
  const eyeX = headR * 0.34;
  const eyeY = -headR * 0.04;

  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.028), eyeWhiteMat);
    sclera.position.set(side * eyeX, eyeY, eyeZ);

    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.058, 0.03), pupilMat);
    pupil.position.set(side * (eyeX - side * 0.004), eyeY, eyeZ + 0.008);

    const shine = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.018, 0.012), eyeWhiteMat);
    shine.position.set(side * eyeX + 0.011, eyeY + 0.018, eyeZ + 0.02);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.024), hairMat);
    brow.position.set(side * eyeX, eyeY + 0.058, eyeZ + 0.005);
    brow.rotation.z = angryBrows ? -side * 0.18 : side * 0.05;

    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), skinMat);
    ear.position.set(side * headR * 0.96, -0.02, -0.01);

    headGroup.add(sclera, pupil, shine, brow, ear);
  }

  if (blush) {
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.7 });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.024, 0.018), blushMat);
      cheek.position.set(side * headR * 0.54, -headR * 0.24, headR * 0.80);
      headGroup.add(cheek);
    }
  }
}

export function buildCharacterMesh(
  shirtHex: number,
  pantsHex: number,
  skinHex: number,
  textures: ProceduralTexturePack,
  hasWoofer = false,
  options?: CharacterMeshOptions,
): CharacterRig {
  const isPlayer = Boolean(options?.isPlayer);
  const npcVariantIdx = options?.npcVariant ?? _autoNpcVariantCounter++;
  const preset = NPC_LOOK_PRESETS[Math.abs(npcVariantIdx) % NPC_LOOK_PRESETS.length];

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
  const shoeMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0x090d16 : 0xf8fafc,
    roughness: 0.48,
    metalness: 0.1,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0x16161b : preset.hairHex,
    roughness: 0.76,
    metalness: 0.06,
  });

  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.82, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.54, 4, 8), pantsMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.34), shoeMat);
    shoe.position.set(0, -0.74, 0.05);
    shoe.castShadow = true;
    pivot.add(leg, shoe);
    return pivot;
  };

  const leftLeg = makeLeg(0.145);
  const rightLeg = makeLeg(-0.145);
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 0.86, 0);
  root.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.3), shirtMat);
  chest.position.y = 0.28;
  chest.castShadow = true;
  torso.add(chest);

  const headR = isPlayer ? 0.23 : 0.205;
  const headGroup = new THREE.Group();
  headGroup.position.set(0, isPlayer ? 0.77 : 0.75, 0);
  torso.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 14, 12), skinMat);
  head.scale.set(1.06, 0.96, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  let capePivot: THREE.Group | undefined;
  let capeOuterMat: THREE.MeshStandardMaterial | undefined;
  let heroArcReactor: THREE.Group | undefined;
  let heroMandalaShield: THREE.Group | undefined;
  let heroSpiderGear: THREE.Group | undefined;
  let heroSupermanEmblem: THREE.Group | undefined;
  let heroHulkAura: THREE.Group | undefined;

  if (isPlayer) {
    // 1. Custom 3D Player Hero Model (Image #1: Wavy Black Hair, Expressive Eyes, Black Tunic & Flowing Cape)
    addExpressiveFace(headGroup, headR, hairMat, skinMat, false, true);

    // High tunic collar + waist belt
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.09, 10), shirtMat);
    collar.position.set(0, 0.57, 0);
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.075, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.45, metalness: 0.25 }),
    );
    belt.position.set(0, 0.06, 0);
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.065, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.8 }),
    );
    buckle.position.set(0, 0.06, 0.155);
    torso.add(collar, belt, buckle);

    // Lush wavy black hair matching Image #1
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.12, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    crown.position.set(0, 0.045, -0.025);
    crown.rotation.x = -0.18;
    headGroup.add(crown);

    // Swept wavy forehead bangs (parted toward right-brow just like sprite)
    const bangLeft = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.56, 10, 8), hairMat);
    bangLeft.scale.set(1.25, 0.68, 0.72);
    bangLeft.position.set(-headR * 0.38, headR * 0.54, headR * 0.64);
    bangLeft.rotation.z = 0.34;

    const bangRight = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.48, 10, 8), hairMat);
    bangRight.scale.set(1.15, 0.64, 0.7);
    bangRight.position.set(headR * 0.42, headR * 0.50, headR * 0.62);
    bangRight.rotation.z = -0.38;

    const bangCenter = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.42, 10, 8), hairMat);
    bangCenter.scale.set(1.18, 0.52, 0.65);
    bangCenter.position.set(-0.04, headR * 0.68, headR * 0.68);
    headGroup.add(bangLeft, bangRight, bangCenter);

    // Fluffy wavy side locks + full back mane (front/side/back silhouettes match Image #1)
    for (const side of [-1, 1]) {
      const upperLock = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.48, 10, 8), hairMat);
      upperLock.scale.set(0.75, 1.15, 0.95);
      upperLock.position.set(side * headR * 0.92, 0.04, -0.03);

      const lowerWave = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.42, 10, 8), hairMat);
      lowerWave.scale.set(0.85, 0.95, 0.95);
      lowerWave.position.set(side * headR * 0.96, -headR * 0.44, -0.06);
      headGroup.add(upperLock, lowerWave);
    }
    const backMane = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.05, 12, 10), hairMat);
    backMane.scale.set(1.06, 1.02, 0.82);
    backMane.position.set(0, -0.04, -headR * 0.36);
    headGroup.add(backMane);

    // Flowing Dramatic Black Cloak / Cape attached at upper back shoulders
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.55, -0.13);
    capeOuterMat = new THREE.MeshStandardMaterial({
      color: 0x0e1017,
      roughness: 0.86,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const capeShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.18), capeOuterMat);
    capeShoulder.position.set(0, 0.02, 0.04);
    capeShoulder.castShadow = true;

    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.27, 0);
    capeShape.lineTo(0.27, 0);
    capeShape.lineTo(0.45, -0.94);
    capeShape.quadraticCurveTo(0, -1.02, -0.45, -0.94);
    capeShape.closePath();

    const capeGeo = new THREE.ExtrudeGeometry(capeShape, {
      depth: 0.035,
      bevelEnabled: false,
      steps: 1,
    });
    const capeMain = new THREE.Mesh(capeGeo, capeOuterMat);
    capeMain.position.set(0, 0, -0.02);
    capeMain.rotation.x = 0.24;
    capeMain.castShadow = true;

    // Dramatic side cape folds visible from profile & front angles
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.84, 0.04), capeOuterMat);
      wing.position.set(side * 0.31, -0.42, -0.06);
      wing.rotation.set(0.22, -side * 0.42, side * 0.16);
      wing.castShadow = true;
      capePivot.add(wing);
    }
    capePivot.add(capeShoulder, capeMain);
    torso.add(capePivot);
  } else {
    // 2. Diverse Stylized Townfolk NPC Models (Image #3)
    addExpressiveFace(headGroup, headR, hairMat, skinMat, preset.blush, false);

    // Hairstyles
    if (preset.hairStyle === 'bob') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.12, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.64),
        hairMat,
      );
      cap.position.set(0, 0.03, -0.02);
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.65, 0.085, 0.12), hairMat);
      fringe.position.set(0, headR * 0.52, headR * 0.72);
      const backBob = new THREE.Mesh(new THREE.BoxGeometry(headR * 2.1, headR * 1.35, headR * 1.3), hairMat);
      backBob.position.set(0, -0.06, -headR * 0.35);
      headGroup.add(cap, fringe, backBob);
    } else if (preset.hairStyle === 'twin_tails') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.1, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
        hairMat,
      );
      cap.position.set(0, 0.035, -0.015);
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.55, 0.08, 0.11), hairMat);
      fringe.position.set(0, headR * 0.52, headR * 0.72);
      headGroup.add(cap, fringe);
      const tieMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 });
      for (const side of [-1, 1]) {
        const tie = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), tieMat);
        tie.position.set(side * headR * 1.05, headR * 0.42, -0.04);
        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 4, 8), hairMat);
        tail.position.set(side * headR * 1.24, 0.02, -0.06);
        tail.rotation.z = side * 0.14;
        headGroup.add(tie, tail);
      }
    } else if (preset.hairStyle === 'flattop') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.95, 0.16, headR * 1.85), hairMat);
      top.position.set(0, headR * 0.85, -0.02);
      const back = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.9, 0.22, headR * 0.85), hairMat);
      back.position.set(0, 0.05, -headR * 0.56);
      headGroup.add(top, back);
    } else if (preset.hairStyle === 'spiky') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.08, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat,
      );
      cap.position.set(0, 0.035, -0.02);
      headGroup.add(cap);
      for (let s = 0; s < 5; s++) {
        const ang = -0.85 + s * 0.42;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.17, 6), hairMat);
        spike.position.set(Math.sin(ang) * headR * 0.75, headR * 0.92, Math.cos(ang) * headR * 0.42 - 0.03);
        spike.rotation.z = -ang * 0.55;
        spike.rotation.x = 0.25;
        headGroup.add(spike);
      }
    } else if (preset.hairStyle === 'bun') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.08, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
        hairMat,
      );
      cap.position.set(0, 0.03, -0.015);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.48, 10, 8), hairMat);
      bun.position.set(0, headR * 1.05, -0.08);
      headGroup.add(cap, bun);
    } else if (preset.hairStyle === 'curly') {
      const puffs: Array<[number, number, number, number]> = [
        [0, headR * 0.75, 0, 0.65],
        [-headR * 0.78, headR * 0.35, 0, 0.58],
        [headR * 0.78, headR * 0.35, 0, 0.58],
        [0, headR * 0.2, -headR * 0.72, 0.66],
        [-headR * 0.55, headR * 0.65, headR * 0.35, 0.46],
        [headR * 0.55, headR * 0.65, headR * 0.35, 0.46],
      ];
      for (const [px, py, pz, sr] of puffs) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(headR * sr, 10, 8), hairMat);
        puff.position.set(px, py, pz);
        headGroup.add(puff);
      }
    } else if (preset.hairStyle === 'crop') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.07, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat,
      );
      cap.position.set(0, 0.03, -0.02);
      headGroup.add(cap);
    } else {
      // 'parted'
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.1, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
        hairMat,
      );
      cap.position.set(0, 0.035, -0.02);
      const sideSweep = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.2, 0.09, 0.14), hairMat);
      sideSweep.position.set(-0.04, headR * 0.58, headR * 0.64);
      sideSweep.rotation.z = 0.2;
      const back = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.85, 0.22, 0.16), hairMat);
      back.position.set(0, -0.02, -headR * 0.85);
      headGroup.add(cap, sideSweep, back);
    }

    // Accessories: Glasses
    if (preset.glasses !== 'none') {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 });
      const lensMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.45,
      });
      const eyeX = headR * 0.34;
      const eyeY = -headR * 0.04;
      const eyeZ = headR * 0.98;
      for (const side of [-1, 1]) {
        const frame = new THREE.Mesh(
          preset.glasses === 'round'
            ? new THREE.TorusGeometry(0.052, 0.01, 6, 12)
            : new THREE.BoxGeometry(0.105, 0.082, 0.018),
          frameMat,
        );
        frame.position.set(side * eyeX, eyeY, eyeZ);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.064, 0.014), lensMat);
        lens.position.set(side * eyeX, eyeY, eyeZ + 0.002);
        headGroup.add(frame, lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.014, 0.018), frameMat);
      bridge.position.set(0, eyeY + 0.01, eyeZ);
      headGroup.add(bridge);
    }

    // Accessories: Hair Bow / Headphones / Headband
    if (preset.headgear === 'bow') {
      const bowMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });
      const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), bowMat);
      bowCenter.position.set(0.05, headR * 0.92, headR * 0.25);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.03), bowMat);
      wingL.position.set(-0.01, headR * 0.94, headR * 0.25);
      wingL.rotation.z = 0.28;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.03), bowMat);
      wingR.position.set(0.11, headR * 0.94, headR * 0.25);
      wingR.rotation.z = -0.28;
      headGroup.add(bowCenter, wingL, wingR);
    } else if (preset.headgear === 'headphones') {
      const hpMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.65 });
      const neonRingMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.7 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.12, 0.025, 8, 18, Math.PI), hpMat);
      band.position.set(0, 0.02, 0);
      headGroup.add(band);
      for (const side of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), hpMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * headR * 1.08, -0.02, 0);
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 12), neonRingMat);
        trim.rotation.y = Math.PI / 2;
        trim.position.set(side * (headR * 1.08 + 0.028), -0.02, 0);
        headGroup.add(cup, trim);
      }
    } else if (preset.headgear === 'headband') {
      const hbMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.08, 0.022, 6, 16, Math.PI), hbMat);
      band.position.set(0, 0.05, 0.05);
      band.rotation.x = 0.25;
      headGroup.add(band);
    }

    // Facial Hair (Beards / Grandpa White Beard / Mustache)
    if (preset.facialHair === 'beard' || preset.facialHair === 'white_beard') {
      const beardColor = preset.facialHair === 'white_beard' ? 0xf1f5f9 : preset.hairHex;
      const beardMat = new THREE.MeshStandardMaterial({ color: beardColor, roughness: 0.85 });
      const beard = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.32, 0.12, 0.08), beardMat);
      beard.position.set(0, -headR * 0.58, headR * 0.76);
      headGroup.add(beard);
    } else if (preset.facialHair === 'mustache') {
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.04), hairMat);
      stache.position.set(0, -headR * 0.34, headR * 0.9);
      headGroup.add(stache);
    }

    // Cute Shirt Details (Collar / Apron / Stripe)
    if (preset.outfitAccent === 'collar') {
      const cMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.315), cMat);
      collar.position.set(0, 0.53, 0.01);
      torso.add(collar);
    } else if (preset.outfitAccent === 'apron') {
      const aMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.318), aMat);
      apron.position.set(0, 0.22, 0.01);
      torso.add(apron);
    } else if (preset.outfitAccent === 'stripe') {
      const sMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.09, 0.315), sMat);
      stripe.position.set(0, 0.32, 0);
      torso.add(stripe);
    }

    // Cultural Indian NPC Wardrobe Accents (Bheriyan City Citizens)
    if (options?.indianStyle) {
      const goldTrimMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.32,
        metalness: 0.65,
      });
      const kurtaHem = new THREE.Mesh(new THREE.BoxGeometry(0.545, 0.24, 0.325), shirtMat);
      kurtaHem.position.set(0, 0.02, 0);
      const sashMat = new THREE.MeshStandardMaterial({
        color: npcVariantIdx % 2 === 0 ? 0xf97316 : 0xe11d48,
        roughness: 0.55,
      });
      const dupatta = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.64, 0.335), sashMat);
      dupatta.position.set(0.14, 0.3, 0.01);
      dupatta.rotation.z = 0.22;
      const goldCollar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.328), goldTrimMat);
      goldCollar.position.set(0, 0.53, 0.005);
      torso.add(kurtaHem, dupatta, goldCollar);

      if (npcVariantIdx % 3 === 0) {
        // Colorful Indian Pagdi / Turban
        const pagdiMat = new THREE.MeshStandardMaterial({
          color: npcVariantIdx % 6 === 0 ? 0xf97316 : 0xec4899,
          roughness: 0.6,
        });
        const turban = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.92, 0.085, 8, 16), pagdiMat);
        turban.rotation.x = Math.PI / 2 - 0.14;
        turban.position.set(0, headR * 0.62, -0.01);
        const turbanTop = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.88, 10, 8), pagdiMat);
        turbanTop.scale.set(1, 0.55, 1);
        turbanTop.position.set(0, headR * 0.72, -0.02);
        const kalgi = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), goldTrimMat);
        kalgi.position.set(0, headR * 1.15, headR * 0.45);
        headGroup.add(turban, turbanTop, kalgi);
      } else if (npcVariantIdx % 3 === 1) {
        // Traditional Crimson Bindi + Gold Earrings
        const bindiMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), bindiMat);
        bindi.position.set(0, headR * 0.22, headR * 1.01);
        headGroup.add(bindi);
      }
    }
  }

  const makeArm = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.54, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.34, 4, 8), shirtMat);
    sleeve.position.y = -0.21;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), skinMat);
    hand.position.y = -0.43;
    pivot.add(sleeve, hand);
    return pivot;
  };

  const leftArm = makeArm(0.345);
  const rightArm = makeArm(-0.345);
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
    wooferGroup.position.set(0, 0.36, -0.25);
    const wBoxMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42, metalness: 0.6 });
    const wChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
    const wConeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.35 });
    wooferLedMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    });

    const wCase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 0.14), wBoxMat);
    wCase.castShadow = true;
    const wHandle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.05), wChromeMat);
    wHandle.position.set(0, 0.17, 0);
    const wEq = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.03), wooferLedMat);
    wEq.position.set(0, 0.05, -0.072);
    wooferGroup.add(wCase, wHandle, wEq);

    wooferCones = [];
    const coneGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.04, 14);
    coneGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.16, 0.16]) {
      const cone = new THREE.Mesh(coneGeo, wConeMat);
      cone.position.set(sx, 0, -0.072);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.014, 8, 16), wChromeMat);
      ring.position.set(sx, 0, -0.08);
      wooferGroup.add(cone, ring);
      wooferCones.push(cone);
    }
    torso.add(wooferGroup);
  }

  // Job Offer Contractor Briefcase (shown on contractor NPCs)
  const jobBriefcase = new THREE.Group();
  const caseMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.35 });
  const caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.38), caseMat);
  const caseBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.125, 0.05, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.9 }),
  );
  caseBand.position.y = 0.05;
  jobBriefcase.add(caseBody, caseBand);
  jobBriefcase.position.set(-0.04, -0.1, 0.02);
  jobBriefcase.visible = false;
  weaponHold.add(jobBriefcase);

  // Player Begging Props + Mayor Crown (only created for Player character rig)
  let begProps: THREE.Group | undefined;
  let mayorCrown: THREE.Group | undefined;
  if (isPlayer) {
    begProps = new THREE.Group();
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.085, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.72 }),
    );
    cup.position.set(0.18, 0.09, 0.72);
    const coins = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.4, metalness: 0.9 }),
    );
    coins.position.set(0.18, 0.17, 0.72);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xd6b07c, roughness: 0.9 }),
    );
    board.position.set(-0.18, 0.2, 0.66);
    board.rotation.x = -0.35;
    begProps.add(cup, coins, board);
    begProps.visible = false;
    root.add(begProps);

    mayorCrown = new THREE.Group();
    const goldCrownMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.92,
    });
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.09, 12), goldCrownMat);
    mayorCrown.add(crownBand);
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 6), goldCrownMat);
      spike.position.set(Math.cos(ang) * 0.19, 0.09, Math.sin(ang) * 0.19);
      mayorCrown.add(spike);
    }
    mayorCrown.position.set(0, 1.08, 0);
    mayorCrown.visible = false;
    torso.add(mayorCrown);
  }

  // Gang Bandana + Glow Vest Trim (for Gangsters & Player Gang Allies)
  const gangBadge = new THREE.Group();
  const gangBadgeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const bandana = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.07, headR * 1.07, 0.075, 12), gangBadgeMat);
  bandana.position.set(0, 0.8, 0);
  const vestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.33), gangBadgeMat);
  vestStripe.position.set(0, 0.42, 0);
  gangBadge.add(bandana, vestStripe);
  gangBadge.visible = false;
  torso.add(gangBadge);

  // Witness Smartphone (raised during calling_police state)
  const phoneMesh = new THREE.Group();
  const phoneCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 }),
  );
  const phoneScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.115, 0.008),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    }),
  );
  phoneScreen.position.z = 0.014;
  phoneMesh.add(phoneCase, phoneScreen);
  phoneMesh.position.set(0.02, -0.46, 0.11);
  phoneMesh.rotation.x = -0.35;
  phoneMesh.visible = false;
  leftArm.add(phoneMesh);

  // School Backpack (for growing child/student NPCs)
  const schoolBag = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({
    color: npcVariantIdx % 2 === 0 ? 0xf43f5e : 0x0ea5e9,
    roughness: 0.72,
  });
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), bagMat);
  const bagPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.2, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.65 }),
  );
  bagPocket.position.set(0, -0.07, -0.1);
  schoolBag.add(bagBody, bagPocket);
  schoolBag.position.set(0, 0.3, -0.22);
  schoolBag.visible = false;
  torso.add(schoolBag);

  // Elite Boss Gangster Armor & Crown
  const bossCrown = new THREE.Group();
  const bossGold = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.7,
    metalness: 0.9,
    roughness: 0.2,
  });
  const bossHelm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.08, 10), bossGold);
  bossHelm.position.set(0, 1.04, 0);
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), bossGold);
  pauldronL.position.set(0.36, 0.56, 0);
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = -0.36;
  bossCrown.add(bossHelm, pauldronL, pauldronR);
  bossCrown.visible = false;
  torso.add(bossCrown);

  // Graduate Career Hat / Badge
  const careerHat = new THREE.Group();
  const careerHatMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.15 });
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 12), careerHatMat);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.13, 12), careerHatMat);
  hatTop.position.y = 0.08;
  careerHat.add(hatBrim, hatTop);
  careerHat.position.set(0, 1.0, 0);
  careerHat.visible = false;
  torso.add(careerHat);

  // Player Hero Power 3D Attachments (Spider-Man, Superman, Hulk, Iron Man, Doctor Strange)
  if (isPlayer) {
    // Iron Man Mark-L Arc Reactor & Gold Armor Plates
    heroArcReactor = new THREE.Group();
    const arcGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 3.2,
      roughness: 0.1,
    });
    const goldArmorMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.85,
      roughness: 0.22,
    });
    const arcRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 16), goldArmorMat);
    arcRing.position.set(0, 0.36, 0.165);
    const arcCore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.024, 12), arcGlowMat);
    arcCore.rotation.x = Math.PI / 2;
    arcCore.position.set(0, 0.36, 0.165);
    const ironVisor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), goldArmorMat);
    ironVisor.position.set(0, 0.78, 0.19);
    const repulsorL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), arcGlowMat);
    repulsorL.position.set(0.35, 0.09, 0.06);
    const repulsorR = repulsorL.clone();
    repulsorR.position.x = -0.35;
    heroArcReactor.add(arcRing, arcCore, ironVisor, repulsorL, repulsorR);
    heroArcReactor.visible = false;
    torso.add(heroArcReactor);

    // Doctor Strange Rotating Golden Eldritch Mandala Shield
    heroMandalaShield = new THREE.Group();
    const mandalaMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const outerMandala = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.022, 8, 24), mandalaMat);
    const innerMandala = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 6, 16), mandalaMat);
    const squareRune = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 4), mandalaMat);
    heroMandalaShield.add(outerMandala, innerMandala, squareRune);
    heroMandalaShield.position.set(0.38, 0.36, 0.34);
    heroMandalaShield.visible = false;
    torso.add(heroMandalaShield);

    // Spider-Man Chest Spider Emblem & Web Gauntlets
    heroSpiderGear = new THREE.Group();
    const spiderMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.9,
      roughness: 0.35,
    });
    const spiderCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), spiderMat);
    spiderCore.position.set(0, 0.36, 0.165);
    const webCuffL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.098, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }),
    );
    webCuffL.position.set(0.345, 0.16, 0);
    const webCuffR = webCuffL.clone();
    webCuffR.position.x = -0.345;
    heroSpiderGear.add(spiderCore, webCuffL, webCuffR);
    heroSpiderGear.visible = false;
    torso.add(heroSpiderGear);

    // Superman Crimson/Gold Diamond Chest Emblem
    heroSupermanEmblem = new THREE.Group();
    const supShield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.03, 4),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.8 }),
    );
    supShield.rotation.x = Math.PI / 2;
    supShield.position.set(0, 0.36, 0.162);
    const supInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.04, 4),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.9 }),
    );
    supInner.rotation.x = Math.PI / 2;
    supInner.position.set(0, 0.36, 0.165);
    heroSupermanEmblem.add(supShield, supInner);
    heroSupermanEmblem.visible = false;
    torso.add(heroSupermanEmblem);

    // Hulk Gamma Aura & Muscular Shoulder Bulk
    heroHulkAura = new THREE.Group();
    const gammaMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const hulkRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.98, 24), gammaMat);
    hulkRing.rotation.x = -Math.PI / 2;
    hulkRing.position.y = -0.8;
    const hulkShoulderMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
    const shL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), hulkShoulderMat);
    shL.position.set(0.36, 0.52, 0);
    const shR = shL.clone();
    shR.position.x = -0.36;
    heroHulkAura.add(hulkRing, shL, shR);
    heroHulkAura.visible = false;
    torso.add(heroHulkAura);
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
    capePivot,
    capeOuterMat,
    weaponMeshes: { pistol, smg, shotgun, carbine, gold_deagle, sniper, minigun },
    minigunBarrels,
    muzzleFlash,
    wooferGroup,
    wooferCones,
    wooferLedMat,
    begProps,
    mayorCrown,
    jobBriefcase,
    gangBadge,
    gangBadgeMat,
    phoneMesh,
    schoolBag,
    bossCrown,
    careerHat,
    careerHatMat,
    heroArcReactor,
    heroMandalaShield,
    heroSpiderGear,
    heroSupermanEmblem,
    heroHulkAura,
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
  festiveLightMats?: THREE.MeshStandardMaterial[],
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

  // Twinkling Festive Fairy Lights (Jhilimili) draped along eaves, roof ridges & porch
  if (festiveLightMats && festiveLightMats.length > 0) {
    const bulbGeo = new THREE.SphereGeometry(0.085, 6, 6);
    const eaveY = 0.34 + wallH + 0.04;
    const hw = w * 0.5 + 0.48;
    const hd = d * 0.5 + 0.48;
    const bulbPoints: THREE.Vector3[] = [];

    const addString = (
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      stepDist = 0.95,
      sag = 0.08,
    ) => {
      const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      const count = Math.max(3, Math.round(len / stepDist));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const px = THREE.MathUtils.lerp(x1, x2, t);
        const py = THREE.MathUtils.lerp(y1, y2, t) - 4 * sag * t * (1 - t);
        const pz = THREE.MathUtils.lerp(z1, z2, t);
        bulbPoints.push(new THREE.Vector3(px, py, pz));
      }
    };

    // 4 Roof eave perimeters
    addString(-hw, eaveY, -hd, hw, eaveY, -hd);
    addString(hw, eaveY, -hd, hw, eaveY, hd);
    addString(hw, eaveY, hd, -hw, eaveY, hd);
    addString(-hw, eaveY, hd, -hw, eaveY, -hd);

    // 4 Sloped hip-roof ridge strings climbing to roof peak + glowing rooftop finial
    const peakY = 0.34 + wallH + roofH + 0.08;
    addString(-hw, eaveY, -hd, 0, peakY, 0, 0.88, 0);
    addString(hw, eaveY, -hd, 0, peakY, 0, 0.88, 0);
    addString(hw, eaveY, hd, 0, peakY, 0, 0.88, 0);
    addString(-hw, eaveY, hd, 0, peakY, 0, 0.88, 0);
    bulbPoints.push(new THREE.Vector3(0, peakY + 0.14, 0));

    const buckets = festiveLightMats.map(() => [] as THREE.Vector3[]);
    bulbPoints.forEach((pt, idx) => {
      buckets[idx % festiveLightMats.length].push(pt);
    });
    const dummy = new THREE.Object3D();
    buckets.forEach((pts, mIdx) => {
      if (pts.length === 0) return;
      const inst = new THREE.InstancedMesh(bulbGeo, festiveLightMats[mIdx], pts.length);
      pts.forEach((pt, idx) => {
        dummy.position.copy(pt);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    });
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

  // Passenger NPCs on open deck (hidden until boarded when player pilots the ship)
  const passengerRigs: CharacterRig[] = [];
  const paxColors = [0xf472b6, 0x38bdf8, 0xfacc15, 0x34d399];
  const paxSkins = [0xe8bfa0, 0xf1c27d, 0xc68642, 0x8d5524];
  const paxCoords: Array<[number, number]> = [
    [-width * 0.28, boardPos.z + 1.8],
    [width * 0.28, boardPos.z + 1.8],
    [-width * 0.28, boardPos.z + 3.4],
    [width * 0.28, boardPos.z + 3.4],
  ];
  paxCoords.forEach(([px, pz], idx) => {
    const pRig = buildCharacterMesh(paxColors[idx % paxColors.length], 0x1e293b, paxSkins[idx % paxSkins.length], textures, false, {
      npcVariant: idx + 12,
    });
    pRig.root.position.set(px, deckY, pz);
    pRig.root.rotation.y = px < 0 ? Math.PI / 2 : -Math.PI / 2;
    pRig.root.visible = false;
    hullPivot.add(pRig.root);
    passengerRigs.push(pRig);
  });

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
    passengerRigs,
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

export function buildChairMesh(style: ChairStyle): THREE.Group {
  const g = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: style === 'valentine' ? 0xfbbf24 : style === 'cafe' ? 0x94a3b8 : 0x1e293b,
    roughness: style === 'valentine' ? 0.25 : 0.45,
    metalness: style === 'valentine' ? 0.85 : 0.6,
  });

  if (style === 'bench') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a5b32, roughness: 0.72, metalness: 0.05 });
    const w = 1.65;
    const seatY = 0.44;
    // 4 cast-iron bench legs
    for (const sx of [-w * 0.42, w * 0.42]) {
      for (const sz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, seatY, 0.07), frameMat);
        leg.position.set(sx, seatY * 0.5, sz);
        leg.castShadow = true;
        g.add(leg);
      }
      // Side armrests
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.52), frameMat);
      arm.position.set(sx, seatY + 0.22, 0);
      const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), frameMat);
      armPost.position.set(sx, seatY + 0.11, 0.22);
      g.add(arm, armPost);
    }
    // Slatted seat planks
    for (const sz of [-0.16, 0, 0.16]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.13), woodMat);
      slat.position.set(0, seatY, sz);
      slat.castShadow = true;
      slat.receiveShadow = true;
      g.add(slat);
    }
    // Slatted backrest tilted slightly backward (-Z)
    for (const by of [seatY + 0.22, seatY + 0.42]) {
      const backSlat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.13, 0.06), woodMat);
      backSlat.position.set(0, by, -0.24);
      backSlat.rotation.x = -0.14;
      backSlat.castShadow = true;
      g.add(backSlat);
    }
    for (const sx of [-w * 0.42, w * 0.42]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.06), frameMat);
      post.position.set(sx, seatY + 0.26, -0.24);
      post.rotation.x = -0.14;
      g.add(post);
    }
    return g;
  }

  if (style === 'cafe') {
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45, metalness: 0.1 });
    const seatY = 0.46;
    for (const sx of [-0.23, 0.23]) {
      for (const sz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, seatY, 8), frameMat);
        leg.position.set(sx, seatY * 0.5, sz);
        leg.castShadow = true;
        g.add(leg);
      }
    }
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.07, 16), cushionMat);
    seat.position.set(0, seatY, 0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.06), cushionMat);
    back.position.set(0, seatY + 0.28, -0.25);
    back.rotation.x = -0.12;
    back.castShadow = true;
    g.add(back);

    for (const sx of [-0.21, 0.21]) {
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 8), frameMat);
      spine.position.set(sx, seatY + 0.21, -0.24);
      spine.rotation.x = -0.12;
      g.add(spine);
    }
    return g;
  }

  // 'valentine' plush romantic rose-velvet chair with golden legs & heart backrest crest
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0x9f1239,
    emissiveIntensity: 0.22,
    roughness: 0.55,
    metalness: 0.08,
  });
  const pinkTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const seatY = 0.48;
  for (const sx of [-0.32, 0.32]) {
    for (const sz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, seatY, 8), frameMat);
      leg.position.set(sx, seatY * 0.5, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.72), velvetMat);
  cushion.position.set(0, seatY - 0.02, 0);
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  const backMain = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.56, 0.11), velvetMat);
  backMain.position.set(0, seatY + 0.28, -0.3);
  backMain.rotation.x = -0.12;
  backMain.castShadow = true;
  const heartCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), pinkTrimMat);
  heartCrest.position.set(0, seatY + 0.62, -0.34);
  for (const sx of [-0.38, 0.38]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.64), velvetMat);
    arm.position.set(sx, seatY + 0.13, -0.02);
    g.add(arm);
  }
  g.add(cushion, backMain, heartCrest);
  return g;
}

export function buildValentinePlazaMesh(
  festiveLightMats: THREE.MeshStandardMaterial[],
): { group: THREE.Group; floatingHeart: THREE.Group } {
  const group = new THREE.Group();

  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.45, metalness: 0.08 });
  const roseStoneMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.55, metalness: 0.05 });
  const heartNeonMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.85,
    roughness: 0.22,
    metalness: 0.2,
  });
  const pinkGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    emissive: 0xec4899,
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.85,
  });

  // Circular Rose-Marble Courtyard Terrace
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.2, 0.14, 32), marbleMat);
  terrace.position.y = 0.07;
  terrace.receiveShadow = true;
  const innerCircle = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.16, 32), roseStoneMat);
  innerCircle.position.y = 0.08;
  innerCircle.receiveShadow = true;
  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(8.3, 8.75, 40),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.155;
  group.add(terrace, innerCircle, plazaRing);

  // Giant 3D Heart Arch Monument on South edge (+Z = 3.2) facing North toward Vice City
  const heartArchShape = new THREE.Shape();
  heartArchShape.moveTo(0, 1.3);
  heartArchShape.bezierCurveTo(0, 0.4, -2.9, 0.6, -2.9, 2.7);
  heartArchShape.bezierCurveTo(-2.9, 4.3, -1.2, 5.1, 0, 3.85);
  heartArchShape.bezierCurveTo(1.2, 5.1, 2.9, 4.3, 2.9, 2.7);
  heartArchShape.bezierCurveTo(2.9, 0.6, 0, 0.4, 0, 1.3);

  const innerHeartHole = new THREE.Path();
  innerHeartHole.moveTo(0, 1.85);
  innerHeartHole.bezierCurveTo(0, 1.15, -2.1, 1.3, -2.1, 2.75);
  innerHeartHole.bezierCurveTo(-2.1, 3.75, -0.95, 4.25, 0, 3.25);
  innerHeartHole.bezierCurveTo(0.95, 4.25, 2.1, 3.75, 2.1, 2.75);
  innerHeartHole.bezierCurveTo(2.1, 1.3, 0, 1.15, 0, 1.85);
  heartArchShape.holes.push(innerHeartHole);

  const archGeo = new THREE.ExtrudeGeometry(heartArchShape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  archGeo.translate(0, 0, -0.34);
  const archMesh = new THREE.Mesh(archGeo, heartNeonMat);
  archMesh.position.set(0, 0.75, 3.1);
  archMesh.scale.setScalar(1.35);
  archMesh.castShadow = true;
  group.add(archMesh);

  // Monument pedestal pillars supporting the Heart Arch
  const archPedestal = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.95, 1.5), marbleMat);
  archPedestal.position.set(0, 0.55, 3.1);
  archPedestal.castShadow = true;
  archPedestal.receiveShadow = true;
  const pedTrim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 1.65), goldMat);
  pedTrim.position.set(0, 1.04, 3.1);
  group.add(archPedestal, pedTrim);

  // Center Floating 3D Heart Fountain Sculpture at (0, 0, -0.8)
  const fountainRim = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 10, 28), marbleMat);
  fountainRim.rotation.x = Math.PI / 2;
  fountainRim.position.set(0, 0.28, -0.8);
  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(1.62, 1.62, 0.22, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.25,
    }),
  );
  fountainWater.position.set(0, 0.22, -0.8);
  const fountainColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.25, 14), goldMat);
  fountainColumn.position.set(0, 0.72, -0.8);
  group.add(fountainRim, fountainWater, fountainColumn);

  const floatingHeart = new THREE.Group();
  floatingHeart.position.set(0, 2.05, -0.8);
  const miniHeartShape = new THREE.Shape();
  miniHeartShape.moveTo(0, -0.35);
  miniHeartShape.bezierCurveTo(0, -0.65, -0.75, -0.5, -0.75, 0.12);
  miniHeartShape.bezierCurveTo(-0.75, 0.58, -0.25, 0.78, 0, 0.42);
  miniHeartShape.bezierCurveTo(0.25, 0.78, 0.75, 0.58, 0.75, 0.12);
  miniHeartShape.bezierCurveTo(0.75, -0.5, 0, -0.65, 0, -0.35);
  const miniHeartGeo = new THREE.ExtrudeGeometry(miniHeartShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  miniHeartGeo.center();
  const miniHeartMesh = new THREE.Mesh(miniHeartGeo, pinkGlowMat);
  miniHeartMesh.castShadow = true;
  floatingHeart.add(miniHeartMesh);
  group.add(floatingHeart);

  // 4 Romantic Corner Rose Lamp Posts + Rose Bushes
  const corners: Array<[number, number]> = [
    [-6.2, -5.2],
    [6.2, -5.2],
    [-6.2, 4.8],
    [6.2, 4.8],
  ];
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const postPositions: THREE.Vector3[] = [];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.6, 8), goldMat);
    post.position.set(cx, 1.85, cz);
    post.castShadow = true;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), pinkGlowMat);
    globe.position.set(cx, 3.78, cz);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65, 1), bushMat);
    bush.position.set(cx * 0.88, 0.42, cz * 0.88);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), flowerMat);
    bloom.position.set(cx * 0.88, 0.92, cz * 0.88);
    group.add(post, globe, bush, bloom);
    postPositions.push(new THREE.Vector3(cx, 3.55, cz));
  }

  // Twinkling Romantic String Garlands linking corner lamp posts to the Heart Arch
  if (festiveLightMats.length > 0) {
    const bulbGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const archTopL = new THREE.Vector3(-3.4, 5.2, 3.1);
    const archTopR = new THREE.Vector3(3.4, 5.2, 3.1);
    const spans: Array<[THREE.Vector3, THREE.Vector3]> = [
      [postPositions[0], postPositions[1]],
      [postPositions[0], postPositions[2]],
      [postPositions[1], postPositions[3]],
      [postPositions[2], archTopL],
      [postPositions[3], archTopR],
    ];
    const buckets = festiveLightMats.map(() => [] as THREE.Vector3[]);
    let idx = 0;
    for (const [p1, p2] of spans) {
      for (let k = 1; k < 8; k++) {
        const t = k / 8;
        const pt = new THREE.Vector3().lerpVectors(p1, p2, t);
        pt.y -= 4 * 0.45 * t * (1 - t);
        buckets[idx % festiveLightMats.length].push(pt);
        idx++;
      }
    }
    const dummy = new THREE.Object3D();
    buckets.forEach((pts, mIdx) => {
      if (pts.length === 0) return;
      const inst = new THREE.InstancedMesh(bulbGeo, festiveLightMats[mIdx], pts.length);
      pts.forEach((pt, i) => {
        dummy.position.copy(pt);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    });
  }

  return { group, floatingHeart };
}

export interface LanternSpan {
  p1: THREE.Vector3;
  p2: THREE.Vector3;
  sag: number;
}

export function buildLanternGarlandsMesh(
  spans: LanternSpan[],
  redGlowMat: THREE.MeshStandardMaterial,
  goldGlowMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();
  if (spans.length === 0) return group;

  const cordPositions: number[] = [];
  const redPoints: THREE.Vector3[] = [];
  const goldPoints: THREE.Vector3[] = [];
  const capPositions: THREE.Vector3[] = [];

  for (let sIdx = 0; sIdx < spans.length; sIdx++) {
    const { p1, p2, sag } = spans[sIdx];
    const dist = p1.distanceTo(p2);
    if (dist < 2.0) continue;

    // Dark catenary suspension cord rendered via LineSegments (fast, crisp overhead wire)
    const cordSegs = 8;
    let prev = p1.clone();
    for (let k = 1; k <= cordSegs; k++) {
      const t = k / cordSegs;
      const cur = new THREE.Vector3().lerpVectors(p1, p2, t);
      cur.y -= 4 * sag * t * (1 - t);
      cordPositions.push(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z);
      prev = cur;
    }

    // Hang alternating glowing red & golden paper lanterns every ~1.85m along the span
    const lanternCount = Math.max(4, Math.min(14, Math.floor(dist / 1.85)));
    for (let k = 1; k < lanternCount; k++) {
      const t = k / lanternCount;
      const pt = new THREE.Vector3().lerpVectors(p1, p2, t);
      pt.y -= 4 * sag * t * (1 - t) + 0.28;
      if ((sIdx + k) % 2 === 0) {
        redPoints.push(pt);
      } else {
        goldPoints.push(pt);
      }
      capPositions.push(pt);
    }
  }

  if (cordPositions.length > 0) {
    const cordGeo = new THREE.BufferGeometry();
    cordGeo.setAttribute('position', new THREE.Float32BufferAttribute(cordPositions, 3));
    const cordMat = new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.78 });
    group.add(new THREE.LineSegments(cordGeo, cordMat));
  }

  const lanternBodyGeo = new THREE.SphereGeometry(0.27, 10, 8);
  lanternBodyGeo.scale(1.0, 0.88, 1.0);

  const dummy = new THREE.Object3D();

  const addLanternLayer = (pts: THREE.Vector3[], mat: THREE.MeshStandardMaterial) => {
    if (pts.length === 0) return;
    const inst = new THREE.InstancedMesh(lanternBodyGeo, mat, pts.length);
    for (let i = 0; i < pts.length; i++) {
      dummy.position.copy(pts[i]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  };

  addLanternLayer(redPoints, redGlowMat);
  addLanternLayer(goldPoints, goldGlowMat);

  // Gold top/bottom caps + hanging red/gold tassel under every lantern
  if (capPositions.length > 0) {
    const topCapGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.055, 8);
    topCapGeo.translate(0, 0.24, 0);
    const botCapGeo = new THREE.CylinderGeometry(0.12, 0.09, 0.055, 8);
    botCapGeo.translate(0, -0.24, 0);
    const tasselGeo = new THREE.CylinderGeometry(0.025, 0.05, 0.2, 6);
    tasselGeo.translate(0, -0.36, 0);

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      emissive: 0x78350f,
      emissiveIntensity: 0.45,
      roughness: 0.4,
      metalness: 0.5,
    });

    const addTrimLayer = (geo: THREE.BufferGeometry) => {
      const inst = new THREE.InstancedMesh(geo, trimMat, capPositions.length);
      for (let i = 0; i < capPositions.length; i++) {
        dummy.position.copy(capPositions[i]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    };

    addTrimLayer(topCapGeo);
    addTrimLayer(botCapGeo);
    addTrimLayer(tasselGeo);
  }

  return group;
}

export interface UfoRig {
  root: THREE.Group;
  ringGroup: THREE.Group;
  rimMat: THREE.MeshStandardMaterial;
  domeMat: THREE.MeshStandardMaterial;
  beamMesh: THREE.Mesh;
}

export function buildUfoMesh(): UfoRig {
  const root = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.9,
  });
  const darkRimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.32,
  });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.3,
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.86,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x4ade80,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });

  // Main flying saucer disc
  const saucer = new THREE.Mesh(new THREE.SphereGeometry(5.8, 28, 16), hullMat);
  saucer.scale.set(1, 0.22, 1);
  const underHull = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.4, 0.75, 20), darkRimMat);
  underHull.position.y = -0.7;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.35, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
  dome.position.y = 0.62;
  root.add(saucer, underHull, dome);

  // Rotating plasma ring lights around the saucer rim
  const ringGroup = new THREE.Group();
  const orbGeo = new THREE.SphereGeometry(0.32, 8, 8);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const orb = new THREE.Mesh(orbGeo, rimMat);
    orb.position.set(Math.cos(ang) * 5.1, 0.08, Math.sin(ang) * 5.1);
    ringGroup.add(orb);
  }
  root.add(ringGroup);

  // Translucent emerald/cyan tractor beam underneath
  const beamMesh = new THREE.Mesh(
    new THREE.ConeGeometry(7.2, 26, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beamMesh.position.y = -13.5;
  root.add(beamMesh);

  return { root, ringGroup, rimMat, domeMat, beamMesh };
}

export interface DeliveryHeliRig {
  root: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
}

export function buildDeliveryHelicopterMesh(): DeliveryHeliRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.8,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.5,
  });

  // Cabin fuselage
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 3.8), bodyMat);
  cabin.castShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.15, 1.25), glassMat);
  nose.position.set(0, -0.05, 2.25);
  nose.rotation.x = 0.25;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 3.6), accentMat);
  stripe.position.set(0, -0.15, 0);

  // Tail boom + vertical stabilizer
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 4.1), bodyMat);
  tailBoom.position.set(0, 0.28, -3.7);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 0.8), accentMat);
  fin.position.set(0, 0.85, -5.45);
  fin.rotation.x = -0.25;

  // Landing skids
  for (const sx of [-0.95, 0.95]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.18, 0.2);
    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.65, 6), metalMat);
    strutF.position.set(sx * 0.85, -0.9, 1.1);
    const strutR = strutF.clone();
    strutR.position.z = -0.8;
    root.add(skid, strutF, strutR);
  }

  // Main 4-blade rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.08, 0.1);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.55, 8), metalMat);
  mast.position.y = -0.2;
  mainRotor.add(mast);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.4), metalMat);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.set(Math.sin((i * Math.PI) / 2) * 2.15, 0.08, Math.cos((i * Math.PI) / 2) * 2.15);
    mainRotor.add(blade);
  }

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.32, 0.95, -5.55);
  const tb1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.25, 0.12), accentMat);
  const tb2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 1.25), accentMat);
  tailRotor.add(tb1, tb2);

  // Belly searchlight / beacon
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), beaconMat);
  beacon.position.set(0, -0.82, 0.8);

  root.add(cabin, nose, stripe, tailBoom, fin, mainRotor, tailRotor, beacon);
  return { root, mainRotor, tailRotor, beaconMat };
}

export interface WeaponDropCrateRig {
  root: THREE.Group;
  chuteGroup: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
}

export function buildWeaponDropCrateMesh(): WeaponDropCrateRig {
  const root = new THREE.Group();

  const crateMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.5 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.72), crateMat);
  box.position.y = 0.34;
  box.castShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.75), trimMat);
  band.position.y = 0.34;
  const starIcon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.76), beaconMat);
  starIcon.position.y = 0.34;

  // Vertical glowing pickup beam
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.45, 9, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 4.6;
  root.add(box, band, starIcon, beam);

  // Parachute canopy + shroud cords (hidden once crate lands)
  const chuteGroup = new THREE.Group();
  chuteGroup.position.y = 2.65;
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6, side: THREE.DoubleSide }),
  );
  chuteGroup.add(canopy);
  const cordMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0 });
  const cordPos: number[] = [];
  for (const [cx, cz] of [
    [-1.1, -0.7],
    [1.1, -0.7],
    [-1.1, 0.7],
    [1.1, 0.7],
  ]) {
    cordPos.push(cx, 0, cz, cx * 0.3, -1.95, cz * 0.3);
  }
  const cordGeo = new THREE.BufferGeometry();
  cordGeo.setAttribute('position', new THREE.Float32BufferAttribute(cordPos, 3));
  chuteGroup.add(new THREE.LineSegments(cordGeo, cordMat));
  root.add(chuteGroup);

  return { root, chuteGroup, beaconMat };
}

export interface FishingRodRig {
  rodGroup: THREE.Group;
  bobberMesh: THREE.Mesh;
  lineMesh: THREE.Line;
}

export function buildFishingRodRig(): FishingRodRig {
  const rodGroup = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.34, 8), handleMat);
  handle.rotation.x = Math.PI * 0.38;
  handle.position.set(0, 0.08, 0.12);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.022, 1.55, 8), rodMat);
  shaft.rotation.x = Math.PI * 0.38;
  shaft.position.set(0, 0.42, 0.85);
  rodGroup.add(handle, shaft);
  rodGroup.visible = false;

  const bobberMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.6, roughness: 0.3 }),
  );
  bobberMesh.visible = false;

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1], 3));
  const lineMesh = new THREE.Line(
    lineGeo,
    new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.82 }),
  );
  lineMesh.visible = false;
  lineMesh.frustumCulled = false;

  return { rodGroup, bobberMesh, lineMesh };
}

export function buildPlayerShowroomMesh(): { group: THREE.Group; statusMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const padMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.2 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.18, 16.5), padMat);
  pad.position.y = 0.09;
  pad.receiveShadow = true;
  group.add(pad);

  // Back office booth
  const office = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 3.8, 12.0),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.3 }),
  );
  office.position.set(-5.2, 2.0, 0);
  office.castShadow = true;
  office.receiveShadow = true;
  group.add(office);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 2.6, 10.6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, roughness: 0.1 }),
  );
  glass.position.set(-3.05, 1.8, 0);
  group.add(glass);

  // Showroom Canopy Overhead
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 0.28, 15.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.4 }),
  );
  canopy.position.set(-0.8, 4.65, 0);
  canopy.castShadow = true;
  group.add(canopy);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.65 });
  for (const pz of [-7.2, 7.2]) {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.5, 10), pillarMat);
    pil.position.set(4.8, 2.35, pz);
    pil.castShadow = true;
    group.add(pil);
  }

  // Glowing Neon Status Sign ("MY SHOWROOM") facing Ocean Drive (+X)
  const statusMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const neonBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 11.4), statusMat);
  neonBar.position.set(5.3, 4.8, 0);
  group.add(neonBar);

  // 3 Paved Car Display Bays
  const bayMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });
  for (const bz of [-4.8, 0, 4.8]) {
    const bayPad = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.06, 2.8), bayMat);
    bayPad.position.set(1.2, 0.2, bz);
    group.add(bayPad);
  }

  return { group, statusMat };
}

function buildTankMesh(textures: ProceduralTexturePack): VehicleRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 7.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  const armorMat = new THREE.MeshStandardMaterial({ color: 0x3f4a3c, roughness: 0.62, metalness: 0.45 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.2 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.6,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.1,
  });

  // Main armored hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 5.4), armorMat);
  hull.position.set(0, 0.85, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  const frontGlacis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.15), armorMat);
  frontGlacis.position.set(0, 0.76, 2.7);
  frontGlacis.rotation.x = 0.42;
  bodyPivot.add(hull, frontGlacis);

  // Armored side track pods + bogie wheels
  const wheelMeshes: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const trackPod = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.88, 5.8), trackMat);
    trackPod.position.set(side * 1.48, 0.52, 0);
    trackPod.castShadow = true;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.36, 5.65), armorMat);
    skirt.position.set(side * 1.5, 0.95, 0);
    bodyPivot.add(trackPod, skirt);

    for (let w = -2.2; w <= 2.21; w += 1.1) {
      const wheel = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.7, 12), darkMetal);
      disc.rotation.z = Math.PI / 2;
      wheel.add(disc);
      wheel.position.set(side * 1.48, 0.38, w);
      root.add(wheel);
      wheelMeshes.push(wheel);
    }

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.1), headlightMat);
    hl.position.set(side * 0.92, 0.95, 2.75);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.1), taillightMat);
    tl.position.set(side * 0.92, 0.95, -2.75);
    bodyPivot.add(hl, tl);
  }

  // Rotating Turret + Heavy Cannon Barrel
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 1.42, -0.1);
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.68, 8), armorMat);
  turretBase.position.y = 0.25;
  turretBase.castShadow = true;
  const turretBustle = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.58, 1.4), armorMat);
  turretBustle.position.set(0, 0.3, -0.82);
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 10), darkMetal);
  hatch.position.set(0.35, 0.62, -0.2);
  const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.38, 0.55), darkMetal);
  mantlet.position.set(0, 0.28, 1.05);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.6, 12), darkMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.3, 2.75);
  barrel.castShadow = true;
  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.42, 10), darkMetal);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, 0.3, 4.55);
  turretGroup.add(turretBase, turretBustle, hatch, mantlet, barrel, muzzleBrake);
  bodyPivot.add(turretGroup);

  const frontLeftPivot = new THREE.Group();
  const frontRightPivot = new THREE.Group();
  root.add(frontLeftPivot, frontRightPivot);

  const npcDriver = buildSeatedDriverMesh(0x3f4a3c, 0xd49b78, false, true);
  npcDriver.group.scale.setScalar(0.8);
  npcDriver.group.position.set(0, 1.35, 0);
  npcDriver.group.visible = false;
  const playerDriver = buildSeatedDriverMesh(0x18181b, 0xe8bfa0, false, true);
  playerDriver.group.scale.setScalar(0.8);
  playerDriver.group.position.set(0, 1.35, 0);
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
    passengerGroups: [],
    playerDriverShirtMat: playerDriver.shirtMat,
    turretGroup,
  };
}

export function buildChopperVehicleMesh(
  primaryHex: number,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): VehicleRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 7.5),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    metalness: 0.62,
    roughness: 0.24,
    clearcoat: 0.9,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 0.62,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfacc15,
    emissiveIntensity: 1.9,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
  });

  // Fuselage raised so landing skids sit on y=0
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.55, 3.85), paintMat);
  cabin.position.set(0, 1.45, 0);
  cabin.castShadow = true;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.12, 1.45), glassMat);
  canopy.position.set(0, 1.38, 2.15);
  canopy.rotation.x = 0.24;
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 4.2), paintMat);
  tailBoom.position.set(0, 1.72, -3.75);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.4, 0.85), paintMat);
  fin.position.set(0, 2.25, -5.5);
  fin.rotation.x = -0.25;
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), headlightMat);
  spot.position.set(0, 0.72, 2.15);
  const tailLed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), taillightMat);
  tailLed.position.set(0, 2.95, -5.55);
  bodyPivot.add(cabin, canopy, tailBoom, fin, spot, tailLed);

  // Skids & twin side rocket/gun pods
  for (const sx of [-1.02, 1.02]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.9, 8), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.08, 0.25);
    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), metalMat);
    strutF.position.set(sx * 0.85, 0.42, 1.25);
    const strutR = strutF.clone();
    strutR.position.z = -0.85;
    const gunPod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.4, 8), metalMat);
    gunPod.rotation.x = Math.PI / 2;
    gunPod.position.set(sx * 1.28, 1.05, 0.35);
    bodyPivot.add(skid, strutF, strutR, gunPod);
  }

  // Main 4-blade rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.58, 0.1);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.55, 8), metalMat);
  mast.position.y = -0.2;
  mainRotor.add(mast);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.9), metalMat);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.set(Math.sin((i * Math.PI) / 2) * 2.4, 0.06, Math.cos((i * Math.PI) / 2) * 2.4);
    mainRotor.add(blade);
  }
  bodyPivot.add(mainRotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.32, 2.35, -5.6);
  const tb1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.3, 0.14), metalMat);
  const tb2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 1.3), metalMat);
  tailRotor.add(tb1, tb2);
  bodyPivot.add(tailRotor);

  const frontLeftPivot = new THREE.Group();
  const frontRightPivot = new THREE.Group();
  root.add(frontLeftPivot, frontRightPivot);

  const npcDriver = buildSeatedDriverMesh(0x1e293b, 0xd49b78, false, true);
  npcDriver.group.scale.setScalar(0.84);
  npcDriver.group.position.set(0.34, 1.18, 1.55);
  npcDriver.group.visible = false;
  const playerDriver = buildSeatedDriverMesh(0x18181b, 0xe8bfa0, false, true);
  playerDriver.group.scale.setScalar(0.84);
  playerDriver.group.position.set(0.34, 1.18, 1.55);
  playerDriver.group.visible = false;
  const passenger = buildSeatedDriverMesh(0xf472b6, 0xf1c27d, false, true);
  passenger.group.scale.setScalar(0.84);
  passenger.group.position.set(-0.34, 1.18, 1.55);
  passenger.group.visible = false;
  bodyPivot.add(npcDriver.group, playerDriver.group, passenger.group);

  return {
    root,
    bodyPivot,
    frontLeftPivot,
    frontRightPivot,
    wheelMeshes: [],
    headlightMat,
    taillightMat,
    npcDriverGroup: npcDriver.group,
    playerDriverGroup: playerDriver.group,
    passengerGroups: [passenger.group],
    playerDriverShirtMat: playerDriver.shirtMat,
    mainRotor,
    tailRotor,
  };
}

export function buildSchoolMesh(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();

  const yardMat = new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.9, metalness: 0.02 });
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), yardMat);
  yard.rotation.x = -Math.PI / 2;
  yard.position.y = 0.045;
  yard.receiveShadow = true;
  group.add(yard);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78, metalness: 0.06 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.7,
  });

  // Main School Building + Side Wings
  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(22, 6.2, 9.6), wallMat);
  mainHall.position.set(0, 3.1, -6.5);
  mainHall.castShadow = true;
  mainHall.receiveShadow = true;

  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(14.5, 2.8, 4), roofMat);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.2, 1, 0.58);
  mainRoof.position.set(0, 7.6, -6.5);
  mainRoof.castShadow = true;

  // Clock Tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.6, 4.0), wallMat);
  tower.position.set(0, 8.6, -6.5);
  tower.castShadow = true;
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.7 }),
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 9.2, -4.45);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 12.5, -6.5);

  // School Banner ("SCHOOL") & Front Entrance Canopy
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 1.05, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.9 }),
  );
  banner.position.set(0, 5.2, -1.6);
  const windows = new THREE.Mesh(new THREE.BoxGeometry(19.5, 2.2, 9.8), glassMat);
  windows.position.set(0, 3.3, -6.5);
  const porch = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 3.6), trimMat);
  porch.position.set(0, 3.2, -0.2);

  // Basketball Court in School Courtyard
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9.5),
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.8 }),
  );
  court.rotation.x = -Math.PI / 2;
  court.position.set(-4.5, 0.06, 8.5);
  const hoopPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.6, 8), trimMat);
  hoopPole.position.set(2.2, 1.8, 8.5);
  const backboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.1, 1.6),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
  );
  backboard.position.set(2.0, 3.35, 8.5);

  // Flagpole
  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 7.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25 }),
  );
  flagPole.position.set(8.5, 3.6, 6.5);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.1, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.6 }),
  );
  flag.position.set(9.45, 6.45, 6.5);

  group.add(mainHall, mainRoof, tower, clockFace, spire, banner, windows, porch, court, hoopPole, backboard, flagPole, flag);
  return group;
}

export interface MonsterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLimb: THREE.Group;
  rightLimb: THREE.Group;
  auraRing: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
}

export function buildMonsterMesh(kind: 'water' | 'sky'): MonsterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinColor = kind === 'water' ? 0x0f766e : 0x4c1d95;
  const glowColor = kind === 'water' ? 0x22d3ee : 0xf43f5e;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.42,
    metalness: 0.28,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // Towering Titan Torso & Spined Back
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 5.4, 10), bodyMat);
  torso.position.y = 3.6;
  torso.castShadow = true;
  bodyGroup.add(torso);

  for (let s = 0; s < 5; s++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.55, 5), coreMat);
    spine.position.set(0, 2.2 + s * 1.1, -1.65);
    spine.rotation.x = -0.65;
    bodyGroup.add(spine);
  }

  // Monstrous Horned Head + Glowing Eyes
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), bodyMat);
  head.position.set(0, 7.1, 0.35);
  bodyGroup.add(head);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.9, 6), coreMat);
    horn.position.set(side * 0.95, 8.2, 0.2);
    horn.rotation.z = -side * 0.42;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), coreMat);
    eye.position.set(side * 0.56, 7.25, 1.45);
    bodyGroup.add(horn, eye);
  }

  // Massive Limbs / Wings / Fins
  const makeLimb = (side: number) => {
    const limb = new THREE.Group();
    limb.position.set(side * 2.2, 5.4, 0);
    if (kind === 'sky') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 2.1), bodyMat);
      wing.position.set(side * 1.9, 0.4, -0.3);
      wing.rotation.z = side * 0.28;
      const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 0.35), coreMat);
      wingEdge.position.set(side * 1.95, 0.55, 0.72);
      wingEdge.rotation.z = side * 0.28;
      limb.add(wing, wingEdge);
    } else {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 2.9, 5, 8), bodyMat);
      arm.position.set(side * 0.45, -1.4, 0.35);
      arm.rotation.z = side * 0.22;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 1.15), coreMat);
      fin.position.set(side * 0.95, -1.2, 0.1);
      limb.add(arm, fin);
    }
    return limb;
  };
  const leftLimb = makeLimb(1);
  const rightLimb = makeLimb(-1);
  bodyGroup.add(leftLimb, rightLimb);

  // Swirling Energy / Water Surge Ring at Base
  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.22, 8, 24),
    coreMat,
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.45;
  root.add(auraRing);

  return { root, bodyGroup, leftLimb, rightLimb, auraRing, coreMat };
}

export interface AnimalRig {
  root: THREE.Group;
  legs: THREE.Mesh[];
  tail: THREE.Mesh;
}

export function buildAnimalMesh(kind: 'dog' | 'cat' | 'deer'): AnimalRig {
  const root = new THREE.Group();
  const scale = kind === 'deer' ? 1.25 : kind === 'dog' ? 0.88 : 0.64;
  const furColor =
    kind === 'deer' ? 0xb45309 : kind === 'dog' ? 0xd97706 : 0xf1f5f9;
  const furMat = new THREE.MeshStandardMaterial({ color: furColor, roughness: 0.85 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36 * scale, 0.32 * scale, 0.72 * scale), furMat);
  body.position.y = 0.42 * scale;
  body.castShadow = true;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.26 * scale, 0.3 * scale), furMat);
  head.position.set(0, 0.62 * scale, 0.42 * scale);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.12 * scale, 0.16 * scale), noseMat);
  snout.position.set(0, 0.56 * scale, 0.58 * scale);

  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06 * scale, 0.16 * scale, 4), furMat);
  earL.position.set(0.09 * scale, 0.79 * scale, 0.38 * scale);
  const earR = earL.clone();
  earR.position.x = -0.09 * scale;

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale, 0.07 * scale, 0.32 * scale), furMat);
  tail.position.set(0, 0.52 * scale, -0.44 * scale);
  tail.rotation.x = 0.55;

  const legGeo = new THREE.BoxGeometry(0.085 * scale, 0.32 * scale, 0.085 * scale);
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of [
    [0.11 * scale, 0.24 * scale],
    [-0.11 * scale, 0.24 * scale],
    [0.11 * scale, -0.24 * scale],
    [-0.11 * scale, -0.24 * scale],
  ]) {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.16 * scale, lz);
    leg.castShadow = true;
    root.add(leg);
    legs.push(leg);
  }

  root.add(body, head, snout, earL, earR, tail);
  return { root, legs, tail };
}

export interface BirdFlockRig {
  group: THREE.Group;
  bodyInst: THREE.InstancedMesh;
  leftWingInst: THREE.InstancedMesh;
  rightWingInst: THREE.InstancedMesh;
  count: number;
}

export function buildBirdFlockMesh(count: number): BirdFlockRig {
  const group = new THREE.Group();
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });

  const bodyGeo = new THREE.ConeGeometry(0.14, 0.72, 6);
  bodyGeo.rotateX(Math.PI / 2);

  const leftWingGeo = new THREE.BoxGeometry(0.85, 0.04, 0.28);
  leftWingGeo.translate(0.42, 0, 0);

  const rightWingGeo = new THREE.BoxGeometry(0.85, 0.04, 0.28);
  rightWingGeo.translate(-0.42, 0, 0);

  const bodyInst = new THREE.InstancedMesh(bodyGeo, birdMat, count);
  const leftWingInst = new THREE.InstancedMesh(leftWingGeo, wingMat, count);
  const rightWingInst = new THREE.InstancedMesh(rightWingGeo, wingMat, count);
  bodyInst.frustumCulled = false;
  leftWingInst.frustumCulled = false;
  rightWingInst.frustumCulled = false;

  group.add(bodyInst, leftWingInst, rightWingInst);
  return { group, bodyInst, leftWingInst, rightWingInst, count };
}

export interface BheriyanAbductorRig {
  root: THREE.Group;
  lotusRing: THREE.Group;
  beamMesh: THREE.Mesh;
}

export function buildBheriyanAbductorMesh(): BheriyanAbductorRig {
  const root = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.85,
    roughness: 0.22,
  });
  const indigoMat = new THREE.MeshPhysicalMaterial({
    color: 0x312e81,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.9,
  });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
    transparent: true,
    opacity: 0.88,
  });
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf97316,
    emissiveIntensity: 2.6,
  });

  const hull = new THREE.Mesh(new THREE.SphereGeometry(5.2, 24, 14), indigoMat);
  hull.scale.set(1, 0.26, 1);
  const goldTrim = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.24, 8, 28), goldMat);
  goldTrim.rotation.x = Math.PI / 2;
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.15, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), domeMat);
  canopy.position.y = 0.65;
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 8), goldMat);
  finial.position.y = 2.9;
  root.add(hull, goldTrim, canopy, finial);

  const lotusRing = new THREE.Group();
  const petalGeo = new THREE.OctahedronGeometry(0.38, 0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const orb = new THREE.Mesh(petalGeo, orbMat);
    orb.position.set(Math.cos(a) * 4.55, 0.2, Math.sin(a) * 4.55);
    lotusRing.add(orb);
  }
  root.add(lotusRing);

  const beamMesh = new THREE.Mesh(
    new THREE.ConeGeometry(5.2, 18, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beamMesh.position.y = -9.2;
  beamMesh.visible = false;
  root.add(beamMesh);

  return { root, lotusRing, beamMesh };
}

export function buildBheriyanSkyPlanetMesh(): {
  group: THREE.Group;
  orbitRing: THREE.Mesh;
  lanternMats: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  const lanternMats: THREE.MeshStandardMaterial[] = [];

  // 1. Floating Planetary Rock Underside + Atmosphere Halo Ring
  const crustMat = new THREE.MeshStandardMaterial({ color: 0x3b2f4a, roughness: 0.9, flatShading: true });
  const coreUnderside = new THREE.Mesh(new THREE.ConeGeometry(66, 26, 18), crustMat);
  coreUnderside.rotation.x = Math.PI;
  coreUnderside.position.y = -13.2;
  group.add(coreUnderside);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.25 });
  const rimDisc = new THREE.Mesh(new THREE.CylinderGeometry(67.2, 65.5, 1.4, 32), rimMat);
  rimDisc.position.y = -0.7;
  group.add(rimDisc);

  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 });
  const plazaFloor = new THREE.Mesh(new THREE.CylinderGeometry(66, 66, 0.4, 32), plazaMat);
  plazaFloor.position.y = -0.15;
  plazaFloor.receiveShadow = true;
  group.add(plazaFloor);

  // Decorative Rangoli Courtyard Star Ring
  const rangoliMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
  const rangoliRing = new THREE.Mesh(new THREE.RingGeometry(15, 18.5, 24), rangoliMat);
  rangoliRing.rotation.x = -Math.PI / 2;
  rangoliRing.position.y = 0.08;
  group.add(rangoliRing);

  const orbitMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(73, 0.55, 8, 48), orbitMat);
  orbitRing.rotation.x = Math.PI / 2;
  orbitRing.position.y = -1.2;
  group.add(orbitRing);

  // 2. Bheriyan Mahal (Grand Indian Marble & Gold Palace Centerpiece at Z = -28 local)
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.42 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.22 });

  const mahal = new THREE.Group();
  mahal.position.set(0, 0, -28);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(28, 1.6, 18), sandstoneMat);
  plinth.position.y = 0.8;
  const hall = new THREE.Mesh(new THREE.BoxGeometry(24, 9.5, 14), marbleMat);
  hall.position.y = 6.35;
  hall.castShadow = true;

  // Central Onion/Lotus Dome + Golden Kalash Spire
  const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.8, 2.2, 16), sandstoneMat);
  domeDrum.position.y = 12.1;
  const mainDome = new THREE.Mesh(new THREE.SphereGeometry(5.6, 20, 14), marbleMat);
  mainDome.scale.set(1, 1.15, 1);
  mainDome.position.y = 15.0;
  const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 10), goldMat);
  kalash.position.y = 22.1;
  mahal.add(plinth, hall, domeDrum, mainDome, kalash);

  // 4 Corner Chhatri Domes
  for (const [cx, cz] of [[-10, -5.5], [10, -5.5], [-10, 5.5], [10, 5.5]]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 2.0, 10), sandstoneMat);
    drum.position.set(cx, 12.1, cz);
    const chhatri = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 10), goldMat);
    chhatri.position.set(cx, 13.6, cz);
    mahal.add(drum, chhatri);
  }
  group.add(mahal);

  // 3. Colorful Indian Bazaar Market Stalls & Festive Diwali Lantern Garlands
  const canopyColors = [0xf97316, 0x10b981, 0xec4899, 0x6366f1];
  const stallOffsets: Array<[number, number, number]> = [
    [-26, 8, Math.PI / 2],
    [-26, -8, Math.PI / 2],
    [26, 10, -Math.PI / 2],
    [-16, 26, 0],
    [14, 26, 0],
  ];
  stallOffsets.forEach(([sx, sz, rot], idx) => {
    const stall = new THREE.Group();
    stall.position.set(sx, 0, sz);
    stall.rotation.y = rot;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.1, 2.4), sandstoneMat);
    counter.position.y = 0.55;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 0.35, 3.2),
      new THREE.MeshStandardMaterial({ color: canopyColors[idx % canopyColors.length], roughness: 0.6 }),
    );
    canopy.position.y = 3.2;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, metalness: 0.4 });
    for (const px of [-2.6, 2.6]) {
      for (const pz of [-1.2, 1.2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), poleMat);
        p.position.set(px, 1.6, pz);
        stall.add(p);
      }
    }
    const lMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: idx % 2 === 0 ? 0xf97316 : 0xfacc15,
      emissiveIntensity: 2.2,
    });
    lanternMats.push(lMat);
    for (let lx = -2; lx <= 2; lx += 2) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lMat);
      orb.position.set(lx, 2.85, 1.35);
      stall.add(orb);
    }
    stall.add(counter, canopy);
    group.add(stall);
  });

  // 4. Indian Tricolor Flag Pillars around the Grand Courtyard
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xff9933, roughness: 0.5 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x138808, roughness: 0.5 });
  const chakraMat = new THREE.MeshStandardMaterial({ color: 0x000080, roughness: 0.4 });
  for (const [fx, fz] of [[-13, -15], [13, -15], [-34, 0], [34, 24]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8.5, 8), goldMat);
    pole.position.set(fx, 4.25, fz);
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.58, 0.08), saffronMat);
    fTop.position.set(fx + 1.4, 8.0, fz);
    const fMid = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.58, 0.08), whiteMat);
    fMid.position.set(fx + 1.4, 7.42, fz);
    const fBot = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.58, 0.08), greenMat);
    fBot.position.set(fx + 1.4, 6.84, fz);
    const chakra = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12), chakraMat);
    chakra.rotation.x = Math.PI / 2;
    chakra.position.set(fx + 1.4, 7.42, fz);
    group.add(pole, fTop, fMid, fBot, chakra);
  }

  // 5. Glowing Sky Helipad on East Rim (for Helicopter & Hero landings)
  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 8.8, 0.25, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
  );
  padBase.position.set(36, 0.14, 0);
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(6.8, 7.6, 24),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }),
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(36, 0.28, 0);
  const hMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 5.2), hMat);
  hLeft.position.set(34.3, 0.28, 0);
  const hRight = hLeft.clone();
  hRight.position.x = 37.7;
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.9), hMat);
  hBar.position.set(36, 0.28, 0);
  group.add(padBase, padRing, hLeft, hRight, hBar);

  return { group, orbitRing, lanternMats };
}






