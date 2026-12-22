import * as THREE from 'three';

function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return tex;
}

export function createAsphaltTexture(repeatX = 1, repeatY = 8): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 512);
  ctx.fillStyle = '#2b2f36';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = 30 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }
  // Subtle rubber tire tracks
  ctx.fillStyle = 'rgba(15,17,22,0.32)';
  ctx.fillRect(92, 0, 62, 512);
  ctx.fillRect(358, 0, 62, 512);
  // Crisp white edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(14, 0, 12, 512);
  ctx.fillRect(486, 0, 12, 512);
  // Dashed centerline
  ctx.fillStyle = '#f8fafc';
  for (let y = 0; y < 512; y += 96) {
    ctx.fillRect(250, y + 12, 12, 52);
  }
  return finalizeTex(c, repeatX, repeatY);
}

export function createGrassTexture(repeatX = 4, repeatY = 6, colorA = '#2f7f3f', colorB = '#388e47'): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 512);
  const stripes = 8;
  const h = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * h, 512, h);
  }
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 6);
  }
  return finalizeTex(c, repeatX, repeatY);
}

export function createWoodTexture(baseHex = '#8d5524', grainHex = '#623716', planks = 6, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  const pw = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (Math.random() - 0.5) * 18;
    ctx.fillStyle = shade > 0 ? 'rgba(255,235,205,0.08)' : 'rgba(25,10,0,0.08)';
    ctx.fillRect(p * pw, 0, pw, 512);
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.28;
    for (let g = 0; g < 18; g++) {
      ctx.beginPath();
      const x = p * pw + Math.random() * pw;
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (Math.random() - 0.5) * 14, 170, x + (Math.random() - 0.5) * 14, 340, x, 512);
      ctx.lineWidth = 1 + Math.random() * 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(20,10,0,0.35)';
    ctx.fillRect(p * pw, 0, 2, 512);
  }
  return finalizeTex(c, repeatX, repeatY);
}

export function createFeltTexture(color = '#0f6a47'): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(256, 256);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }
  return finalizeTex(c, 2, 2);
}

export function createTennisCourtTexture(surface: 'clay' | 'hard' | 'grass' = 'hard'): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 1024);
  const bg = surface === 'clay' ? '#c25b37' : surface === 'grass' ? '#2e7d3c' : '#1d5b96';
  const outer = surface === 'clay' ? '#a54a2b' : surface === 'grass' ? '#266832' : '#19715b';
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, 512, 1024);
  ctx.fillStyle = bg;
  ctx.fillRect(58, 96, 396, 832);
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 2, 2);
  }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(62, 100, 388, 824);
  // Singles sidelines
  ctx.beginPath();
  ctx.moveTo(116, 100);
  ctx.lineTo(116, 924);
  ctx.moveTo(396, 100);
  ctx.lineTo(396, 924);
  // Service lines
  ctx.moveTo(116, 286);
  ctx.lineTo(396, 286);
  ctx.moveTo(116, 738);
  ctx.lineTo(396, 738);
  // Center service line
  ctx.moveTo(256, 286);
  ctx.lineTo(256, 738);
  // Net line
  ctx.moveTo(62, 512);
  ctx.lineTo(450, 512);
  ctx.stroke();
  return finalizeTex(c, 1, 1);
}

export function createBasketballTexture(): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 256);
  ctx.fillStyle = '#d86119';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,180,100,0.12)';
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 256, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#181414';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(512, 128);
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(384, 0);
  ctx.lineTo(384, 256);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(256, 128, 96, 118, 0, 0, Math.PI * 2);
  ctx.stroke();
  return finalizeTex(c, 1, 1);
}

export function createSoccerBallTexture(): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 256);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#151c26';
  const drawPent = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  for (let x = 42; x < 512; x += 108) {
    drawPent(x, 66, 26);
    drawPent((x + 54) % 512, 190, 26);
  }
  ctx.strokeStyle = 'rgba(20,30,45,0.28)';
  ctx.lineWidth = 3;
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 128);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  return finalizeTex(c, 1, 1);
}

export function createCheckerTexture(darkHex = '#3e2314', lightHex = '#e6cfb3', size = 8): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 512);
  const cell = 512 / size;
  for (let r = 0; r < size; r++) {
    for (let col = 0; col < size; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? lightHex : darkHex;
      ctx.fillRect(col * cell, r * cell, cell, cell);
      // Subtle grain
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(col * cell, r * cell + Math.random() * cell, cell, 1.5);
      }
    }
  }
  return finalizeTex(c, 1, 1);
}

export function createNumberTileTexture(
  label: string,
  bgHex: string,
  fgHex = '#ffffff',
  borderHex?: string,
  size = 256,
): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(size, size);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, size, size);
  if (borderHex) {
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = size * 0.06;
    ctx.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, size, size * 0.36);
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = label.length >= 4 ? size * 0.28 : label.length === 3 ? size * 0.36 : size * 0.48;
  ctx.font = `700 ${fontSize}px "Bricolage Grotesque", sans-serif`;
  ctx.fillText(label, size / 2, size / 2 + size * 0.02);
  return finalizeTex(c, 1, 1);
}

export function createPoolBallTexture(num: number, colorHex: string, striped = false): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(256, 128);
  if (striped) {
    ctx.fillStyle = '#f8f5ec';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 28, 256, 72);
  } else {
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, 256, 128);
  }
  if (num > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(128, 64, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 128, 65);
  }
  return finalizeTex(c, 1, 1);
}

export function createTargetTexture(): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(256, 256);
  const rings = [
    { r: 124, color: '#0f172a' },
    { r: 106, color: '#0077ff' },
    { r: 80, color: '#f8fafc' },
    { r: 54, color: '#00b4ff' },
    { r: 28, color: '#ffffff' },
  ];
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);
  for (const ring of rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.arc(128, 128, ring.r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTex(c, 1, 1);
}

export function createCardBackTexture(accent = '#0077ff'): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(256, 356);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 356);
  ctx.fillStyle = accent;
  ctx.fillRect(14, 14, 228, 328);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 208, 308);
  // Geometric diamond pattern
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  for (let y = 36; y < 320; y += 28) {
    for (let x = 36; x < 220; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + 10, y);
      ctx.lineTo(x, y + 10);
      ctx.lineTo(x - 10, y);
      ctx.closePath();
      ctx.stroke();
    }
  }
  // Central electric bolt emblem
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(140, 122);
  ctx.lineTo(106, 184);
  ctx.lineTo(132, 184);
  ctx.lineTo(116, 234);
  ctx.lineTo(156, 168);
  ctx.lineTo(130, 168);
  ctx.closePath();
  ctx.fill();
  return finalizeTex(c, 1, 1);
}

export function createCardFaceTexture(rank: string, suit: string, isRed: boolean): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(256, 356);
  ctx.fillStyle = '#fdfdf9';
  ctx.fillRect(0, 0, 256, 356);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 350);
  const color = isRed ? '#dc2626' : '#111827';
  ctx.fillStyle = color;
  ctx.font = '700 46px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(rank, 22, 18);
  ctx.font = '40px serif';
  ctx.fillText(suit, 22, 68);
  ctx.font = '126px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(suit, 128, 184);
  ctx.save();
  ctx.translate(234, 338);
  ctx.rotate(Math.PI);
  ctx.font = '700 46px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(rank, 0, 0);
  ctx.restore();
  return finalizeTex(c, 1, 1);
}

export function createMemoryFaceTexture(symbol: string, bgHex: string): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(16, 16, 224, 224);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(128, 128, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 104px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 128, 134);
  return finalizeTex(c, 1, 1);
}

export function createArtworkTexture(themeIdx: number): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 512);
  const palettes = [
    ['#0ea5e9', '#1e3a8a', '#f59e0b', '#fef3c7'],
    ['#10b981', '#064e3b', '#fb7185', '#fde68a'],
    ['#6366f1', '#1e1b4b', '#38bdf8', '#f472b6'],
    ['#f97316', '#7c2d12', '#facc15', '#38bdf8'],
  ];
  const pal = palettes[themeIdx % palettes.length];
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, pal[1]);
  sky.addColorStop(0.6, pal[0]);
  sky.addColorStop(1, pal[3]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 512);
  // Sun/moon disc
  ctx.fillStyle = pal[2];
  ctx.beginPath();
  ctx.arc(340, 150, 74, 0, Math.PI * 2);
  ctx.fill();
  // Layered mountain silhouettes
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = layer === 0 ? 'rgba(15,23,42,0.45)' : layer === 1 ? 'rgba(15,23,42,0.68)' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    const base = 260 + layer * 72;
    for (let x = 0; x <= 512; x += 64) {
      const peak = Math.sin(x * 0.015 + layer * 2.1 + themeIdx) * 58 + Math.cos(x * 0.03) * 24;
      ctx.lineTo(x, base - Math.abs(peak));
    }
    ctx.lineTo(512, 512);
    ctx.closePath();
    ctx.fill();
  }
  // Subtle geometric sun reflection stripes
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let y = 408; y < 498; y += 14) {
    const w = 130 - (y - 408) * 0.9;
    ctx.fillRect(340 - w / 2, y, w, 5);
  }
  return finalizeTex(c, 1, 1);
}

export function createBowlingLaneTexture(): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(512, 1024);
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#c89554');
  grad.addColorStop(0.5, '#e8bc79');
  grad.addColorStop(1, '#c89554');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);
  const boards = 32;
  const bw = 512 / boards;
  for (let b = 0; b < boards; b++) {
    ctx.fillStyle = b % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(90,48,12,0.08)';
    ctx.fillRect(b * bw, 0, bw, 1024);
  }
  // Aiming chevron arrows
  ctx.fillStyle = '#3b2410';
  for (let i = 0; i < 7; i++) {
    const x = 64 + i * 64;
    const y = 760 - Math.abs(i - 3) * 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 10, y + 36);
    ctx.lineTo(x + 10, y + 36);
    ctx.closePath();
    ctx.fill();
  }
  // Foul line
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 930, 512, 12);
  return finalizeTex(c, 1, 1);
}

export function createWaterTexture(): THREE.CanvasTexture {
  const [c, ctx] = mkCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#026aa2');
  grad.addColorStop(0.5, '#0388b8');
  grad.addColorStop(1, '#025c8f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(180,240,255,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 36; i++) {
    ctx.beginPath();
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.ellipse(x, y, 22 + Math.random() * 28, 6 + Math.random() * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  return finalizeTex(c, 3, 3);
}
