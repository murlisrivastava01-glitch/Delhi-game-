import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  redSandstone: THREE.CanvasTexture;
  buffSandstone: THREE.CanvasTexture;
  whiteColonnade: THREE.CanvasTexture;
  residentialFacade: THREE.CanvasTexture;
  bazaarFacade: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  marble: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  metroStripe: THREE.CanvasTexture;
  dispose: () => void;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function seededNoise(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Asphalt Road Texture (with crisp Indian lane lines & subtle wear)
  const [asphaltC, aCtx] = createCanvas(512, 512);
  aCtx.fillStyle = '#2d3035';
  aCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = seededNoise(i, 1) * 512;
    const y = seededNoise(i, 2) * 512;
    const v = 34 + Math.floor(seededNoise(i, 3) * 32);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tire track darkening
  aCtx.fillStyle = 'rgba(18, 20, 23, 0.28)';
  aCtx.fillRect(92, 0, 68, 512);
  aCtx.fillRect(352, 0, 68, 512);
  // Crisp yellow edge lines & dashed white center divider
  aCtx.fillStyle = '#d9a441';
  aCtx.fillRect(14, 0, 8, 512);
  aCtx.fillRect(490, 0, 8, 512);
  aCtx.fillStyle = '#e7e4dc';
  for (let y = 16; y < 512; y += 96) {
    aCtx.fillRect(251, y, 10, 52);
  }
  const asphalt = finalizeTexture(asphaltC, maxAnisotropy, true, 1, 1);

  // 2. Asphalt Roughness (linear data map)
  const [aRoughC, arCtx] = createCanvas(256, 256);
  arCtx.fillStyle = '#c8c8c8';
  arCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = seededNoise(i, 7) * 256;
    const y = seededNoise(i, 8) * 256;
    const g = 140 + Math.floor(seededNoise(i, 9) * 90);
    arCtx.fillStyle = `rgb(${g},${g},${g})`;
    arCtx.fillRect(x, y, 3, 3);
  }
  const asphaltRoughness = finalizeTexture(aRoughC, maxAnisotropy, false, 1, 1);

  // 3. Sidewalk paving tiles with Delhi yellow-black curb hint
  const [swC, swCtx] = createCanvas(256, 256);
  swCtx.fillStyle = '#a89f92';
  swCtx.fillRect(0, 0, 256, 256);
  swCtx.strokeStyle = '#7e766b';
  swCtx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    swCtx.beginPath();
    swCtx.moveTo(x, 0);
    swCtx.lineTo(x, 256);
    swCtx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    swCtx.beginPath();
    swCtx.moveTo(0, y);
    swCtx.lineTo(256, y);
    swCtx.stroke();
  }
  for (let i = 0; i < 64; i++) {
    const gx = (i % 8) * 32;
    const gy = Math.floor(i / 8) * 32;
    const shade = (seededNoise(i, 12) - 0.5) * 18;
    swCtx.fillStyle = shade > 0 ? `rgba(255,248,235,${shade / 255})` : `rgba(40,35,30,${-shade / 255})`;
    swCtx.fillRect(gx + 1, gy + 1, 30, 30);
  }
  const sidewalk = finalizeTexture(swC, maxAnisotropy, true, 1, 1);

  // 4. Red Sandstone (Red Fort, Qutub Minar)
  const [rsC, rsCtx] = createCanvas(512, 512);
  rsCtx.fillStyle = '#9c3b2e';
  rsCtx.fillRect(0, 0, 512, 512);
  const blockH = 32;
  const blockW = 64;
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * (blockW / 2);
    for (let col = -1; col <= 8; col++) {
      const bx = col * blockW + offset;
      const by = row * blockH;
      const tone = seededNoise(row * 17 + col, 21);
      const r = 138 + Math.floor(tone * 36);
      const g = 46 + Math.floor(tone * 22);
      const b = 36 + Math.floor(tone * 18);
      rsCtx.fillStyle = `rgb(${r},${g},${b})`;
      rsCtx.fillRect(bx + 1, by + 1, blockW - 2, blockH - 2);
      // Subtle stone grain
      rsCtx.fillStyle = 'rgba(255,210,180,0.06)';
      rsCtx.fillRect(bx + 2, by + 2, blockW - 4, 4);
    }
  }
  rsCtx.strokeStyle = 'rgba(65, 22, 16, 0.45)';
  rsCtx.lineWidth = 2;
  for (let y = 0; y <= 512; y += blockH) {
    rsCtx.beginPath();
    rsCtx.moveTo(0, y);
    rsCtx.lineTo(512, y);
    rsCtx.stroke();
  }
  const redSandstone = finalizeTexture(rsC, maxAnisotropy, true, 2, 2);

  // 5. Buff/Ochre Sandstone (India Gate & Lutyens Delhi)
  const [bsC, bsCtx] = createCanvas(512, 512);
  bsCtx.fillStyle = '#cfa36e';
  bsCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * 32;
    for (let col = -1; col <= 8; col++) {
      const bx = col * 64 + offset;
      const by = row * 32;
      const tone = seededNoise(row * 13 + col, 33);
      const r = 194 + Math.floor(tone * 28);
      const g = 148 + Math.floor(tone * 26);
      const b = 96 + Math.floor(tone * 22);
      bsCtx.fillStyle = `rgb(${r},${g},${b})`;
      bsCtx.fillRect(bx + 1, by + 1, 62, 30);
    }
  }
  bsCtx.strokeStyle = 'rgba(110, 78, 46, 0.35)';
  bsCtx.lineWidth = 2;
  for (let y = 0; y <= 512; y += 32) {
    bsCtx.beginPath();
    bsCtx.moveTo(0, y);
    bsCtx.lineTo(512, y);
    bsCtx.stroke();
  }
  const buffSandstone = finalizeTexture(bsC, maxAnisotropy, true, 2, 2);

  // 6. Connaught Place White Georgian Colonnade Facade
  const [cpC, cpCtx] = createCanvas(512, 512);
  cpCtx.fillStyle = '#efe9de';
  cpCtx.fillRect(0, 0, 512, 512);
  // Cornice bands
  cpCtx.fillStyle = '#dfd7c8';
  cpCtx.fillRect(0, 0, 512, 36);
  cpCtx.fillRect(0, 236, 512, 24);
  // Arched Georgian windows upper floor
  for (let i = 0; i < 4; i++) {
    const wx = 26 + i * 124;
    cpCtx.fillStyle = '#2d3b46';
    cpCtx.fillRect(wx, 68, 76, 134);
    cpCtx.beginPath();
    cpCtx.arc(wx + 38, 68, 38, Math.PI, 0);
    cpCtx.fill();
    // Window muntins
    cpCtx.strokeStyle = '#ece6db';
    cpCtx.lineWidth = 4;
    cpCtx.strokeRect(wx, 68, 76, 134);
    cpCtx.beginPath();
    cpCtx.moveTo(wx + 38, 30);
    cpCtx.lineTo(wx + 38, 202);
    cpCtx.moveTo(wx, 128);
    cpCtx.lineTo(wx + 76, 128);
    cpCtx.stroke();
  }
  // Lower showroom glass + classic black/gold CP signboard band
  cpCtx.fillStyle = '#18181b';
  cpCtx.fillRect(0, 260, 512, 42);
  cpCtx.fillStyle = '#e5c068';
  cpCtx.font = 'bold 20px sans-serif';
  cpCtx.textAlign = 'center';
  cpCtx.fillText('CONNAUGHT PLACE  ·  BLOCK B  ·  NEW DELHI', 256, 288);
  for (let i = 0; i < 4; i++) {
    const sx = 20 + i * 124;
    cpCtx.fillStyle = '#263440';
    cpCtx.fillRect(sx, 314, 88, 176);
    cpCtx.fillStyle = 'rgba(248, 214, 146, 0.24)';
    cpCtx.fillRect(sx + 8, 326, 72, 110);
  }
  const whiteColonnade = finalizeTexture(cpC, maxAnisotropy, true, 1, 1);

  // 7. Indian Residential Building Facade (Balconies, grilled windows, plaster)
  const [resC, resCtx] = createCanvas(512, 512);
  resCtx.fillStyle = '#e6d6be';
  resCtx.fillRect(0, 0, 512, 512);
  for (let floor = 0; floor < 4; floor++) {
    const fy = floor * 128;
    // Floor slab ledge
    resCtx.fillStyle = '#c5b299';
    resCtx.fillRect(0, fy + 114, 512, 14);
    for (let col = 0; col < 3; col++) {
      const bx = 22 + col * 164;
      // Window recess
      resCtx.fillStyle = '#2c3642';
      resCtx.fillRect(bx, fy + 22, 120, 76);
      // Warm interior glow hint on some windows
      if ((floor + col) % 2 === 0) {
        resCtx.fillStyle = 'rgba(255, 206, 120, 0.32)';
        resCtx.fillRect(bx + 8, fy + 28, 104, 62);
      }
      // Balcony railing
      resCtx.fillStyle = '#3b332d';
      resCtx.fillRect(bx - 6, fy + 76, 132, 5);
      for (let r = bx; r <= bx + 120; r += 12) {
        resCtx.fillRect(r, fy + 76, 3, 38);
      }
    }
  }
  const residentialFacade = finalizeTexture(resC, maxAnisotropy, true, 1, 1);

  // 8. Bazaar / Karol Bagh / Chandni Chowk Shopfront Facade
  const [bazC, bazCtx] = createCanvas(512, 512);
  bazCtx.fillStyle = '#dfd0b8';
  bazCtx.fillRect(0, 0, 512, 512);
  // Upper old-Delhi jharokha arched windows
  for (let i = 0; i < 4; i++) {
    const x = 22 + i * 122;
    bazCtx.fillStyle = '#7c2d12';
    bazCtx.fillRect(x - 6, 40, 88, 152);
    bazCtx.fillStyle = '#27313d';
    bazCtx.fillRect(x + 4, 56, 68, 124);
    bazCtx.fillStyle = '#f5c76b';
    bazCtx.fillRect(x - 8, 32, 92, 10);
  }
  // Vibrant Indian commercial signboards
  const shops = [
    { bg: '#b91c1c', fg: '#fde68a', title: 'CHANDNI SWEETS' },
    { bg: '#1d4ed8', fg: '#ffffff', title: 'DELHI SILKS' },
    { bg: '#047857', fg: '#fef08a', title: 'ROYAL SPICES' },
  ];
  shops.forEach((s, idx) => {
    const sx = idx * 171;
    bazCtx.fillStyle = s.bg;
    bazCtx.fillRect(sx + 4, 240, 162, 62);
    bazCtx.strokeStyle = '#facc15';
    bazCtx.lineWidth = 3;
    bazCtx.strokeRect(sx + 6, 242, 158, 58);
    bazCtx.fillStyle = s.fg;
    bazCtx.font = 'bold 17px sans-serif';
    bazCtx.textAlign = 'center';
    bazCtx.fillText(s.title, sx + 85, 277);
    // Open shop shutter / warm lit interior
    bazCtx.fillStyle = '#291f1a';
    bazCtx.fillRect(sx + 10, 310, 150, 192);
    bazCtx.fillStyle = 'rgba(255, 190, 92, 0.35)';
    bazCtx.fillRect(sx + 20, 324, 130, 146);
  });
  const bazaarFacade = finalizeTexture(bazC, maxAnisotropy, true, 1, 1);

  // 9. Grass / Park Lawn (India Gate lawns & Central Park)
  const [grC, grCtx] = createCanvas(256, 256);
  grCtx.fillStyle = '#3f6a34';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = seededNoise(i, 41) * 256;
    const y = seededNoise(i, 42) * 256;
    const v = seededNoise(i, 43);
    grCtx.fillStyle = v > 0.5 ? 'rgba(96, 142, 62, 0.35)' : 'rgba(38, 72, 30, 0.35)';
    grCtx.fillRect(x, y, 2, 4);
  }
  const grass = finalizeTexture(grC, maxAnisotropy, true, 12, 12);

  // 10. Polished Sandstone / Marble Plaza
  const [mbC, mbCtx] = createCanvas(256, 256);
  mbCtx.fillStyle = '#ddd2be';
  mbCtx.fillRect(0, 0, 256, 256);
  mbCtx.strokeStyle = 'rgba(150, 132, 108, 0.32)';
  mbCtx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    mbCtx.beginPath();
    mbCtx.moveTo(i, 0);
    mbCtx.lineTo(i, 256);
    mbCtx.moveTo(0, i);
    mbCtx.lineTo(256, i);
    mbCtx.stroke();
  }
  const marble = finalizeTexture(mbC, maxAnisotropy, true, 4, 4);

  // 11. Contact Shadow Radial Texture
  const [shC, shCtx] = createCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shC, 1, true, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Delhi Metro Coach Side Texture
  const [mtC, mtCtx] = createCanvas(512, 128);
  mtCtx.fillStyle = '#d4dae2';
  mtCtx.fillRect(0, 0, 512, 128);
  // Iconic blue & yellow Delhi Metro stripe
  mtCtx.fillStyle = '#1d4ed8';
  mtCtx.fillRect(0, 74, 512, 14);
  mtCtx.fillStyle = '#eab308';
  mtCtx.fillRect(0, 88, 512, 8);
  // Tinted coach windows & doors
  for (let i = 0; i < 6; i++) {
    mtCtx.fillStyle = '#1e293b';
    mtCtx.fillRect(20 + i * 80, 22, 62, 44);
  }
  const metroStripe = finalizeTexture(mtC, maxAnisotropy, true, 1, 1);

  return {
    asphalt,
    asphaltRoughness,
    sidewalk,
    redSandstone,
    buffSandstone,
    whiteColonnade,
    residentialFacade,
    bazaarFacade,
    grass,
    marble,
    contactShadow,
    metroStripe,
    dispose() {
      asphalt.dispose();
      asphaltRoughness.dispose();
      sidewalk.dispose();
      redSandstone.dispose();
      buffSandstone.dispose();
      whiteColonnade.dispose();
      residentialFacade.dispose();
      bazaarFacade.dispose();
      grass.dispose();
      marble.dispose();
      contactShadow.dispose();
      metroStripe.dispose();
    },
  };
}
