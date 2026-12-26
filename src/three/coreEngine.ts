import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { applyHdriToScene, type HdriKey } from './assetLoader';

export const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

export interface ManagedThreeContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  maxAnisotropy: number;
  container: HTMLElement;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  startLoop: (tick: (dt: number, elapsed: number) => void, canDraw?:()=>boolean) => void;
  setBackground: (hex: number, fogNear?: number, fogFar?: number) => void;
  setHdri: (key: HdriKey, asBackground?: boolean, blur?: number, envIntensity?: number) => void;
  dispose: () => void;
  onResize: (cb: (w: number, h: number) => void) => void;
}

export function createManagedThree(
  container: HTMLElement,
  opts?: {
    fov?: number;
    near?: number;
    far?: number;
    bgHex?: number;
    shadowRange?: number;
    alpha?: boolean;
    exposure?: number;
    hdri?: HdriKey;
    hdriBackground?: boolean;
    hdriBlur?: number;
    hdriIntensity?: number;
    envIntensity?: number;
  },
): ManagedThreeContext {
  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);

  const scene = new THREE.Scene();
  const bgHex = opts?.bgHex ?? 0x0e1928;
  if (!opts?.alpha) {
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 28, 120);
  }

  const camera = new THREE.PerspectiveCamera(
    opts?.fov ?? 52,
    width / height,
    opts?.near ?? 0.1,
    opts?.far ?? 320,
  );

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: Boolean(opts?.alpha),
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts?.exposure ?? 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  // Instant boot Environment IBL via RoomEnvironment (upgraded smoothly by Poly Haven HDRI if requested)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  let activeHdriEnvTex: THREE.Texture | null = null;
  let disposed = false;

  const setHdri = (
    key: HdriKey,
    asBackground = false,
    blur = 0.03,
    envIntensity = 1.05,
  ) => {
    void applyHdriToScene(renderer, scene, key, {
      asBackground,
      backgroundBlurriness: blur,
      backgroundIntensity: opts?.hdriIntensity ?? 1.0,
      environmentIntensity: envIntensity,
      isAlive: () => !disposed,
    }).then((tex) => {
      if (!tex || disposed) return;
      if (activeHdriEnvTex && activeHdriEnvTex !== tex) {
        activeHdriEnvTex.dispose();
      }
      activeHdriEnvTex = tex;
    });
  };

  if (opts?.hdri) {
    setHdri(
      opts.hdri,
      Boolean(opts.hdriBackground),
      opts.hdriBlur ?? 0.03,
      opts.envIntensity ?? 1.05,
    );
  }

  // Balanced 3-point + hemisphere studio/outdoor lighting
  const hemiLight = new THREE.HemisphereLight(0xdbeeff, 0x3b4d3e, 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4df, 1.85);
  keyLight.position.set(14, 24, 16);
  keyLight.castShadow = !isSoftwareGl;
  const d = opts?.shadowRange ?? 18;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 110;
  const shadowSize = isSoftwareGl ? 512 : 2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x70c8ff, 0.72);
  rimLight.position.set(-14, 12, -16);
  scene.add(rimLight);

  let resizeCbs: Array<(w: number, h: number) => void> = [];
  const handleResize = () => {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    resizeCbs.forEach((cb) => cb(w, h));
  };
  window.addEventListener('resize', handleResize);
  document.addEventListener('fullscreenchange', handleResize);
  window.visualViewport?.addEventListener('resize',handleResize);
  window.addEventListener('orientationchange',handleResize);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  let frameId = 0;
  let lastTime = performance.now();
  let startTime = lastTime;

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 6);
  };

  const startLoop = (tick: (dt: number, elapsed: number) => void, canDraw?:()=>boolean) => {
    lastTime = performance.now();
    startTime = lastTime;
    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      const elapsed = (now - startTime) / 1000;
      lastTime = now;
      tick(dt, elapsed);
      if (canDraw && !canDraw()) {
        frameId = window.requestAnimationFrame(loop);
        return;
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(loop);
      } else {
        frameId = window.requestAnimationFrame(loop);
      }
    };
    frameId = window.requestAnimationFrame(loop);
  };

  const setBackground = (hex: number, fogNear = 30, fogFar = 130) => {
    scene.background = new THREE.Color(hex);
    scene.fog = new THREE.Fog(hex, fogNear, fogFar);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
    window.removeEventListener('resize', handleResize);
  document.removeEventListener('fullscreenchange', handleResize);
  window.visualViewport?.removeEventListener('resize',handleResize);
  window.removeEventListener('orientationchange',handleResize);
    renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
    resizeCbs = [];

    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !mesh.userData?.__sharedGeo) {
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => disposeMaterial(m));
      } else if (mat) {
        disposeMaterial(mat);
      }
    });
    envTex.dispose();
    if (activeHdriEnvTex) {
      activeHdriEnvTex.dispose();
      activeHdriEnvTex = null;
    }
    scene.environment = null;
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    scene,
    camera,
    renderer,
    maxAnisotropy,
    container,
    keyLight,
    hemiLight,
    rimLight,
    startLoop,
    setBackground,
    setHdri,
    dispose,
    onResize: (cb) => resizeCbs.push(cb),
  };
}

function disposeMaterial(mat: THREE.Material) {
  const m = mat as unknown as Record<string, unknown>;
  for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'emissiveMap', 'alphaMap']) {
    const tex = m[key];
    if (tex && tex instanceof THREE.Texture && !tex.userData?.__sharedTex) {
      tex.dispose();
    }
  }
  mat.dispose();
}

export function createContactShadow(radius = 1.2, opacity = 0.4): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, `rgba(10, 20, 16, ${opacity})`);
  grad.addColorStop(0.55, `rgba(10, 20, 16, ${opacity * 0.35})`);
  grad.addColorStop(1, 'rgba(10, 20, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.01;
  return mesh;
}
