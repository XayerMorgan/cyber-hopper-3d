import * as THREE from 'three';

export interface SteelTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Sky dome with rich sunset-to-cyber-twilight gradient for dramatic steel reflections
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const ctx = skyCanvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0a1328');
  grad.addColorStop(0.32, '#1b3564');
  grad.addColorStop(0.48, '#5882b8');
  grad.addColorStop(0.53, '#ff9a5a');
  grad.addColorStop(0.56, '#ffd29d');
  grad.addColorStop(0.60, '#2a2e39');
  grad.addColorStop(1.0, '#111318');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyGeo = new THREE.SphereGeometry(60, 32, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Studio softbox & neon accent strips so faceted steel edges pop
  const stripGeo = new THREE.PlaneGeometry(36, 4);
  const whiteStrip = new THREE.Mesh(
    stripGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  whiteStrip.position.set(0, 32, -10);
  whiteStrip.rotation.x = Math.PI / 2;
  envScene.add(whiteStrip);

  const cyanStrip = new THREE.Mesh(
    stripGeo,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  cyanStrip.position.set(-28, 16, 12);
  cyanStrip.lookAt(0, 0, 0);
  envScene.add(cyanStrip);

  const warmStrip = new THREE.Mesh(
    stripGeo,
    new THREE.MeshBasicMaterial({ color: 0xfb923c, side: THREE.DoubleSide })
  );
  warmStrip.position.set(28, 14, -14);
  warmStrip.lookAt(0, 0, 0);
  envScene.add(warmStrip);

  const envRT = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  skyTex.dispose();
  stripGeo.dispose();

  return envRT.texture;
}

export function createBrushedSteelTextures(maxAnisotropy = 8): SteelTextures {
  const w = 512;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  aCtx.fillStyle = '#cfd6de';
  aCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#424242';
  rCtx.fillRect(0, 0, w, h);

  // Fine directional stainless brush streaks
  for (let i = 0; i < 3600; i++) {
    const y = Math.random() * h;
    const x = Math.random() * w;
    const len = 30 + Math.random() * 140;
    const bright = 185 + Math.floor(Math.random() * 55);
    aCtx.strokeStyle = `rgba(${bright}, ${bright + 4}, ${bright + 10}, 0.18)`;
    aCtx.lineWidth = 0.6 + Math.random() * 1.1;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y + (Math.random() - 0.5) * 0.8);
    aCtx.stroke();

    const rVal = 45 + Math.floor(Math.random() * 65);
    rCtx.strokeStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.24)`;
    rCtx.lineWidth = 0.8 + Math.random() * 1.4;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + len, y);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(roughCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap };
}

export function createRoadTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1f232b';
  ctx.fillRect(0, 0, w, h);

  // Asphalt mineral speckle
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 22 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear bands
  const wear = ctx.createLinearGradient(0, 0, 0, h);
  wear.addColorStop(0.0, 'rgba(255,255,255,0.03)');
  wear.addColorStop(0.28, 'rgba(0,0,0,0.18)');
  wear.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  wear.addColorStop(0.72, 'rgba(0,0,0,0.18)');
  wear.addColorStop(1.0, 'rgba(255,255,255,0.03)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, w, h);

  // Dashed yellow lane divider along top edge
  ctx.fillStyle = '#facc15';
  for (let x = 16; x < w; x += 96) {
    ctx.fillRect(x, 4, 52, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlazaTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2c333f';
  ctx.fillRect(0, 0, w, h);

  // Modern architectural concrete pavers
  const tile = 64;
  for (let y = 0; y < h; y += tile) {
    const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
    for (let x = -tile; x < w + tile; x += tile) {
      const shade = 44 + ((x * 7 + y * 13) & 15);
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`;
      ctx.fillRect(x + offset + 2, y + 2, tile - 4, tile - 4);
    }
  }

  // Subtle cyan tech accent strip on curb
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, w, 6);
  ctx.fillRect(0, h - 6, w, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTieDyeTexture(variant = 0): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palettes = [
    ['#ff3b9a', '#ffbe0b', '#00f5d4', '#8338ec', '#3a86ff'],
    ['#fb5607', '#ff006e', '#ffbe0b', '#06d6a0', '#118ab2'],
    ['#7209b7', '#f72585', '#4cc9f0', '#b5e48c', '#ffd166'],
  ];
  const cols = palettes[variant % palettes.length];

  const cx = size / 2;
  const cy = size / 2;
  const img = ctx.createImageData(size, size);
  const parsed = cols.map((hex) => {
    const c = new THREE.Color(hex);
    return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
  });

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy) / (size * 0.5);
      const angle = Math.atan2(dy, dx);
      const swirl =
        (angle / (Math.PI * 2) + r * 2.2 + Math.sin(r * 14 + angle * 3) * 0.08 + 4) % 1;
      const fIdx = swirl * parsed.length;
      const i0 = Math.floor(fIdx) % parsed.length;
      const i1 = (i0 + 1) % parsed.length;
      const t = fIdx - Math.floor(fIdx);
      const p = (y * size + x) * 4;
      img.data[p] = parsed[i0][0] * (1 - t) + parsed[i1][0] * t;
      img.data[p + 1] = parsed[i0][1] * (1 - t) + parsed[i1][1] * t;
      img.data[p + 2] = parsed[i0][2] * (1 - t) + parsed[i1][2] * t;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SLOGANS: Array<{ top: string; bottom: string; bg: string; fg: string }> = [
  { top: 'NO SHARP', bottom: 'EDGES! ☮', bg: '#fef3c7', fg: '#be123c' },
  { top: 'OAT MILK', bottom: '> 48 VOLTS', bg: '#ecfccb', fg: '#1d4ed8' },
  { top: 'BAN', bottom: 'POLYGONS!', bg: '#fce7f3', fg: '#7e22ce' },
  { top: 'PEACE &', bottom: 'KOMBUCHA', bg: '#e0f2fe', fg: '#047857' },
  { top: 'FREE HUGS', bottom: 'NOT TRUCKS', bg: '#ffedd5', fg: '#9a3412' },
  { top: 'KALE', bottom: 'VIBES ONLY', bg: '#f3e8ff', fg: '#0f766e' },
];

const placardCache = new Map<number, THREE.CanvasTexture>();

export function getPlacardTexture(index: number): THREE.CanvasTexture {
  const key = index % SLOGANS.length;
  const cached = placardCache.get(key);
  if (cached) return cached;

  const item = SLOGANS[key];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Cardboard / painted wood sign background
  ctx.fillStyle = item.bg;
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = item.fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 172);

  ctx.fillStyle = item.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(item.top, 128, 68);
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(item.bottom, 128, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  placardCache.set(key, tex);
  return tex;
}

export function createWaterNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.4 +
        Math.sin(u * 5 - v * 3) * 0.3 +
        Math.cos(u * 8 + v * 6) * 0.15;
      const dy =
        Math.sin(v * 4 + u * 2) * 0.4 +
        Math.cos(v * 6 - u * 4) * 0.3 +
        Math.sin(v * 7 + u * 5) * 0.15;
      const p = (y * size + x) * 4;
      img.data[p] = Math.floor((dx * 0.5 + 0.5) * 255);
      img.data[p + 1] = Math.floor((dy * 0.5 + 0.5) * 255);
      img.data[p + 2] = 235;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 3);
  return tex;
}
