import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve, seededRand } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';

interface Question {
  cat: string;
  q: string;
  opts: [string, string, string, string];
  ans: number;
}

const QUESTIONS: Question[] = [
  { cat: 'Géographie', q: 'Quelle est la capitale du Japon ?', opts: ['Séoul', 'Tokyo', 'Kyoto', 'Osaka'], ans: 1 },
  { cat: 'Science', q: 'Quel symbole chimique correspond à l’or ?', opts: ['Ag', 'Au', 'Fe', 'Cu'], ans: 1 },
  { cat: 'Sport', q: 'Combien de joueurs composent une équipe de basket sur le terrain ?', opts: ['4', '5', '6', '7'], ans: 1 },
  { cat: 'Cinéma', q: 'Quel studio a réalisé « Le Voyage de Chihiro » ?', opts: ['Pixar', 'DreamWorks', 'Ghibli', 'Sony'], ans: 2 },
  { cat: 'Histoire', q: 'En quelle année l’homme a-t-il marché sur la Lune pour la première fois ?', opts: ['1965', '1969', '1972', '1959'], ans: 1 },
  { cat: 'Tech', q: 'Que signifie HTML ?', opts: ['HyperText Markup Language', 'High Tech Machine Link', 'Home Tool Markup List', 'Hyperlink Transfer Mode'], ans: 0 },
  { cat: 'Musique', q: 'Combien de cordes possède un violon classique ?', opts: ['3', '4', '5', '6'], ans: 1 },
  { cat: 'Culture', q: 'Quel est le plus grand océan de la planète ?', opts: ['Atlantique', 'Indien', 'Arctique', 'Pacifique'], ans: 3 },
  { cat: 'Science', q: 'Quelle planète est surnommée la planète rouge ?', opts: ['Vénus', 'Jupiter', 'Mars', 'Saturne'], ans: 2 },
  { cat: 'Sport', q: 'Dans quel sport utilise-t-on un volant ?', opts: ['Tennis', 'Badminton', 'Squash', 'Golf'], ans: 1 },
  { cat: 'Géographie', q: 'Quel fleuve traverse la ville de Paris ?', opts: ['Le Rhône', 'La Loire', 'La Seine', 'La Garonne'], ans: 2 },
  { cat: 'Science', q: 'Combien d’os compte approximativement un corps humain adulte ?', opts: ['156', '206', '256', '306'], ans: 1 },
  { cat: 'Histoire', q: 'Qui a peint la Joconde ?', opts: ['Michel-Ange', 'Raphaël', 'Léonard de Vinci', 'Rembrandt'], ans: 2 },
  { cat: 'Tech', q: 'Quelle unité mesure la fréquence d’un processeur ?', opts: ['Octet', 'Hertz', 'Volt', 'Lumen'], ans: 1 },
  { cat: 'Géographie', q: 'Quel désert est le plus vaste désert chaud du monde ?', opts: ['Gobi', 'Kalahari', 'Sahara', 'Atacama'], ans: 2 },
  { cat: 'Culture', q: 'Quelle langue est la plus parlée dans le monde en locuteurs natifs ?', opts: ['Anglais', 'Espagnol', 'Mandarin', 'Français'], ans: 2 },
];

export default function QuizGame({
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

  const curve = getLevelCurve(level, 308);
  const totalQ = 5 + Math.min(3, Math.floor(curve.tier / 2));

  const [deck] = useState<Question[]>(() => {
    const rand = seededRand(curve.seed);
    const copy = [...QUESTIONS];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, totalQ);
  });

  const [idx, setIdx] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  // 3D TV Studio backdrop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const ctx = createManagedThree(container, {
      fov: 48,
      bgHex: 0x071226,
      shadowRange: 14,
      hdri: 'night_city',
      hdriBackground: true,
      hdriBlur: 0.35,
      hdriIntensity: 0.55,
      envIntensity: 1.25,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'marble',
      y: -2.5,
      radius: 24,
      repeat: 6,
      tint: 0x2f4362,
      roughness: 0.3,
    });

    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.6, 0.5, 42),
      new THREE.MeshStandardMaterial({ color: 0x102242, metalness: 0.7, roughness: 0.25 }),
    );
    stage.position.y = -2.2;
    scene.add(stage);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.12, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0x00c2ff, emissive: 0x0077ff, emissiveIntensity: 1.2 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.92;
    scene.add(ring);

    const spots: THREE.Mesh[] = [];
    for (let i = -2; i <= 2; i++) {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.4, 14, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x0077ff : 0xfacc15, transparent: true, opacity: 0.08, side: THREE.DoubleSide }),
      );
      beam.position.set(i * 3.1, 3.2, -5.5);
      spots.push(beam);
      scene.add(beam);
    }

    camera.position.set(0, 1.4, 9.5);
    camera.lookAt(0, 0, 0);

    ctx.startLoop((dt, elapsed) => {
      ring.rotation.z += dt * 0.25;
      spots.forEach((s, i) => {
        s.rotation.z = Math.sin(elapsed * 0.9 + i * 1.1) * 0.38;
      });
    });

    return () => { alive = false; ctx.dispose(); };
  }, [level, restartKey]);

  const current = deck[idx];

  useEffect(() => {
    onHudRef.current({
      score,
      secondaryLabel: 'Question',
      secondaryValue: `${Math.min(idx + 1, totalQ)}/${totalQ}`,
      objectiveText: `Bonnes réponses : ${correct}`,
    });
  }, [score, idx, totalQ, correct]);

  const answer = (choice: number) => {
    if (paused || done || picked !== null || !current) return;
    setPicked(choice);
    const isOk = choice === current.ans;
    const nextCorrect = correct + (isOk ? 1 : 0);
    const nextScore = score + (isOk ? 200 : 0);
    if (isOk) {
      setCorrect(nextCorrect);
      setScore(nextScore);
      buzzAudio.coin();
    } else {
      buzzAudio.buzz();
    }

    window.setTimeout(() => {
      if (idx + 1 >= totalQ) {
        setDone(true);
        const needed = Math.ceil(totalQ * 0.6);
        const won = nextCorrect >= needed;
        if (won) buzzAudio.win();
        else buzzAudio.lose();
        onFinishRef.current({ won, score: nextScore, statsLabel: `${nextCorrect}/${totalQ} bonnes réponses` });
      } else {
        setIdx((v) => v + 1);
        setPicked(null);
      }
    }, 850);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '4') answer(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {current && !done && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0b1933]/92 border border-sky-400/35 p-6 sm:p-8 shadow-2xl text-center">
            <div className="text-xs font-semibold text-amber-300 tracking-wide">
              {current.cat} · Question {idx + 1}/{totalQ}
            </div>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold text-white">
              {current.q}
            </h2>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {current.opts.map((opt, oi) => {
                const isSelected = picked === oi;
                const isCorrect = oi === current.ans;
                let cls = 'bg-white/10 hover:bg-[#0077ff] border-white/20 text-white';
                if (picked !== null) {
                  if (isCorrect) cls = 'bg-emerald-600 border-emerald-300 text-white';
                  else if (isSelected) cls = 'bg-rose-600 border-rose-300 text-white';
                  else cls = 'bg-white/6 border-white/10 text-slate-400';
                }
                return (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => answer(oi)}
                    className={`h-13 px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer flex items-center gap-3 text-left ${cls}`}
                  >
                    <span className="font-mono text-sky-300">{String.fromCharCode(65 + oi)}.</span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
