import * as THREE from 'three';
import { createTieDyeTexture, getPlacardTexture } from '../textures';

export interface AnimatedActor {
  group: THREE.Group;
  width: number; // collision/platform half-span * 2 in world X units
  kind: 'hazard' | 'raft' | 'diving_pod';
  isSubmerged?: boolean;
  divePhase?: number;
  diveWarning?: number; // 0 = safe, 0..1 = warning blink, 1 = underwater
  startleTimer: number;
  update: (time: number, dt: number, speed: number) => void;
}

// Shared cached materials & textures for crisp 60fps performance
let sharedMaterialsInitialized = false;
const tieDyeMats: THREE.MeshStandardMaterial[] = [];
const blueHairMats: THREE.MeshStandardMaterial[] = [];
const skinMats: THREE.MeshStandardMaterial[] = [];
let denimMat!: THREE.MeshStandardMaterial;
let goldMat!: THREE.MeshStandardMaterial;
let roseLensMat!: THREE.MeshStandardMaterial;
let woodMat!: THREE.MeshStandardMaterial;
let sandalMat!: THREE.MeshStandardMaterial;

function ensureSharedMaterials(): void {
  if (sharedMaterialsInitialized) return;
  sharedMaterialsInitialized = true;

  for (let i = 0; i < 3; i++) {
    tieDyeMats.push(
      new THREE.MeshStandardMaterial({
        map: createTieDyeTexture(i),
        roughness: 0.65,
        metalness: 0.05,
      })
    );
  }

  const hairColors = [0x00a8ff, 0x06b6d4, 0x2563eb, 0x00d2ff];
  for (const hex of hairColors) {
    blueHairMats.push(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.16,
        roughness: 0.52,
        metalness: 0.08,
      })
    );
  }

  const skinTones = [0xf5cba7, 0xe0ac69, 0x8d5524, 0xf1c27d];
  for (const hex of skinTones) {
    skinMats.push(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.68,
      })
    );
  }

  denimMat = new THREE.MeshStandardMaterial({ color: 0x3b6998, roughness: 0.8 });
  goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.85,
    roughness: 0.22,
  });
  roseLensMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xbe123c,
    emissiveIntensity: 0.35,
    metalness: 0.5,
    roughness: 0.15,
  });
  woodMat = new THREE.MeshStandardMaterial({ color: 0x9a6b3b, roughness: 0.78 });
  sandalMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
}

interface HippieCharacterRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  phaseOffset: number;
}

function buildSingleHippie(variant: number, hasSign: boolean): HippieCharacterRig {
  ensureSharedMaterials();

  const root = new THREE.Group();
  const hairMat = blueHairMats[variant % blueHairMats.length];
  const tieMat = tieDyeMats[variant % tieDyeMats.length];
  const skinMat = skinMats[variant % skinMats.length];

  // Legs (Bell-bottoms + Birkenstocks)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.42, 0);
  const legGeo = new THREE.CylinderGeometry(0.068, 0.105, 0.40, 8);
  const lPants = new THREE.Mesh(legGeo, denimMat);
  lPants.position.y = -0.20;
  lPants.castShadow = true;
  leftLeg.add(lPants);
  const footGeo = new THREE.BoxGeometry(0.11, 0.06, 0.19);
  const lShoe = new THREE.Mesh(footGeo, sandalMat);
  lShoe.position.set(0, -0.39, 0.03);
  leftLeg.add(lShoe);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.42, 0);
  const rPants = new THREE.Mesh(legGeo, denimMat);
  rPants.position.y = -0.20;
  rPants.castShadow = true;
  rightLeg.add(rPants);
  const rShoe = new THREE.Mesh(footGeo, sandalMat);
  rShoe.position.set(0, -0.39, 0.03);
  rightLeg.add(rShoe);
  root.add(rightLeg);

  // Tie-dye Tunic Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.48, 10), tieMat);
  torso.position.y = 0.64;
  torso.castShadow = true;
  root.add(torso);

  // Peace Medallion on Chest
  const medallion = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 14), goldMat);
  medallion.position.set(0, 0.71, 0.19);
  root.add(medallion);

  // Head + Rose-tinted John Lennon Glasses
  const head = new THREE.Group();
  head.position.set(0, 1.03, 0);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Iconic Round Rose Glasses (facing +Z in character local space)
  const lensGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.02, 12);
  lensGeo.rotateX(Math.PI / 2);
  const leftLens = new THREE.Mesh(lensGeo, roseLensMat);
  leftLens.position.set(-0.065, 0.02, 0.165);
  head.add(leftLens);

  const rightLens = new THREE.Mesh(lensGeo, roseLensMat);
  rightLens.position.set(0.065, 0.02, 0.165);
  head.add(rightLens);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), goldMat);
  bridge.position.set(0, 0.02, 0.172);
  head.add(bridge);

  // VIVID BLUE HAIRSTYLES (4 distinct silhouettes!)
  const hairStyle = variant % 4;
  if (hairStyle === 0) {
    // Giant Spherical Electric-Blue Afro + Flower Headband
    const afro = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), hairMat);
    afro.position.set(0, 0.11, -0.02);
    afro.castShadow = true;
    head.add(afro);

    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.185, 0.022, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 })
    );
    headband.rotation.x = Math.PI / 2 - 0.15;
    headband.position.y = 0.07;
    head.add(headband);

    // Little yellow/white daisy on the afro
    const flower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055), goldMat);
    flower.position.set(0.21, 0.18, 0.14);
    head.add(flower);
  } else if (hairStyle === 1) {
    // Towering Neon-Cyan Punk Hippie Mohawk
    const baseCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    head.add(baseCap);
    for (let s = 0; s < 5; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 6), hairMat);
      const angle = -0.55 + s * 0.28;
      spike.position.set(0, Math.cos(angle) * 0.24 + 0.04, -Math.sin(angle) * 0.22);
      spike.rotation.x = -angle;
      spike.castShadow = true;
      head.add(spike);
    }
  } else if (hairStyle === 2) {
    // Long Flowing Cobalt Twin Braids + Headband
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), hairMat);
    crown.position.set(0, 0.06, -0.02);
    crown.castShadow = true;
    head.add(crown);

    for (const side of [-1, 1]) {
      const braid = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34, 4, 8), hairMat);
      braid.position.set(side * 0.17, -0.14, -0.03);
      braid.rotation.z = side * 0.18;
      head.add(braid);
    }
  } else {
    // Sky-Blue Top-Knot Man-Bun + Shaggy Blue Beard
    const mane = new THREE.Mesh(new THREE.SphereGeometry(0.205, 12, 10), hairMat);
    mane.position.set(0, 0.05, -0.03);
    head.add(mane);

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), hairMat);
    bun.position.set(0, 0.27, -0.05);
    bun.castShadow = true;
    head.add(bun);

    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.19, 8), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.13, 0.10);
    head.add(beard);
  }

  root.add(head);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.048, 0.28, 4, 8);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.23, 0.82, 0);
  const lArmMesh = new THREE.Mesh(armGeo, skinMat);
  lArmMesh.position.y = -0.15;
  leftArm.add(lArmMesh);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.23, 0.82, 0);
  const rArmMesh = new THREE.Mesh(armGeo, skinMat);
  rArmMesh.position.y = -0.15;
  rightArm.add(rArmMesh);

  // Protest Placard Sign held high!
  if (hasSign) {
    rightArm.rotation.x = -2.45; // Arm raised holding placard
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 6), woodMat);
    stick.position.set(0, -0.44, 0.04);
    rightArm.add(stick);

    const signMat = new THREE.MeshStandardMaterial({
      map: getPlacardTexture(variant),
      roughness: 0.55,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.035), signMat);
    board.position.set(0, -0.82, 0.04);
    // Flip upright since arm is rotated upward
    board.rotation.x = Math.PI;
    board.castShadow = true;
    rightArm.add(board);
  }

  root.add(rightArm);

  return {
    root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    phaseOffset: variant * 1.37,
  };
}

export function createMarchingHippieGroup(count: number, seed: number, dirSign: number): AnimatedActor {
  const group = new THREE.Group();
  const rigs: HippieCharacterRig[] = [];
  const spacing = 0.82;

  for (let i = 0; i < count; i++) {
    const hasSign = i === 0 || (count >= 3 && i === 2);
    const rig = buildSingleHippie(seed + i, hasSign);
    const xOffset = (i - (count - 1) / 2) * spacing;
    const zJitter = (i % 2 === 0 ? -1 : 1) * 0.12;
    rig.root.position.set(xOffset, 0, zJitter);
    // Face travel direction (+X -> rotation.y = PI/2, -X -> rotation.y = -PI/2)
    // Tilt slightly toward camera (+Z) so protest signs & glasses are super readable!
    rig.root.rotation.y = dirSign > 0 ? Math.PI * 0.36 : -Math.PI * 0.36;
    group.add(rig.root);
    rigs.push(rig);
  }

  const actor: AnimatedActor = {
    group,
    width: count * spacing + 0.35,
    kind: 'hazard',
    startleTimer: 0,
    update(time: number, dt: number, speed: number) {
      if (actor.startleTimer > 0) {
        actor.startleTimer = Math.max(0, actor.startleTimer - dt);
      }
      const pace = time * (4.2 + Math.abs(speed) * 0.85);
      for (let i = 0; i < rigs.length; i++) {
        const r = rigs[i];
        const p = pace + r.phaseOffset;
        const swing = Math.sin(p) * 0.58;
        r.leftLeg.rotation.x = swing;
        r.rightLeg.rotation.x = -swing;
        r.leftArm.rotation.x = -swing * 0.8;
        // Bobbing march + startle jump when Cybertruck honks!
        const startleHop =
          actor.startleTimer > 0 ? Math.sin((actor.startleTimer / 0.45) * Math.PI) * 0.48 : 0;
        r.root.position.y = Math.abs(Math.cos(p)) * 0.09 + startleHop;
        r.head.rotation.z = Math.sin(p * 0.5) * 0.12;
        if (actor.startleTimer > 0) {
          r.head.rotation.y = Math.sin(time * 28) * 0.45;
        } else {
          r.head.rotation.y = 0;
        }
      }
    },
  };

  return actor;
}

export function createSkaterHippie(seed: number, dirSign: number): AnimatedActor {
  ensureSharedMaterials();
  const group = new THREE.Group();

  // Bamboo Longboard with neon cyan cruiser wheels
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(1.08, 0.045, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 })
  );
  deck.position.y = 0.11;
  deck.castShadow = true;
  group.add(deck);

  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x00f5d4,
    emissive: 0x00f5d4,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const wheelGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.06, 10);
  wheelGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.36, -0.16],
    [0.36, -0.16],
    [-0.36, 0.16],
    [0.36, 0.16],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.065, wz);
    group.add(w);
  }

  // Crouched surfing blue-haired hippie on top!
  const rig = buildSingleHippie(seed + 1, true);
  rig.root.position.set(0, 0.12, 0);
  rig.root.rotation.y = dirSign > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
  rig.leftLeg.rotation.x = -0.35;
  rig.rightLeg.rotation.x = 0.35;
  rig.leftArm.rotation.z = -0.8;
  group.add(rig.root);

  const actor: AnimatedActor = {
    group,
    width: 1.05,
    kind: 'hazard',
    startleTimer: 0,
    update(time: number, dt: number) {
      if (actor.startleTimer > 0) {
        actor.startleTimer = Math.max(0, actor.startleTimer - dt);
      }
      const carve = Math.sin(time * 6 + seed) * 0.09;
      group.rotation.x = carve;
      const hop =
        actor.startleTimer > 0 ? Math.sin((actor.startleTimer / 0.45) * Math.PI) * 0.42 : 0;
      rig.root.position.y = 0.12 + Math.abs(Math.sin(time * 5)) * 0.04 + hop;
    },
  };
  return actor;
}

export function createPeaceVan(seed: number, dirSign: number): AnimatedActor {
  ensureSharedMaterials();
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);

  // Retro VW-inspired Flower-Power Microbus oriented along X axis
  const lowerMat = tieDyeMats[seed % tieDyeMats.length];
  const upperMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    roughness: 0.35,
    metalness: 0.1,
  });

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.62, 1.12), lowerMat);
  lowerBody.position.y = 0.50;
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  inner.add(lowerBody);

  const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.52, 1.04), upperMat);
  upperCabin.position.y = 1.04;
  upperCabin.castShadow = true;
  inner.add(upperCabin);

  // Tinted panoramic microbus windows
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.12,
    metalness: 0.65,
  });
  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.34, 1.07), winMat);
  sideWindows.position.y = 1.04;
  inner.add(sideWindows);

  const frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(2.41, 0.34, 0.88), winMat);
  frontWindshield.position.y = 1.04;
  inner.add(frontWindshield);

  // Giant Golden Peace Emblem on front nose (+X side of inner before flipping)
  const noseX = 1.29;
  const peaceRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 18), goldMat);
  peaceRing.rotation.y = Math.PI / 2;
  peaceRing.position.set(noseX, 0.56, 0);
  inner.add(peaceRing);

  const peaceBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.04), goldMat);
  peaceBar.position.set(noseX, 0.56, 0);
  inner.add(peaceBar);

  // Warm round vintage headlights
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 2.2,
  });
  const lampGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.05, 12);
  lampGeo.rotateZ(Math.PI / 2);
  for (const lz of [-0.36, 0.36]) {
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(noseX, 0.42, lz);
    inner.add(lamp);
  }

  // Rooftop Surfboard + Blue-Haired Hippie popping out the sunroof!
  const surfboard = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.16, 1.45, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25 })
  );
  surfboard.rotation.z = Math.PI / 2;
  surfboard.scale.set(1, 1, 0.25);
  surfboard.position.set(-0.2, 1.36, -0.26);
  inner.add(surfboard);

  // Blue-haired hippie popping out of sunroof!
  const topper = buildSingleHippie(seed, false);
  topper.root.position.set(0.32, 0.72, 0.12);
  topper.root.rotation.y = 0.25;
  inner.add(topper.root);

  // 4 Whitewall wheels
  const vanWheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14);
  vanWheelGeo.rotateX(Math.PI / 2);
  const vanTireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const wheels: THREE.Mesh[] = [];
  for (const [wx, wz] of [
    [-0.78, -0.54],
    [0.78, -0.54],
    [-0.78, 0.54],
    [0.78, 0.54],
  ]) {
    const w = new THREE.Mesh(vanWheelGeo, vanTireMat);
    w.position.set(wx, 0.24, wz);
    inner.add(w);
    wheels.push(w);
  }

  if (dirSign < 0) {
    inner.rotation.y = Math.PI;
  }

  const actor: AnimatedActor = {
    group,
    width: 2.55,
    kind: 'hazard',
    startleTimer: 0,
    update(time: number, dt: number, speed: number) {
      if (actor.startleTimer > 0) {
        actor.startleTimer = Math.max(0, actor.startleTimer - dt);
      }
      // Grooving van suspension bounce!
      const bounce = Math.sin(time * 9 + seed) * 0.03;
      const startleJump =
        actor.startleTimer > 0 ? Math.sin((actor.startleTimer / 0.45) * Math.PI) * 0.26 : 0;
      inner.position.y = bounce + startleJump;
      inner.rotation.x = Math.cos(time * 7 + seed) * 0.025;
      for (const w of wheels) {
        w.rotation.z -= dt * Math.abs(speed) * 3.2;
      }
    },
  };

  return actor;
}

export function createSolarRaft(lengthUnits: number, seed: number): AnimatedActor {
  ensureSharedMaterials();
  const group = new THREE.Group();

  // Buoyant driftwood & bamboo eco-barge that carries the Cybertruck across the canal!
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xa16207,
    roughness: 0.72,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(lengthUnits, 0.28, 1.56), deckMat);
  deck.position.y = -0.04;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // Side float pontoons with cyan eco-stripes so platform boundaries are crystal clear
  const pontoonGeo = new THREE.CylinderGeometry(0.16, 0.16, lengthUnits + 0.16, 10);
  pontoonGeo.rotateZ(Math.PI / 2);
  for (const pz of [-0.76, 0.76]) {
    const p = new THREE.Mesh(pontoonGeo, trimMat);
    p.position.set(0, -0.06, pz);
    group.add(p);
  }

  // Plank grooves on deck
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.85 });
  const plankCount = Math.floor(lengthUnits * 2.2);
  for (let i = 1; i < plankCount; i++) {
    const px = -lengthUnits / 2 + (i / plankCount) * lengthUnits;
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.29, 1.48), plankMat);
    groove.position.set(px, -0.035, 0);
    group.add(groove);
  }

  // Corner warm eco-lantern posts
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 1.6,
  });
  for (const lx of [-lengthUnits / 2 + 0.18, lengthUnits / 2 - 0.18]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 6), woodMat);
    post.position.set(lx, 0.22, -0.68);
    group.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), lanternMat);
    bulb.position.set(lx, 0.40, -0.68);
    group.add(bulb);
  }

  const actor: AnimatedActor = {
    group,
    width: lengthUnits,
    kind: 'raft',
    startleTimer: 0,
    update(time: number) {
      group.position.y = Math.sin(time * 2.4 + seed) * 0.035;
      group.rotation.z = Math.cos(time * 1.8 + seed) * 0.015;
    },
  };
  return actor;
}

export function createDivingPeacePods(podCount: number, seed: number): AnimatedActor {
  ensureSharedMaterials();
  const group = new THREE.Group();
  const spacing = 1.28;
  const totalWidth = podCount * spacing;

  const ringMeshes: THREE.Mesh[] = [];
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.2,
    roughness: 0.25,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.4,
  });

  for (let i = 0; i < podCount; i++) {
    const px = (i - (podCount - 1) / 2) * spacing;
    const pod = new THREE.Group();
    pod.position.set(px, 0, 0);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.50, 0.24, 14), padMat);
    base.position.y = -0.03;
    base.receiveShadow = true;
    pod.add(base);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.065, 8, 20), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.07;
    pod.add(ring);
    ringMeshes.push(ring);

    group.add(pod);
  }

  const cyclePeriod = 6.8; // seconds per dive cycle

  const actor: AnimatedActor = {
    group,
    width: totalWidth,
    kind: 'diving_pod',
    isSubmerged: false,
    divePhase: seed * 1.9,
    diveWarning: 0,
    startleTimer: 0,
    update(time: number) {
      const cycle = ((time + (actor.divePhase ?? 0)) % cyclePeriod) / cyclePeriod;
      // 0.00 - 0.58: Safe & afloat (emerald/teal glow)
      // 0.58 - 0.78: Flashing amber/red warning!
      // 0.78 - 0.94: Submerged underwater!
      // 0.94 - 1.00: Resurfacing!
      if (cycle < 0.58) {
        actor.isSubmerged = false;
        actor.diveWarning = 0;
        group.position.y = Math.sin(time * 3 + seed) * 0.03;
        ringMat.color.setHex(0x2dd4bf);
        ringMat.emissive.setHex(0x14b8a6);
        ringMat.emissiveIntensity = 1.2;
      } else if (cycle < 0.78) {
        actor.isSubmerged = false;
        actor.diveWarning = (cycle - 0.58) / 0.20;
        const blink = Math.sin(time * 28) > 0;
        ringMat.color.setHex(blink ? 0xfb7185 : 0xfacc15);
        ringMat.emissive.setHex(blink ? 0xe11d48 : 0xd97706);
        ringMat.emissiveIntensity = blink ? 2.8 : 1.0;
        group.position.y = -0.05 + Math.sin(time * 22) * 0.025;
      } else if (cycle < 0.94) {
        actor.isSubmerged = true;
        actor.diveWarning = 1;
        const subT = Math.sin(((cycle - 0.78) / 0.16) * Math.PI);
        group.position.y = -0.44 * Math.min(1, subT * 1.6);
        ringMat.emissiveIntensity = 0.25;
      } else {
        actor.isSubmerged = false;
        actor.diveWarning = 0;
        const riseT = (cycle - 0.94) / 0.06;
        group.position.y = -0.35 * (1 - riseT);
        ringMat.color.setHex(0x2dd4bf);
        ringMat.emissive.setHex(0x14b8a6);
        ringMat.emissiveIntensity = 1.2;
      }
    },
  };

  return actor;
}
