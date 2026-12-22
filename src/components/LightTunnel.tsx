import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../core/audio';
import { isSoftwareGl } from '../three/coreEngine';

interface LightTunnelProps {
  gameName: string;
  onComplete: () => void;
}

export function LightTunnel({ gameName, onComplete }: LightTunnelProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      const t = window.setTimeout(() => {
        if (!doneRef.current) {
          doneRef.current = true;
          onCompleteRef.current();
        }
      }, 180);
      return () => window.clearTimeout(t);
    }

    buzzAudio.tunnel();

    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030916);
    scene.fog = new THREE.FogExp2(0x04122e, 0.022);

    const camera = new THREE.PerspectiveCamera(72, width / height, 0.1, 180);
    camera.position.set(0, 0, 10);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const ringCount = 26;
    const rings: THREE.Mesh[] = [];
    const ringGeo = new THREE.TorusGeometry(4.2, 0.09, 10, 48);

    for (let i = 0; i < ringCount; i++) {
      const hue = i % 3 === 0 ? 0x00e5ff : i % 2 === 0 ? 0x0077ff : 0x3b82f6;
      const mat = new THREE.MeshBasicMaterial({
        color: hue,
        transparent: true,
        opacity: 0.78,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.z = -i * 3.4;
      ring.rotation.z = i * 0.25;
      rings.push(ring);
      scene.add(ring);
    }

    // Radial speed-streak bars
    const streakGeo = new THREE.BoxGeometry(0.06, 0.06, 5.2);
    const streakMat = new THREE.MeshBasicMaterial({ color: 0x9ae8ff, transparent: true, opacity: 0.85 });
    const streakCount = 80;
    const streaks = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < streakCount; i++) {
      const angle = (i / streakCount) * Math.PI * 2 + Math.random() * 0.4;
      const radius = 2.6 + Math.random() * 4.5;
      dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -Math.random() * 72);
      dummy.updateMatrix();
      streaks.setMatrixAt(i, dummy.matrix);
    }
    streaks.computeBoundingSphere();
    scene.add(streaks);

    // End flash portal
    const portal = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 36),
      new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.08 }),
    );
    portal.position.z = -84;
    scene.add(portal);

    const start = performance.now();
    const duration = isSoftwareGl ? 320 : 880;
    let rafId = 0;
    let finished = false;

    const finish = () => {
      if (finished || doneRef.current) return;
      finished = true;
      doneRef.current = true;
      onCompleteRef.current();
    };

    const tick = () => {
      if (finished) return;
      const elapsed = performance.now() - start;
      const p = Math.min(1, elapsed / duration);
      const speed = 28 + p * 68;
      camera.fov = 72 + p * 44;
      camera.updateProjectionMatrix();
      camera.rotation.z = Math.sin(p * Math.PI * 2) * 0.09;

      for (let i = 0; i < rings.length; i++) {
        const ring = rings[i];
        ring.position.z += speed * 0.04;
        if (ring.position.z > 10) {
          ring.position.z -= ringCount * 3.4;
        }
        ring.rotation.z += 0.018 * (i % 2 === 0 ? 1 : -1);
      }
      streaks.position.z = (p * 74) % 72;
      (portal.material as THREE.MeshBasicMaterial).opacity = Math.min(1, Math.pow(p, 2.2));
      portal.scale.setScalar(1 + p * 5);

      renderer.render(scene, camera);

      if (p >= 1) {
        finish();
      } else if (isSoftwareGl) {
        rafId = window.setTimeout(tick, 70);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    tick();
    const safetyTimer = window.setTimeout(finish, duration + 250);

    return () => {
      finished = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      window.clearTimeout(safetyTimer);
      ringGeo.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      portal.geometry.dispose();
      (portal.material as THREE.Material).dispose();
      rings.forEach((r) => (r.material as THREE.Material).dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-[#030916] overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
        <p className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white">
          {gameName}
        </p>
        <p className="mt-2 text-sm text-sky-200/90">
          Initialisation du moteur 3D…
        </p>
      </div>
    </div>
  );
}
