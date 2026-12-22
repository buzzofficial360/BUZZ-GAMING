import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { buildHandModel } from '../../three/sharedBuilders';

type Sign = 'rock' | 'paper' | 'scissors';
const LABEL: Record<Sign, string> = { rock: 'Pierre', paper: 'Feuille', scissors: 'Ciseaux' };

export default function ChifoumiGame({
  level,
  paused,
  restartKey,
  onHudChange,
  onFinish,
}: GameComponentProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const handsRef = useRef<{
    player: ReturnType<typeof buildHandModel>;
    ai: ReturnType<typeof buildHandModel>;
    bounce: number;
  } | null>(null);

  const curve = getLevelCurve(level, 309);
  const needed = 3 + Math.min(3, Math.floor(curve.tier / 2));

  const [pWins, setPWins] = useState(0);
  const [aiWins, setAiWins] = useState(0);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState('Choisissez Pierre, Feuille ou Ciseaux');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPWins(0);
    setAiWins(0);
    setScore(0);
    setMsg('Choisissez Pierre, Feuille ou Ciseaux');
    setBusy(false);
  }, [level, restartKey]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const ctx = createManagedThree(container, {
      fov: 44,
      bgHex: 0x0e192c,
      shadowRange: 12,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.45,
      hdriIntensity: 0.48,
      envIntensity: 1.2,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'marble',
      y: -1.8,
      radius: 22,
      repeat: 5,
      tint: 0x62748c,
      roughness: 0.35,
    });

    const pHand = buildHandModel(0xf0dfd0);
    pHand.group.position.set(-2.1, 0, 0);
    pHand.group.rotation.y = 0.52;
    scene.add(pHand.group);

    const aiHand = buildHandModel(0xd1e3f8);
    aiHand.group.position.set(2.1, 0, 0);
    aiHand.group.rotation.y = -0.52;
    aiHand.group.scale.x = -1;
    scene.add(aiHand.group);

    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 });
    for (const x of [-2.1, 2.1]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 24), pedestalMat);
      ped.position.set(x, -1.25, 0);
      scene.add(ped);
    }

    handsRef.current = { player: pHand, ai: aiHand, bounce: 0 };

    camera.position.set(0, 1.2, 6.8);
    camera.lookAt(0, 0, 0);

    ctx.startLoop((dt, elapsed) => {
      const h = handsRef.current;
      if (!h) return;
      h.bounce = Math.max(0, h.bounce - dt * 3.5);
      const bob = Math.sin(elapsed * 2.5) * 0.08 + Math.sin(h.bounce * Math.PI) * 0.45;
      pHand.group.position.y = bob;
      aiHand.group.position.y = bob;
    });

    return () => {
      handsRef.current = null;
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  useEffect(() => {
    onHudRef.current({
      score,
      secondaryLabel: 'Duel',
      secondaryValue: `${pWins} – ${aiWins}`,
      objectiveText: `Premier à ${needed} victoires`,
      statusText: msg,
    });
  }, [score, pWins, aiWins, needed, msg]);

  const play = (choice: Sign) => {
    if (paused || busy) return;
    setBusy(true);
    const pool: Sign[] = ['rock', 'paper', 'scissors'];
    const aiChoice: Sign = pool[Math.floor(Math.random() * 3)];

    if (handsRef.current) {
      handsRef.current.player.setPose(choice);
      handsRef.current.ai.setPose(aiChoice);
      handsRef.current.bounce = 1;
    }

    if (choice === aiChoice) {
      buzzAudio.bounce(1.0);
      setMsg(`Égalité ! (${LABEL[choice]} vs ${LABEL[aiChoice]})`);
      window.setTimeout(() => setBusy(false), 650);
      return;
    }
    const win =
      (choice === 'rock' && aiChoice === 'scissors') ||
      (choice === 'paper' && aiChoice === 'rock') ||
      (choice === 'scissors' && aiChoice === 'paper');

    if (win) {
      const np = pWins + 1;
      const ns = score + 220;
      setPWins(np);
      setScore(ns);
      buzzAudio.coin();
      setMsg(`Gagné ! ${LABEL[choice]} bat ${LABEL[aiChoice]}`);
      if (np >= needed) {
        buzzAudio.win();
        onFinishRef.current({ won: true, score: ns + 300, statsLabel: `Victoire ${np} – ${aiWins}` });
        return;
      }
    } else {
      const na = aiWins + 1;
      setAiWins(na);
      buzzAudio.lose();
      setMsg(`Perdu : ${LABEL[aiChoice]} bat ${LABEL[choice]}`);
      if (na >= needed) {
        onFinishRef.current({ won: false, score, statsLabel: `Défaite ${pWins} – ${na}` });
        return;
      }
    }
    window.setTimeout(() => setBusy(false), 750);
  };

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3">
        {(['rock', 'paper', 'scissors'] as Sign[]).map((s, i) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => play(s)}
            className="h-12 px-5 rounded-xl bg-[#0077ff] hover:bg-[#0066dd] disabled:opacity-50 text-white font-semibold text-sm shadow-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {i + 1}. {LABEL[s]}
          </button>
        ))}
      </div>
    </div>
  );
}
