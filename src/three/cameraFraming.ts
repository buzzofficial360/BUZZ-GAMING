import * as THREE from 'three';
import type { ManagedThreeContext } from './coreEngine';

export interface CameraFitOptions {
  /** Screen-space safe padding ratios (0..0.35) to keep clear of compact HUD/controls. */
  padX?: number;
  padTop?: number;
  padBottom?: number;
  /** Optional explicit look target offset in world space. */
  targetOffset?: THREE.Vector3;
}

export interface ComputedFit {
  distance: number;
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
}

/**
 * Pure deterministic framing solver (unit-testable in Node without WebGL).
 * Guarantees all 8 corners of the world-space AABB fit cleanly inside the
 * perspective frustum for ANY viewport aspect ratio (16:9, 4:3, 1:1, 9:16),
 * accounting for top/bottom/side HUD safe margins.
 */
export function computeFramingDistance(
  min: { x: number; y: number; z: number },
  max: { x: number; y: number; z: number },
  viewDir: { x: number; y: number; z: number }, // vector FROM target TO camera (will be normalized)
  fovDeg: number,
  aspect: number,
  opts?: { padX?: number; padTop?: number; padBottom?: number }
): ComputedFit {
  const padX = Math.max(0, Math.min(0.32, opts?.padX ?? 0.08));
  const padTop = Math.max(0, Math.min(0.32, opts?.padTop ?? 0.11));
  const padBottom = Math.max(0, Math.min(0.32, opts?.padBottom ?? 0.09));

  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;

  // Normalized forward direction from target -> camera
  const vLen = Math.hypot(viewDir.x, viewDir.y, viewDir.z) || 1;
  const zx = viewDir.x / vLen;
  const zy = viewDir.y / vLen;
  const zz = viewDir.z / vLen;

  // World up vector (fall back to -Z if looking nearly straight down)
  const useAltUp = Math.abs(zy) > 0.98;
  const upRefX = 0;
  const upRefY = useAltUp ? 0 : 1;
  const upRefZ = useAltUp ? -1 : 0;

  // cameraRight = normalize(cross(upRef, z))
  let rx = upRefY * zz - upRefZ * zy;
  let ry = upRefZ * zx - upRefX * zz;
  let rz = upRefX * zy - upRefY * zx;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  ry /= rLen;
  rz /= rLen;

  // cameraUp = cross(z, right)
  const ux = zy * rz - zz * ry;
  const uy = zz * rx - zx * rz;
  const uz = zx * ry - zy * rx;

  const vHalfTan = Math.tan((fovDeg * Math.PI) / 360);
  const safeAspect = Math.max(0.35, aspect);
  const hHalfTan = vHalfTan * safeAspect;

  // Effective NDC bounds after reserving safe HUD padding
  const availHalfW = 1 - padX;
  const shiftNdcY = (padBottom - padTop) * 0.5;
  const availHalfV = Math.max(0.35, 1 - (padTop + padBottom) * 0.5);

  let requiredDist = 1;
  const xs = [min.x, max.x];
  const ys = [min.y, max.y];
  const zs = [min.z, max.z];

  for (const px of xs) {
    for (const py of ys) {
      for (const pz of zs) {
        const dx = px - cx;
        const dy = py - cy;
        const dz = pz - cz;
        const localX = dx * rx + dy * ry + dz * rz;
        const localY = dx * ux + dy * uy + dz * uz;
        const localZ = dx * zx + dy * zy + dz * zz; // positive = closer to camera

        const dHoriz = localZ + Math.abs(localX) / (hHalfTan * availHalfW);
        const dVert = localZ + Math.abs(localY) / (vHalfTan * availHalfV);
        if (dHoriz > requiredDist) requiredDist = dHoriz;
        if (dVert > requiredDist) requiredDist = dVert;
      }
    }
  }

  // Slight iterative refinement so shifted target still keeps near/far vertical corners inside bounds
  let targetShiftWorld = -shiftNdcY * requiredDist * vHalfTan;
  for (let pass = 0; pass < 3; pass++) {
    let extra = 0;
    for (const px of xs) {
      for (const py of ys) {
        for (const pz of zs) {
          const dx = px - (cx + ux * targetShiftWorld);
          const dy = py - (cy + uy * targetShiftWorld);
          const dz = pz - (cz + uz * targetShiftWorld);
          const localX = dx * rx + dy * ry + dz * rz;
          const localY = dx * ux + dy * uy + dz * uz;
          const localZ = dx * zx + dy * zy + dz * zz;
          const depth = Math.max(0.05, requiredDist - localZ);
          const ndcX = Math.abs(localX) / (depth * hHalfTan);
          const ndcY = localY / (depth * vHalfTan);
          if (ndcX > availHalfW) {
            const need = localZ + Math.abs(localX) / (hHalfTan * availHalfW);
            if (need - requiredDist > extra) extra = need - requiredDist;
          }
          if (ndcY > 1 - padTop) {
            const need = localZ + localY / (vHalfTan * (1 - padTop));
            if (need - requiredDist > extra) extra = need - requiredDist;
          }
          if (ndcY < -1 + padBottom) {
            const need = localZ + localY / (vHalfTan * (-1 + padBottom));
            if (need - requiredDist > extra) extra = need - requiredDist;
          }
        }
      }
    }
    if (extra <= 0.001) break;
    requiredDist += extra * 1.01;
    targetShiftWorld = -shiftNdcY * requiredDist * vHalfTan;
  }

  const tx = cx + ux * targetShiftWorld;
  const ty = cy + uy * targetShiftWorld;
  const tz = cz + uz * targetShiftWorld;

  return {
    distance: requiredDist,
    target: { x: tx, y: ty, z: tz },
    position: {
      x: tx + zx * requiredDist,
      y: ty + zy * requiredDist,
      z: tz + zz * requiredDist,
    },
  };
}

/**
 * Fits a Three.js PerspectiveCamera to a world-space bounding box along `viewDir`
 * (vector pointing from target toward the camera).
 */
export function fitCameraToBox(
  camera: THREE.PerspectiveCamera,
  box: THREE.Box3,
  viewDir: THREE.Vector3,
  opts?: CameraFitOptions
): ComputedFit {
  const fit = computeFramingDistance(
    box.min,
    box.max,
    viewDir,
    camera.fov,
    camera.aspect || 16 / 9,
    opts
  );
  const t = new THREE.Vector3(fit.target.x, fit.target.y, fit.target.z);
  if (opts?.targetOffset) t.add(opts.targetOffset);
  camera.position.set(
    t.x + (fit.position.x - fit.target.x),
    t.y + (fit.position.y - fit.target.y),
    t.z + (fit.position.z - fit.target.z)
  );
  camera.lookAt(t);
  camera.updateProjectionMatrix();
  return fit;
}

/**
 * Immediately fits the camera to `box` and automatically re-fits whenever
 * the viewport resizes (desktop, tablet, iframe, portrait phone).
 */
export function bindResponsiveCameraFit(
  ctx: ManagedThreeContext,
  box: THREE.Box3,
  viewDir: THREE.Vector3,
  opts?: CameraFitOptions
): () => ComputedFit {
  const apply = () => fitCameraToBox(ctx.camera, box, viewDir, opts);
  apply();
  ctx.onResize(() => {
    apply();
  });
  return apply;
}
