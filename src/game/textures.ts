import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeNormalMapFromHeight(
  size: number,
  heightFn: (x: number, y: number) => number,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.DataTexture {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = heightFn(x, y);
    }
  }

  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const yPrev = (y - 1 + size) % size;
    const yNext = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xPrev = (x - 1 + size) % size;
      const xNext = (x + 1) % size;
      const dx = (heights[y * size + xNext] - heights[y * size + xPrev]) * strength;
      const dy = (heights[yNext * size + x] - heights[yPrev * size + x]) * strength;
      const invLen = 1 / Math.hypot(-dx, -dy, 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTexturePack {
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.DataTexture;
  sidewalk: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  sandNormal: THREE.DataTexture;
  waterNormal: THREE.DataTexture;
  grass: THREE.CanvasTexture;
  buildingArtDeco: THREE.CanvasTexture;
  buildingTower: THREE.CanvasTexture;
  buildingEmissive: THREE.CanvasTexture;
  rampStripes: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lightGlow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  // 1. Realistic Asphalt with aggregate grain & subtle tire wear tracks
  const [asphaltC, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#262a33';
  aCtx.fillRect(0, 0, 512, 512);
  // Subtle wheel track darkening
  const trackGrad = aCtx.createLinearGradient(0, 0, 512, 0);
  trackGrad.addColorStop(0, 'rgba(15, 18, 24, 0.25)');
  trackGrad.addColorStop(0.28, 'rgba(10, 12, 16, 0.08)');
  trackGrad.addColorStop(0.5, 'rgba(30, 35, 44, 0.14)');
  trackGrad.addColorStop(0.72, 'rgba(10, 12, 16, 0.08)');
  trackGrad.addColorStop(1, 'rgba(15, 18, 24, 0.25)');
  aCtx.fillStyle = trackGrad;
  aCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 28);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  const asphalt = finalizeColorTexture(asphaltC, maxAnisotropy, 12, 12);

  const asphaltNormal = makeNormalMapFromHeight(
    128,
    (x, y) => Math.sin(x * 1.9 + y * 0.7) * 0.4 + Math.cos(x * 0.8 - y * 2.1) * 0.4,
    0.85,
    24,
    24,
    maxAnisotropy,
  );

  // 2. Palm-lined terrazzo / concrete sidewalk tiles
  const [sideC, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#cdbfa9';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = 'rgba(72, 60, 48, 0.32)';
  sCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    sCtx.beginPath();
    sCtx.moveTo(i, 0);
    sCtx.lineTo(i, 256);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, i);
    sCtx.lineTo(256, i);
    sCtx.stroke();
  }
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    sCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(60,50,40,0.09)';
    sCtx.fillRect(x, y, 2, 2);
  }
  const sidewalk = finalizeColorTexture(sideC, maxAnisotropy, 32, 32);

  // 3. Vice Beach golden sand with wind ripples & normal map
  const [sandC, sandCtx] = makeCanvas(512, 512);
  sandCtx.fillStyle = '#e7cfa0';
  sandCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 8) {
    sandCtx.fillStyle = y % 16 === 0 ? 'rgba(205, 172, 118, 0.36)' : 'rgba(250, 236, 198, 0.28)';
    sandCtx.fillRect(0, y, 512, 4);
  }
  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    sandCtx.fillStyle = Math.random() > 0.5 ? 'rgba(180,145,95,0.22)' : 'rgba(255,248,225,0.25)';
    sandCtx.fillRect(x, y, 2, 2);
  }
  const sand = finalizeColorTexture(sandC, maxAnisotropy, 20, 24);

  const sandNormal = makeNormalMapFromHeight(
    128,
    (x, y) => Math.sin((y / 128) * Math.PI * 12 + Math.sin((x / 128) * Math.PI * 4) * 1.4),
    1.1,
    20,
    24,
    maxAnisotropy,
  );

  // 3b. Seamless ocean micro-ripple normal map for sunlit water reflections
  const waterNormal = makeNormalMapFromHeight(
    256,
    (x, y) => {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      return (
        Math.sin(u * 4 + Math.cos(v * 3)) * 0.5 +
        Math.cos(v * 6 - Math.sin(u * 5)) * 0.35 +
        Math.sin((u + v) * 9) * 0.2
      );
    },
    1.35,
    46,
    46,
    maxAnisotropy,
  );

  // 4. Coastal parkland & wetlands grass
  const [grassC, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#3d6b47';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    gCtx.fillStyle = Math.random() > 0.5 ? '#4c8057' : '#2f5739';
    gCtx.fillRect(x, y, 3, 3);
  }
  const grass = finalizeColorTexture(grassC, maxAnisotropy, 24, 24);

  // 5. Art Deco Hotel facade (stucco + framed window bays + depth shading)
  const [decoC, dCtx] = makeCanvas(512, 512);
  dCtx.fillStyle = '#f2eae1';
  dCtx.fillRect(0, 0, 512, 512);
  dCtx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 0; y < 512; y += 64) {
    dCtx.fillRect(0, y, 512, 4);
  }
  const cols = 6;
  const rows = 8;
  const padX = 16;
  const padY = 12;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;
      dCtx.fillStyle = '#334155';
      dCtx.fillRect(wx, wy, ww, wh);
      const wg = dCtx.createLinearGradient(wx, wy, wx, wy + wh);
      wg.addColorStop(0, '#475569');
      wg.addColorStop(0.5, '#1e293b');
      wg.addColorStop(1, '#0f172a');
      dCtx.fillStyle = wg;
      dCtx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
      dCtx.fillStyle = 'rgba(253, 224, 175, 0.28)';
      dCtx.fillRect(wx + 5, wy + 5, (ww - 10) * 0.65, wh - 10);
    }
  }
  const buildingArtDeco = finalizeColorTexture(decoC, maxAnisotropy, 1, 1);

  // 6. Modern Downtown Glass Tower facade
  const [towerC, tCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#1b2738';
  tCtx.fillRect(0, 0, 512, 512);
  const tCols = 8;
  const tRows = 12;
  const tCellW = 512 / tCols;
  const tCellH = 512 / tRows;
  for (let r = 0; r < tRows; r++) {
    for (let c = 0; c < tCols; c++) {
      const lit = (r * 13 + c * 7) % 5 === 0 || (r + c) % 4 === 0;
      const g = tCtx.createLinearGradient(0, r * tCellH, 0, (r + 1) * tCellH);
      g.addColorStop(0, lit ? '#7ec4e6' : '#354f6b');
      g.addColorStop(1, lit ? '#3d7999' : '#1b2b3d');
      tCtx.fillStyle = g;
      tCtx.fillRect(c * tCellW + 5, r * tCellH + 4, tCellW - 10, tCellH - 8);
      tCtx.fillStyle = 'rgba(255, 220, 185, 0.18)';
      tCtx.fillRect(c * tCellW + 6, r * tCellH + 5, tCellW - 12, (tCellH - 10) * 0.42);
    }
  }
  tCtx.fillStyle = '#0f172a';
  for (let r = 0; r <= tRows; r++) {
    tCtx.fillRect(0, r * tCellH - 2, 512, 4);
  }
  const buildingTower = finalizeColorTexture(towerC, maxAnisotropy, 1, 2);

  // 7. Emissive night-window map
  const [emC, eCtx] = makeCanvas(512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < tRows; r++) {
    for (let c = 0; c < tCols; c++) {
      const hash = (r * 31 + c * 17) % 11;
      if (hash < 4) {
        eCtx.fillStyle = hash === 0 ? '#ffd79a' : hash === 1 ? '#8be9fd' : '#ff9ecd';
        eCtx.fillRect(c * tCellW + 7, r * tCellH + 6, tCellW - 14, tCellH - 12);
      }
    }
  }
  const buildingEmissive = finalizeColorTexture(emC, maxAnisotropy, 1, 2);

  // 8. Stunt Ramp caution stripe texture
  const [rampC, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#eab308';
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#18181b';
  for (let i = -256; i < 512; i += 48) {
    rCtx.beginPath();
    rCtx.moveTo(i, 0);
    rCtx.lineTo(i + 24, 0);
    rCtx.lineTo(i - 104, 256);
    rCtx.lineTo(i - 128, 256);
    rCtx.closePath();
    rCtx.fill();
  }
  rCtx.fillStyle = 'rgba(24, 24, 27, 0.85)';
  rCtx.fillRect(24, 0, 208, 256);
  rCtx.fillStyle = '#f59e0b';
  for (let y = 32; y < 240; y += 64) {
    rCtx.beginPath();
    rCtx.moveTo(128, y);
    rCtx.lineTo(188, y + 36);
    rCtx.lineTo(166, y + 36);
    rCtx.lineTo(128, y + 14);
    rCtx.lineTo(90, y + 36);
    rCtx.lineTo(68, y + 36);
    rCtx.closePath();
    rCtx.fill();
  }
  const rampStripes = finalizeColorTexture(rampC, maxAnisotropy, 1, 1);

  // 9. Soft radial contact shadow sprite
  const [shadC, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 10. Warm radial streetlamp ground glow pool
  const [glowC, glCtx] = makeCanvas(128, 128);
  const glowGrad = glCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  glowGrad.addColorStop(0, 'rgba(255, 228, 158, 0.92)');
  glowGrad.addColorStop(0.42, 'rgba(251, 191, 36, 0.42)');
  glowGrad.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
  glCtx.fillStyle = glowGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const lightGlow = new THREE.CanvasTexture(glowC);
  lightGlow.colorSpace = THREE.SRGBColorSpace;
  lightGlow.needsUpdate = true;

  return {
    asphalt,
    asphaltNormal,
    sidewalk,
    sand,
    sandNormal,
    waterNormal,
    grass,
    buildingArtDeco,
    buildingTower,
    buildingEmissive,
    rampStripes,
    contactShadow,
    lightGlow,
    dispose: () => {
      asphalt.dispose();
      asphaltNormal.dispose();
      sidewalk.dispose();
      sand.dispose();
      sandNormal.dispose();
      waterNormal.dispose();
      grass.dispose();
      buildingArtDeco.dispose();
      buildingTower.dispose();
      buildingEmissive.dispose();
      rampStripes.dispose();
      contactShadow.dispose();
      lightGlow.dispose();
    },
  };
}
