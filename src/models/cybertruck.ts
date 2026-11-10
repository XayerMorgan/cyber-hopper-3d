import * as THREE from 'three';
import { SteelTextures } from '../textures';

export interface CybertruckRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: THREE.Object3D[];
  wiperPivot: THREE.Group;
  frontLightBar: THREE.Mesh;
  rearLightBar: THREE.Mesh;
  headlight: THREE.SpotLight | null;
}

function pushQuad(
  positions: number[],
  uvs: number[],
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  d: [number, number, number]
): void {
  // Two triangles: (a, b, c) and (a, c, d) with outward counter-clockwise winding
  positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
}

function pushTri(
  positions: number[],
  uvs: number[],
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number]
): void {
  positions.push(...a, ...b, ...c);
  uvs.push(0, 0, 1, 0, 0.5, 1);
}

function buildExoskeletonGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];

  // Coordinates: Truck faces -Z. Length ~1.88 (-0.94 to +0.94), Width ~1.10
  // Key Z stations:
  // Nose center: z = -0.96, Nose corners: z = -0.89
  // Hood crease / base of windshield: z = -0.58
  // Roof apex: z = -0.08, y = 0.86
  // Cab rear / vault start: z = 0.20, y = 0.78
  // Tailgate top: z = 0.93, y = 0.57
  // Lower rocker: y = 0.21, Belt crease: y = 0.48

  const noseTipLow: [number, number, number] = [0, 0.24, -0.96];
  const noseTipBelt: [number, number, number] = [0, 0.47, -0.96];

  const fL_low: [number, number, number] = [-0.50, 0.23, -0.88];
  const fR_low: [number, number, number] = [0.50, 0.23, -0.88];
  const fL_belt: [number, number, number] = [-0.55, 0.47, -0.88];
  const fR_belt: [number, number, number] = [0.55, 0.47, -0.88];

  const cowlL: [number, number, number] = [-0.51, 0.57, -0.56];
  const cowlR: [number, number, number] = [0.51, 0.57, -0.56];

  const apexL: [number, number, number] = [-0.43, 0.86, -0.08];
  const apexR: [number, number, number] = [0.43, 0.86, -0.08];

  const rL_belt: [number, number, number] = [-0.54, 0.56, 0.93];
  const rR_belt: [number, number, number] = [0.54, 0.56, 0.93];
  const rL_low: [number, number, number] = [-0.50, 0.25, 0.92];
  const rR_low: [number, number, number] = [0.50, 0.25, 0.92];

  const tailTopL: [number, number, number] = [-0.45, 0.58, 0.93];
  const tailTopR: [number, number, number] = [0.45, 0.58, 0.93];

  // 1. Front angled V-fascia (Left & Right halves)
  pushQuad(positions, uvs, fL_low, noseTipLow, noseTipBelt, fL_belt);
  pushQuad(positions, uvs, noseTipLow, fR_low, fR_belt, noseTipBelt);

  // 2. Frunk planar hood (from front beltline up to cowl)
  pushQuad(positions, uvs, fL_belt, noseTipBelt, [0, 0.57, -0.58], cowlL);
  pushQuad(positions, uvs, noseTipBelt, fR_belt, cowlR, [0, 0.57, -0.58]);

  // 3. Windshield frame / roof plane (from cowl to apex)
  pushQuad(positions, uvs, cowlL, cowlR, apexR, apexL);

  // 4. Sloping rear fastback / sail panels (from apex to tailgate top)
  pushQuad(positions, uvs, apexL, apexR, tailTopR, tailTopL);

  // 5. Left flank — Upper tumblehome (above belt crease)
  // Triangle from fL_belt -> cowlL -> apexL -> tailTopL -> rL_belt
  pushTri(positions, uvs, fL_belt, cowlL, apexL);
  pushQuad(positions, uvs, fL_belt, apexL, tailTopL, rL_belt);

  // 6. Left flank — Lower door/body panel (below belt crease, inward cant)
  pushQuad(positions, uvs, fL_low, fL_belt, rL_belt, rL_low);

  // 7. Right flank — Upper tumblehome
  pushTri(positions, uvs, cowlR, fR_belt, apexR);
  pushQuad(positions, uvs, apexR, fR_belt, rR_belt, tailTopR);

  // 8. Right flank — Lower door/body panel
  pushQuad(positions, uvs, fR_belt, fR_low, rR_low, rR_belt);

  // 9. Flat vertical tailgate
  pushQuad(positions, uvs, rR_low, rL_low, rL_belt, rR_belt);
  pushQuad(positions, uvs, rL_belt, tailTopL, tailTopR, rR_belt);

  // 10. Underbody closure plate
  pushQuad(positions, uvs, fR_low, fL_low, rL_low, rR_low);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createCyberWheel(): THREE.Group {
  const wheel = new THREE.Group();

  // Chunky off-road tire cylinder
  const tireGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.19, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    roughness: 0.85,
    metalness: 0.1,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Angular octagonal Cyber aero cover (both sides so left/right wheels look sharp)
  const capGeo = new THREE.CylinderGeometry(0.155, 0.165, 0.205, 7);
  capGeo.rotateZ(Math.PI / 2);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x262a33,
    roughness: 0.42,
    metalness: 0.72,
    flatShading: true,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  wheel.add(cap);

  // Red cyber accent lug nut center
  const hubGeo = new THREE.BoxGeometry(0.215, 0.05, 0.05);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    metalness: 0.85,
    roughness: 0.3,
  });
  wheel.add(new THREE.Mesh(hubGeo, hubMat));

  return wheel;
}

export function createCybertruck(
  steelTextures: SteelTextures,
  withHeadlight = true
): CybertruckRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  // 30X Cold-Rolled Stainless Steel Material
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe8eef5,
    map: steelTextures.map,
    roughnessMap: steelTextures.roughnessMap,
    bumpMap: steelTextures.bumpMap,
    bumpScale: 0.008,
    metalness: 0.76,
    roughness: 0.25,
    envMapIntensity: 1.65,
    flatShading: true,
  });

  const exoMesh = new THREE.Mesh(buildExoskeletonGeometry(), steelMat);
  exoMesh.castShadow = true;
  exoMesh.receiveShadow = true;
  bodyTilt.add(exoMesh);

  // Matte black rugged lower bumper, side skirts & trapezoidal wheel arches
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.75,
    metalness: 0.25,
    flatShading: true,
  });

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.13, 0.22), trimMat);
  frontBumper.position.set(0, 0.19, -0.88);
  frontBumper.castShadow = true;
  bodyTilt.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 0.18), trimMat);
  rearBumper.position.set(0, 0.21, 0.89);
  rearBumper.castShadow = true;
  bodyTilt.add(rearBumper);

  const skirtGeo = new THREE.BoxGeometry(1.06, 0.09, 1.45);
  const skirt = new THREE.Mesh(skirtGeo, trimMat);
  skirt.position.set(0, 0.21, 0.02);
  bodyTilt.add(skirt);

  // Angular wheel fender flares
  const flarePositions: Array<[number, number]> = [
    [-0.51, -0.55],
    [0.51, -0.55],
    [-0.51, 0.56],
    [0.51, 0.56],
  ];
  for (const [fx, fz] of flarePositions) {
    const flare = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.54), trimMat);
    flare.position.set(fx, 0.30, fz);
    bodyTilt.add(flare);
  }

  // Armor Glass Windshield (sloped to match cowl -> apex plane)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.08,
    metalness: 0.25,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const wsGeo = new THREE.PlaneGeometry(0.84, 0.57);
  const windshield = new THREE.Mesh(wsGeo, glassMat);
  // Midpoint between cowl (z=-0.56, y=0.57) and apex (z=-0.08, y=0.86)
  windshield.position.set(0, 0.722, -0.325);
  // Slope angle: dy = 0.29, dz = 0.48 -> atan2(0.48, 0.29) from vertical
  windshield.rotation.x = -Math.atan2(0.48, 0.29);
  bodyTilt.add(windshield);

  // Iconic 4-Foot Giga-Wiper on driver side
  const wiperPivot = new THREE.Group();
  wiperPivot.position.set(-0.37, 0.59, -0.54);
  wiperPivot.rotation.x = -Math.atan2(0.48, 0.29);
  const wiperBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.50, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.4, metalness: 0.6 })
  );
  wiperBlade.position.set(0.03, 0.25, 0.015);
  wiperBlade.rotation.z = -0.11;
  wiperPivot.add(wiperBlade);
  bodyTilt.add(wiperPivot);

  // Tinted angular side cabin windows (left & right polygons)
  const sideWinPositionsL: number[] = [];
  const sideWinUVsL: number[] = [];
  pushTri(
    sideWinPositionsL,
    sideWinUVsL,
    [-0.532, 0.51, -0.52],
    [-0.442, 0.825, -0.08],
    [-0.495, 0.54, 0.34]
  );
  const sideWinGeoL = new THREE.BufferGeometry();
  sideWinGeoL.setAttribute('position', new THREE.Float32BufferAttribute(sideWinPositionsL, 3));
  sideWinGeoL.setAttribute('uv', new THREE.Float32BufferAttribute(sideWinUVsL, 2));
  sideWinGeoL.computeVertexNormals();
  const sideWinMat = new THREE.MeshPhysicalMaterial({
    color: 0x090e18,
    roughness: 0.1,
    metalness: 0.3,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });
  bodyTilt.add(new THREE.Mesh(sideWinGeoL, sideWinMat));

  const sideWinPositionsR: number[] = [];
  const sideWinUVsR: number[] = [];
  pushTri(
    sideWinPositionsR,
    sideWinUVsR,
    [0.442, 0.825, -0.08],
    [0.532, 0.51, -0.52],
    [0.495, 0.54, 0.34]
  );
  const sideWinGeoR = new THREE.BufferGeometry();
  sideWinGeoR.setAttribute('position', new THREE.Float32BufferAttribute(sideWinPositionsR, 3));
  sideWinGeoR.setAttribute('uv', new THREE.Float32BufferAttribute(sideWinUVsR, 2));
  sideWinGeoR.computeVertexNormals();
  bodyTilt.add(new THREE.Mesh(sideWinGeoR, sideWinMat));

  // Motorized Tonneau Cover slats on rear bed slope
  const vaultGroup = new THREE.Group();
  const vaultMat = new THREE.MeshStandardMaterial({
    color: 0x222730,
    roughness: 0.52,
    metalness: 0.45,
  });
  const vaultPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.88), vaultMat);
  // Midpoint from z=0.08 (y=0.81) to z=0.88 (y=0.59)
  vaultPanel.position.set(0, 0.708, 0.47);
  vaultPanel.rotation.x = -Math.PI / 2 + Math.atan2(0.28, 1.01);
  vaultGroup.add(vaultPanel);

  // Subtle horizontal slats on tonneau cover
  const slatMat = new THREE.MeshStandardMaterial({
    color: 0x11141a,
    roughness: 0.7,
  });
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    const z = 0.08 + t * 0.78;
    const y = 0.815 - t * 0.215;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.012, 0.02), slatMat);
    slat.position.set(0, y, z);
    vaultGroup.add(slat);
  }
  bodyTilt.add(vaultGroup);

  // Iconic Full-Width Front White/Cyan LED Lightbar (bloom-ready!)
  const frontLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xbaf2ff,
    emissiveIntensity: 1.7,
    roughness: 0.1,
  });
  const frontLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.042, 0.06), frontLightMat);
  frontLightBar.position.set(0, 0.472, -0.925);
  bodyTilt.add(frontLightBar);

  // Full-Width Rear Crimson LED Lightbar (bloom-ready!)
  const rearLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a44,
    emissive: 0xff1133,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  const rearLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.048, 0.05), rearLightMat);
  rearLightBar.position.set(0, 0.545, 0.935);
  bodyTilt.add(rearLightBar);

  // Real forward headlight beam for night/twilight reflections on asphalt & hippies
  let headlight: THREE.SpotLight | null = null;
  if (withHeadlight) {
    headlight = new THREE.SpotLight(0xdff8ff, 7.5, 11, Math.PI / 4.2, 0.55, 1.3);
    headlight.position.set(0, 0.52, -0.92);
    const target = new THREE.Object3D();
    target.position.set(0, 0.05, -5.8);
    bodyTilt.add(target);
    headlight.target = target;
    bodyTilt.add(headlight);
  }

  // 4 Rugged Cyber-Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelCoords: Array<[number, number, number]> = [
    [-0.50, 0.23, -0.55],
    [0.50, 0.23, -0.55],
    [-0.50, 0.23, 0.56],
    [0.50, 0.23, 0.56],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const w = createCyberWheel();
    w.position.set(wx, wy, wz);
    root.add(w);
    wheels.push(w);
  }

  return {
    root,
    bodyTilt,
    wheels,
    wiperPivot,
    frontLightBar,
    rearLightBar,
    headlight,
  };
}
