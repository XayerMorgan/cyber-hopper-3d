import * as THREE from 'three';
import {
  SteelTextures,
  createPlazaTexture,
  createRoadTexture,
  createWaterNormalTexture,
} from '../textures';
import { createCybertruck } from './cybertruck';

export const CELL = 2.0;
export const HALF_COLS = 6; // playable cols: -6 .. +6 (13 columns)
export const MAX_X = HALF_COLS * CELL; // 12.0
export const GOAL_COLS = [-4, -2, 0, 2, 4]; // 5 Supercharger bays at x = -8, -4, 0, 4, 8

export function rowToZ(row: number): number {
  return (6 - row) * CELL;
}

export interface SuperchargerBay {
  col: number;
  x: number;
  z: number;
  occupied: boolean;
  dockedTruck: THREE.Group;
  archGlowMat: THREE.MeshStandardMaterial;
  padGlowMat: THREE.MeshStandardMaterial;
}

export interface WorldStage {
  group: THREE.Group;
  bays: SuperchargerBay[];
  bonusMesh: THREE.Group;
  bonusBayIndex: number;
  update: (time: number, dt: number) => void;
  setBayOccupied: (index: number, occupied: boolean) => void;
  resetBays: () => void;
}

function createTree(scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 0.75 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 })
  );
  trunk.position.y = 0.37 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const foliageColors = [0x15803d, 0x16a34a, 0x22c55e];
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry((0.72 - i * 0.16) * scale, (0.85 - i * 0.12) * scale, 7),
      new THREE.MeshStandardMaterial({
        color: foliageColors[i],
        roughness: 0.65,
        flatShading: true,
      })
    );
    cone.position.y = (0.88 + i * 0.46) * scale;
    cone.castShadow = true;
    tree.add(cone);
  }
  return tree;
}

function createSuperchargerPedestal(archGlowMat: THREE.MeshStandardMaterial): THREE.Group {
  const pedestal = new THREE.Group();

  const whiteCabinetMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.22,
    metalness: 0.15,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.5,
  });

  // Left & Right white pillars + top bridge forming the iconic hollow Supercharger stall
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.24), whiteCabinetMat);
  leftPillar.position.set(-0.30, 0.725, 0);
  leftPillar.castShadow = true;
  pedestal.add(leftPillar);

  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.24), whiteCabinetMat);
  rightPillar.position.set(0.30, 0.725, 0);
  rightPillar.castShadow = true;
  pedestal.add(rightPillar);

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 0.26), whiteCabinetMat);
  topCap.position.set(0, 1.38, 0);
  topCap.castShadow = true;
  pedestal.add(topCap);

  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.36), darkTrimMat);
  basePlinth.position.set(0, 0.06, 0);
  pedestal.add(basePlinth);

  // Glowing inner crimson/emerald ring inside the Supercharger arch
  const innerLining = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.05, 0.12), archGlowMat);
  innerLining.position.set(0, 0.72, 0);
  pedestal.add(innerLining);

  return pedestal;
}

export function createWorldStage(
  maxAnisotropy: number,
  steelTextures: SteelTextures
): WorldStage {
  const group = new THREE.Group();
  const stageWidth = 54;

  const plazaTex = createPlazaTexture(maxAnisotropy);
  const roadTex = createRoadTexture(maxAnisotropy);
  const waterNormal = createWaterNormalTexture();

  const plazaMat = new THREE.MeshStandardMaterial({
    map: plazaTex,
    roughness: 0.65,
    metalness: 0.15,
  });

  // 1. Row 0 Start Plaza (plus apron behind row 0 so chase camera sees rich ground)
  const startApron = new THREE.Mesh(new THREE.BoxGeometry(stageWidth, 0.4, 7.0), plazaMat);
  startApron.position.set(0, -0.2, rowToZ(0) + 2.5);
  startApron.receiveShadow = true;
  group.add(startApron);

  // 2. Rows 1..5 Protest Boulevard Asphalt (5 lanes = 10 world units in Z)
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  for (let r = 1; r <= 5; r++) {
    const laneMesh = new THREE.Mesh(new THREE.BoxGeometry(stageWidth, 0.3, CELL), roadMat);
    laneMesh.position.set(0, -0.18, rowToZ(r));
    laneMesh.receiveShadow = true;
    group.add(laneMesh);
  }

  // White road border lines
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (const edgeZ of [rowToZ(1) + 0.96, rowToZ(5) - 0.96]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(stageWidth, 0.09), lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, -0.025, edgeZ);
    group.add(line);
  }

  // 3. Row 6 Median Safe Zone (Raised Curb)
  const medianMesh = new THREE.Mesh(new THREE.BoxGeometry(stageWidth, 0.42, CELL), plazaMat);
  medianMesh.position.set(0, -0.19, rowToZ(6));
  medianMesh.receiveShadow = true;
  group.add(medianMesh);

  // Decorative trees & cyber streetlamps outside playable +/-12 X bounds
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.8,
    roughness: 0.3,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.5,
  });

  for (const sideX of [-14.2, -17.5, 14.2, 17.5]) {
    const t1 = createTree(1.05);
    t1.position.set(sideX, 0, rowToZ(0));
    group.add(t1);

    const t2 = createTree(1.15);
    t2.position.set(sideX, 0, rowToZ(6));
    group.add(t2);

    // Modern cyber streetlamp on median
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8), poleMat);
    pole.position.set(sideX * 0.93, 1.4, rowToZ(6) - 0.6);
    pole.castShadow = true;
    group.add(pole);

    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.2), bulbMat);
    fixture.position.set(sideX * 0.93 + (sideX < 0 ? 0.25 : -0.25), 2.8, rowToZ(6) - 0.6);
    group.add(fixture);
  }

  // Playfield boundary neon curb markers so player clearly sees left/right bounds (-12..+12)
  const boundaryMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.4,
  });
  for (const bx of [-MAX_X - 1.05, MAX_X + 1.05]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 26.5), boundaryMat);
    rail.position.set(bx, 0.16, 0);
    group.add(rail);
  }

  // 4. Rows 7..11 Sparkling Eco-Lagoon / Kombucha Canal
  const canalBed = new THREE.Mesh(
    new THREE.BoxGeometry(stageWidth, 0.2, CELL * 5.1),
    new THREE.MeshStandardMaterial({ color: 0x083344, roughness: 0.9 })
  );
  canalBed.position.set(0, -0.68, rowToZ(9));
  group.add(canalBed);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x06b6d4,
    emissive: 0x083344,
    emissiveIntensity: 0.4,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.12,
    metalness: 0.22,
    transparent: true,
    opacity: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const waterSurface = new THREE.Mesh(new THREE.PlaneGeometry(stageWidth, CELL * 5.02), waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.set(0, -0.16, rowToZ(9));
  waterSurface.receiveShadow = true;
  group.add(waterSurface);

  // 5. Row 12 Supercharger Goal Plaza & 5 Goal Bays
  const northPlaza = new THREE.Mesh(new THREE.BoxGeometry(stageWidth, 0.45, 8.0), plazaMat);
  northPlaza.position.set(0, -0.22, rowToZ(12) - 2.8);
  northPlaza.receiveShadow = true;
  group.add(northPlaza);

  const bays: SuperchargerBay[] = [];
  const goalZ = rowToZ(12);

  // Build hedges/flower barriers on non-bay columns of Row 12, and Supercharger stalls on GOAL_COLS
  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.75,
    flatShading: true,
  });
  const flowerAccentColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xc084fc];

  for (let col = -HALF_COLS - 2; col <= HALF_COLS + 2; col++) {
    const x = col * CELL;
    if (GOAL_COLS.includes(col)) {
      const archGlowMat = new THREE.MeshStandardMaterial({
        color: 0xff2a44,
        emissive: 0xff1133,
        emissiveIntensity: 2.6,
        roughness: 0.2,
      });
      const padGlowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.5,
        roughness: 0.3,
      });

      // Glowing Cyber parking pad
      const padFrame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.05, 1.88), padGlowMat);
      padFrame.position.set(x, 0.01, goalZ);
      group.add(padFrame);

      const padInner = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.06, 1.68),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 })
      );
      padInner.position.set(x, 0.012, goalZ);
      padInner.receiveShadow = true;
      group.add(padInner);

      // Iconic Tesla Supercharger Pedestal behind the bay
      const charger = createSuperchargerPedestal(archGlowMat);
      charger.position.set(x, 0.01, goalZ - 1.18);
      group.add(charger);

      // Pre-built docked Cybertruck replica (shown when player parks in this bay!)
      const parked = createCybertruck(steelTextures, false);
      parked.root.position.set(x, 0.02, goalZ);
      // Parked nose-out (rotated 180 deg, backed into the Supercharger!)
      parked.root.rotation.y = Math.PI;
      parked.root.visible = false;
      group.add(parked.root);

      bays.push({
        col,
        x,
        z: goalZ,
        occupied: false,
        dockedTruck: parked.root,
        archGlowMat,
        padGlowMat,
      });
    } else {
      // Lush Hippie Flower Hedge Barrier between bays
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.05, 1.92), hedgeMat);
      hedge.position.set(x, 0.52, goalZ);
      hedge.castShadow = true;
      hedge.receiveShadow = true;
      group.add(hedge);

      // Colorful flower blossoms dotting the hedge
      for (let f = 0; f < 4; f++) {
        const blossom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.14),
          new THREE.MeshStandardMaterial({
            color: flowerAccentColors[(Math.abs(col) + f) % flowerAccentColors.length],
            emissive: flowerAccentColors[(Math.abs(col) + f) % flowerAccentColors.length],
            emissiveIntensity: 0.4,
          })
        );
        blossom.position.set(
          x + (f % 2 === 0 ? -0.45 : 0.45),
          1.06,
          goalZ + (f < 2 ? -0.35 : 0.35)
        );
        group.add(blossom);
      }
    }
  }

  // Giant glowing "SUPERCHARGER" cyber gantry sign behind the bays
  const gantryMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.75,
    roughness: 0.3,
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.32, 0.32), gantryMat);
  beam.position.set(0, 2.95, goalZ - 2.2);
  group.add(beam);

  for (const gx of [-9.8, 9.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.0, 0.32), gantryMat);
    pillar.position.set(gx, 1.5, goalZ - 2.2);
    group.add(pillar);
  }

  const neonStrip = new THREE.Mesh(
    new THREE.BoxGeometry(18.5, 0.09, 0.38),
    new THREE.MeshStandardMaterial({
      color: 0xff2a44,
      emissive: 0xff1133,
      emissiveIntensity: 3.0,
    })
  );
  neonStrip.position.set(0, 2.95, goalZ - 2.18);
  group.add(neonStrip);

  // Bonus 48V Megapack Energy Pickup (spawns periodically in empty bays!)
  const bonusMesh = new THREE.Group();
  const boltOcta = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 2.8,
      metalness: 0.6,
      roughness: 0.15,
    })
  );
  const boltHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.045, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00f5ff,
      emissiveIntensity: 2.4,
    })
  );
  bonusMesh.add(boltOcta);
  bonusMesh.add(boltHalo);
  bonusMesh.visible = false;
  group.add(bonusMesh);

  const stage: WorldStage = {
    group,
    bays,
    bonusMesh,
    bonusBayIndex: -1,
    setBayOccupied(index: number, occupied: boolean) {
      const bay = bays[index];
      if (!bay) return;
      bay.occupied = occupied;
      bay.dockedTruck.visible = occupied;
      if (occupied) {
        // Turn Supercharger glow vibrant emerald green when charging!
        bay.archGlowMat.color.setHex(0x4ade80);
        bay.archGlowMat.emissive.setHex(0x22c55e);
        bay.archGlowMat.emissiveIntensity = 3.2;
        bay.padGlowMat.color.setHex(0x4ade80);
        bay.padGlowMat.emissive.setHex(0x22c55e);
      } else {
        bay.archGlowMat.color.setHex(0xff2a44);
        bay.archGlowMat.emissive.setHex(0xff1133);
        bay.archGlowMat.emissiveIntensity = 2.6;
        bay.padGlowMat.color.setHex(0x38bdf8);
        bay.padGlowMat.emissive.setHex(0x0ea5e9);
      }
    },
    resetBays() {
      for (let i = 0; i < bays.length; i++) {
        stage.setBayOccupied(i, false);
      }
    },
    update(time: number, dt: number) {
      // Scroll canal water ripples
      waterNormal.offset.x = (waterNormal.offset.x + dt * 0.16) % 1;
      waterNormal.offset.y = Math.sin(time * 0.7) * 0.08;

      // Pulse unoccupied Supercharger pads & spin bonus 48V pickup
      const pulse = 1.2 + Math.sin(time * 4.2) * 0.45;
      for (const bay of bays) {
        if (!bay.occupied) {
          bay.padGlowMat.emissiveIntensity = pulse;
        }
      }

      if (bonusMesh.visible) {
        bonusMesh.rotation.y += dt * 2.8;
        boltHalo.rotation.x = time * 3.2;
        bonusMesh.position.y = 0.65 + Math.sin(time * 5.0) * 0.14;
      }
    },
  };

  return stage;
}
