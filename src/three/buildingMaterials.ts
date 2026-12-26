import * as THREE from 'three';
import { applyPbrToMaterial, loadPbrSet, type PbrTextureKey } from './assetLoader';

/** Creates a crisp, world-scale PBR sidewalk paving material using paving-buzz_224a6af2.jpg + relief bump. */
export function createSidewalkPavingMaterial(
  repeatX: number,
  repeatY: number,
  disposables: Array<{ dispose: () => void }>,
  anisotropy = 8,
): THREE.MeshStandardMaterial {
  const loader = new THREE.TextureLoader();
  const map = loader.load('/assets/aistudio/paving-buzz_224a6af2.jpg');
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bump = loader.load('/assets/aistudio/paving-buzz_224a6af2.jpg');
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(repeatX, repeatY);
  bump.colorSpace = THREE.NoColorSpace;
  bump.anisotropy = anisotropy;

  disposables.push(map, bump);
  return new THREE.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.055,
    color: 0xd8dce0,
    roughness: 0.86,
    metalness: 0.04,
  });
}

/** Creates a matte Poly Haven concrete PBR material for curbs, plinths, and rooftops. */
export function createConcretePbrMaterial(
  repeatX: number,
  repeatY: number,
  tint: THREE.ColorRepresentation,
  isAlive: () => boolean,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.9,
    metalness: 0.05,
  });
  void applyPbrToMaterial(mat, 'concrete', {
    repeatX,
    repeatY,
    normalScale: 0.85,
    anisotropy: 6,
    tint,
    roughness: 0.92,
    isAlive,
  });
  return mat;
}

interface FacadeStyleSpec {
  pbr: PbrTextureKey;
  wallColor: string;
  trimColor: string;
  frameColor: string;
  glassDark: string;
  glassMid: string;
  glassLit: string;
  cols: number;
  rows: number;
  isCurtainWall?: boolean;
  tintHex: number;
}

const FACADE_STYLES: FacadeStyleSpec[] = [
  {
    // Haussmann limestone / marble
    pbr: 'marble',
    wallColor: '#c9beab',
    trimColor: '#e2dacb',
    frameColor: '#3a3833',
    glassDark: '#1e2c3a',
    glassMid: '#435d73',
    glassLit: '#fde68a',
    cols: 6,
    rows: 8,
    tintHex: 0xdad0be,
  },
  {
    // Classic warm red/terracotta brick
    pbr: 'brick',
    wallColor: '#8d5342',
    trimColor: '#bfb5a8',
    frameColor: '#26292e',
    glassDark: '#1b2733',
    glassMid: '#3a5063',
    glassLit: '#fed7aa',
    cols: 6,
    rows: 9,
    tintHex: 0xc29e90,
  },
  {
    // Architectural modern concrete + wide windows
    pbr: 'concrete',
    wallColor: '#767d87',
    trimColor: '#9aa3af',
    frameColor: '#1f2630',
    glassDark: '#111e2d',
    glassMid: '#2e4a66',
    glassLit: '#fef08a',
    cols: 5,
    rows: 10,
    isCurtainWall: true,
    tintHex: 0x9aa3ad,
  },
  {
    // Sleek dark steel & reflective glass skyscraper
    pbr: 'concrete',
    wallColor: '#2b3544',
    trimColor: '#475569',
    frameColor: '#0f172a',
    glassDark: '#0e1d30',
    glassMid: '#2c5377',
    glassLit: '#bae6fd',
    cols: 8,
    rows: 12,
    isCurtainWall: true,
    tintHex: 0x4b5c70,
  },
];

function paintFacadeCanvases(
  spec: FacadeStyleSpec,
  night: boolean,
  seed: number,
  baseImg?: HTMLImageElement | ImageBitmap,
): { mapTex: THREE.CanvasTexture; roughTex: THREE.CanvasTexture; emitTex: THREE.CanvasTexture; aoTex: THREE.CanvasTexture; heightTex: THREE.CanvasTexture } {
  const W = 512;
  const H = 1024;

  const colC = document.createElement('canvas');
  colC.width = W;
  colC.height = H;
  const g = colC.getContext('2d')!;

  const rghC = document.createElement('canvas');
  rghC.width = W;
  rghC.height = H;
  const rg = rghC.getContext('2d')!;

  const emC = document.createElement('canvas');
  emC.width = W;
  emC.height = H;
  const eg = emC.getContext('2d')!;

  const aoC=document.createElement('canvas'), heightC=document.createElement('canvas');
  aoC.width=heightC.width=W; aoC.height=heightC.height=H;
  const ag=aoC.getContext('2d')!, hg=heightC.getContext('2d')!;
  ag.fillStyle='#ffffff'; ag.fillRect(0,0,W,H);
  hg.fillStyle='#999999'; hg.fillRect(0,0,W,H);

  // 1. Real Poly Haven PBR wall surface if loaded, else rich tinted base
  if (baseImg) {
    const tilesX = spec.pbr === 'brick' ? 3 : 2;
    const tilesY = spec.pbr === 'brick' ? 6 : 4;
    const tw = W / tilesX;
    const th = H / tilesY;
    for (let ty = 0; ty < tilesY; ty++) {
      for (let tx = 0; tx < tilesX; tx++) {
        g.drawImage(baseImg, tx * tw, ty * th, tw, th);
      }
    }
    g.fillStyle = spec.wallColor;
    g.globalAlpha = spec.isCurtainWall ? 0.68 : 0.44;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  } else {
    g.fillStyle = spec.wallColor;
    g.fillRect(0, 0, W, H);
  }

  // Rough walls = bright (0.86..0.92), shiny glass = dark (0.08..0.14)
  rg.fillStyle = '#dcdcdc';
  rg.fillRect(0, 0, W, H);
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, W, H);

  // Subtle architectural weathering gradient (darker near street ground floor)
  const aoGrad = g.createLinearGradient(0, H, 0, 0);
  aoGrad.addColorStop(0, 'rgba(10,12,16,0.42)');
  aoGrad.addColorStop(0.18, 'rgba(10,12,16,0.08)');
  aoGrad.addColorStop(0.88, 'rgba(255,255,255,0.04)');
  aoGrad.addColorStop(1, 'rgba(12,14,18,0.28)');
  g.fillStyle = aoGrad;
  g.fillRect(0, 0, W, H);

  const cellW = W / spec.cols;
  const floorStart = H - 104; // Bottom band = retail ground floor
  const cellH = floorStart / spec.rows;

  // 2. Horizontal floor slab cornices & subtle shadows
  for (let row = 0; row <= spec.rows; row++) {
    const fy = Math.floor(row * cellH);
    g.fillStyle = spec.trimColor;
    g.globalAlpha = spec.isCurtainWall ? 0.85 : 0.72;
    g.fillRect(0, fy, W, spec.isCurtainWall ? 10 : 7);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(0, fy + (spec.isCurtainWall ? 10 : 7), W, 4);
    hg.fillStyle='#cccccc'; hg.fillRect(0,fy,W,7);
    ag.fillStyle='#aaaaaa'; ag.fillRect(0,fy+7,W,4);
  }

  // 3. Detailed architectural windows with recessed frames, mullions, blinds & HDRI glass contrast
  for (let row = 0; row < spec.rows; row++) {
    for (let col = 0; col < spec.cols; col++) {
      const padX = spec.isCurtainWall ? 4 : 11;
      const padY = spec.isCurtainWall ? 14 : 18;
      const wx = Math.floor(col * cellW + padX);
      const wy = Math.floor(row * cellH + padY);
      const ww = Math.floor(cellW - padX * 2);
      const wh = Math.floor(cellH - padY - 12);
      if (ww < 8 || wh < 10) continue;

      const hVal = Math.abs(Math.sin((row * 17.3 + col * 31.7 + seed * 7.1) * 43.2));
      const lit = hVal < (night ? 0.44 : 0.14);

      // Outer stone/metal surround + shadow
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      g.fillStyle = spec.frameColor;
      g.fillRect(wx, wy, ww, wh);

      // Window sill
      if (!spec.isCurtainWall) {
        g.fillStyle = spec.trimColor;
        g.fillRect(wx - 3, wy + wh, ww + 6, 5);
      }

      // Glossy glass pane inside frame
      const gx = wx + 3;
      const gy = wy + 3;
      const gw = ww - 6;
      const gh = wh - 6;
      const grad = g.createLinearGradient(gx, gy, gx + gw, gy + gh);
      if (lit) {
        grad.addColorStop(0, night ? spec.glassLit : '#dbeafe');
        grad.addColorStop(0.55, night ? '#d98a36' : '#93b9d9');
        grad.addColorStop(1, night ? '#7c4514' : '#537390');
      } else {
        grad.addColorStop(0, spec.glassMid);
        grad.addColorStop(0.45, spec.glassDark);
        grad.addColorStop(1, '#0c131d');
      }
      g.fillStyle = grad;
      g.fillRect(gx, gy, gw, gh);

      // Subtle interior curtain/blind band at top
      if (!lit && hVal > 0.62) {
        g.fillStyle = 'rgba(220,215,205,0.22)';
        g.fillRect(gx, gy, gw, gh * 0.28);
      }

      // Diagonal crisp sky reflection sheen
      g.fillStyle = 'rgba(255,255,255,0.13)';
      g.beginPath();
      g.moveTo(gx, gy);
      g.lineTo(gx + gw * 0.58, gy);
      g.lineTo(gx, gy + gh * 0.62);
      g.closePath();
      g.fill();

      // Mullion crossbars
      g.fillStyle = spec.frameColor;
      g.fillRect(gx + Math.floor(gw * 0.5) - 1, gy, 2, gh);
      if (!spec.isCurtainWall) {
        g.fillRect(gx, gy + Math.floor(gh * 0.52) - 1, gw, 2);
      }

      hg.fillStyle='#555555'; hg.fillRect(gx,gy,gw,gh);
      ag.fillStyle='#aaaaaa'; ag.fillRect(wx,wy,ww,wh);
      ag.fillStyle='#dddddd'; ag.fillRect(gx+2,gy+2,gw-4,gh-4);
      // Mark glass region smooth/glossy in roughnessMap (dark = mirror-smooth)
      rg.fillStyle = '#181818';
      rg.fillRect(gx, gy, gw, gh);
      rg.fillStyle = '#808080';
      rg.fillRect(gx + Math.floor(gw * 0.5) - 1, gy, 2, gh);

      // Warm lit interior emissive mask (strong at night, off during day)
      if (lit && night) {
        const egGrad = eg.createLinearGradient(gx, gy, gx, gy + gh);
        egGrad.addColorStop(0, spec.glassLit);
        egGrad.addColorStop(1, '#8c5319');
        eg.fillStyle = egGrad;
        eg.fillRect(gx, gy, gw, gh);
      }
    }
  }

  // Fine facade relief: joints, weathering and varied window ledges.
  for(let k=0;k<110;k++){
    const x=Math.abs(Math.sin(k*91.73+seed))*W;
    const y=Math.abs(Math.sin(k*47.19+seed*3))*floorStart;
    const localX=x%cellW,localY=y%cellH;
    if(localX>10 && localX<cellW-10 && localY>12 && localY<cellH-10)continue;
    g.fillStyle=k%2?'rgba(30,25,20,0.07)':'rgba(255,255,255,0.09)';
    g.fillRect(x,y,2+(k%4),5+(k%9));
  }
  // 4. Retail ground-floor stone arcade & illuminated shop windows
  g.fillStyle = '#1e242c';
  g.fillRect(0, floorStart, W, H - floorStart);
  g.fillStyle = spec.trimColor;
  g.fillRect(0, floorStart - 4, W, 12);
  for (let i = 0; i < 3; i++) {
    const sx = 20 + i * 164;
    const sw = 136;
    const sy = floorStart + 20;
    const sh = H - sy - 8;
    const sGrad = g.createLinearGradient(sx, sy, sx, sy + sh);
    sGrad.addColorStop(0, night ? '#fde68a' : '#7ba0bf');
    sGrad.addColorStop(1, night ? '#92400e' : '#253547');
    g.fillStyle = sGrad;
    g.fillRect(sx, sy, sw, sh);
    g.fillStyle=spec.frameColor;
    g.fillRect(sx+sw*0.48,sy,3,sh);
    g.fillRect(sx,sy+sh*0.35,sw,2);
    g.fillStyle='rgba(255,255,255,0.16)';
    g.fillRect(sx+5,sy+4,sw-10,2);
    rg.fillStyle = '#141414';
    rg.fillRect(sx, sy, sw, sh);
    if (night) {
      eg.fillStyle = '#fbbf24';
      eg.fillRect(sx, sy, sw, sh);
    }
  }

  const mapTex = new THREE.CanvasTexture(colC);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
  mapTex.anisotropy = 16;
  mapTex.minFilter = THREE.LinearMipmapLinearFilter;

  const roughTex = new THREE.CanvasTexture(rghC);
  roughTex.colorSpace = THREE.NoColorSpace;
  roughTex.wrapS = roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.anisotropy = 8;

  const emitTex = new THREE.CanvasTexture(emC);
  emitTex.colorSpace = THREE.SRGBColorSpace;
  emitTex.wrapS = emitTex.wrapT = THREE.RepeatWrapping;

  const aoTex=new THREE.CanvasTexture(aoC), heightTex=new THREE.CanvasTexture(heightC);
  for(const tex of [aoTex,heightTex]){
    tex.colorSpace=THREE.NoColorSpace;
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.anisotropy=8;
    tex.minFilter=THREE.LinearMipmapLinearFilter;
  }
  return { mapTex, roughTex, emitTex, aoTex, heightTex };
}

/**
 * Returns 4 rich architectural PBR facade materials backed by Poly Haven 1K textures
 * (marble, brick, concrete) + high-res glazed windows with realistic specular roughness & night glow.
 */
export function createArchitecturalFacadeMaterials(
  night: boolean,
  disposables: Array<{ dispose: () => void }>,
  isAlive: () => boolean,
): THREE.MeshStandardMaterial[] {
  return FACADE_STYLES.map((spec, idx) => {
    const initial = paintFacadeCanvases(spec, night, idx + 1);
    disposables.push(initial.mapTex, initial.roughTex, initial.emitTex, initial.aoTex, initial.heightTex);

    const mat = new THREE.MeshStandardMaterial({
      map: initial.mapTex,
      roughnessMap: initial.roughTex,
      aoMap: initial.aoTex,
      aoMapIntensity: 0.65,
      bumpMap: initial.heightTex,
      bumpScale: 0.045,
      emissive: night ? 0xffffff : 0x000000,
      emissiveMap: night ? initial.emitTex : null,
      emissiveIntensity: night ? 0.92 : 0,
      roughness: 1.0,
      metalness: spec.isCurtainWall ? 0.42 : 0.14,
    });

    // Upgrade wall surface with REAL Poly Haven 1K PBR diffuse + normal relief asynchronously
    void loadPbrSet(spec.pbr)
      .then((set) => {
        if (!isAlive()) return;
        const img = set.map.image as HTMLImageElement | ImageBitmap | undefined;
        if (img) {
          const upgraded = paintFacadeCanvases(spec, night, idx + 1, img);
          disposables.push(upgraded.mapTex, upgraded.roughTex, upgraded.emitTex, upgraded.aoTex, upgraded.heightTex);
          mat.map = upgraded.mapTex;
          mat.roughnessMap = upgraded.roughTex;
          mat.aoMap = upgraded.aoTex;
          mat.bumpMap = upgraded.heightTex;
          if (night) mat.emissiveMap = upgraded.emitTex;
        }
        const norClone = set.normalMap.clone();
        norClone.wrapS = norClone.wrapT = THREE.RepeatWrapping;
        norClone.repeat.set(spec.pbr === 'brick' ? 3 : 2, spec.pbr === 'brick' ? 6 : 4);
        norClone.anisotropy = 8;
        norClone.minFilter = THREE.LinearMipmapLinearFilter;
        norClone.needsUpdate = true;
        disposables.push(norClone);
        mat.normalMap = norClone;
        mat.normalScale = new THREE.Vector2(spec.isCurtainWall ? 0.35 : 0.72, spec.isCurtainWall ? 0.35 : 0.72);
        mat.needsUpdate = true;
      })
      .catch(() => {
        // Keep sharp procedural canvas facade if texture fails
      });

    return mat;
  });
}
