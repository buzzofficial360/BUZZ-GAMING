export type PoolGroup = 'solids' | 'stripes';

export interface PoolBallSpec {
  id: number; // 0 = cue, 1..7 = solids, 8 = black, 9..15 = stripes
  color: string;
  isStripe: boolean;
  label: string;
}

export const POOL_BALL_SPECS: PoolBallSpec[] = [
  { id: 0, color: '#f8fafc', isStripe: false, label: '' },
  { id: 1, color: '#eab308', isStripe: false, label: '1' },
  { id: 2, color: '#1d4ed8', isStripe: false, label: '2' },
  { id: 3, color: '#dc2626', isStripe: false, label: '3' },
  { id: 4, color: '#7e22ce', isStripe: false, label: '4' },
  { id: 5, color: '#ea580c', isStripe: false, label: '5' },
  { id: 6, color: '#15803d', isStripe: false, label: '6' },
  { id: 7, color: '#7f1d1d', isStripe: false, label: '7' },
  { id: 8, color: '#111827', isStripe: false, label: '8' },
  { id: 9, color: '#eab308', isStripe: true, label: '9' },
  { id: 10, color: '#1d4ed8', isStripe: true, label: '10' },
  { id: 11, color: '#dc2626', isStripe: true, label: '11' },
  { id: 12, color: '#7e22ce', isStripe: true, label: '12' },
  { id: 13, color: '#ea580c', isStripe: true, label: '13' },
  { id: 14, color: '#15803d', isStripe: true, label: '14' },
  { id: 15, color: '#7f1d1d', isStripe: true, label: '15' },
];

export function getBallGroup(id: number): PoolGroup | 'eight' | 'cue' {
  if (id === 0) return 'cue';
  if (id === 8) return 'eight';
  return id < 8 ? 'solids' : 'stripes';
}

/**
 * Generates exact 15-ball regulation American 8-Ball triangle positions + cue ball head spot.
 * Ensures the 8-ball sits in the center of row 3 and the two back corners are opposite groups.
 */
export function buildRegulationRack(
  radius: number,
  apexZ = -3.4,
  cueZ = 4.4
): Array<{ id: number; x: number; z: number }> {
  const spacing = radius * 2.04;
  const rowStep = spacing * Math.sqrt(3) * 0.5;

  // Deterministic valid layout: 8-ball at slot 4 (row 2 center), corners 10 (solid) & 14 (stripe)
  const order = [
    1,
    9, 2,
    3, 8, 10,
    11, 4, 12, 5,
    6, 13, 7, 14, 15,
  ];
  const rack: Array<{ id: number; x: number; z: number }> = [{ id: 0, x: 0, z: cueZ }];
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    const z = apexZ - row * rowStep;
    const xStart = -(row * spacing) / 2;
    for (let col = 0; col <= row; col++) {
      rack.push({ id: order[idx++], x: xStart + col * spacing, z });
    }
  }
  return rack;
}

export interface ShotEvaluation {
  winner: 'player' | 'ai' | null;
  foul: boolean;
  keepTurn: boolean;
  reason: string;
  newPlayerGroup: PoolGroup | null;
}

/**
 * Applies official American 8-Ball Pool rules after all balls come to rest from a shot.
 */
export function evaluatePoolShot(params: {
  shooter: 'player' | 'ai';
  pocketedIds: number[];
  remainingIds: number[]; // still on table (excluding pocketed)
  playerGroup: PoolGroup | null;
}): ShotEvaluation {
  const { shooter, pocketedIds, remainingIds } = params;
  let playerGroup = params.playerGroup;
  const opp = shooter === 'player' ? 'ai' : 'player';
  const scratched = pocketedIds.includes(0);
  const eightSunk = pocketedIds.includes(8);
  const shooterGroup: PoolGroup | null =
    playerGroup === null ? null : shooter === 'player' ? playerGroup : playerGroup === 'solids' ? 'stripes' : 'solids';

  if (eightSunk) {
    if (scratched) {
      return {
        winner: opp,
        foul: true,
        keepTurn: false,
        reason: shooter === 'player' ? 'Noire + blanche empochées : faute !' : "L'IA empoche la blanche avec la noire !",
        newPlayerGroup: playerGroup,
      };
    }
    if (!shooterGroup) {
      return {
        winner: opp,
        foul: true,
        keepTurn: false,
        reason: 'Noire empochée avant le choix de groupe !',
        newPlayerGroup: playerGroup,
      };
    }
    const stillOwn = remainingIds.filter((id) => getBallGroup(id) === shooterGroup).length;
    if (stillOwn > 0) {
      return {
        winner: opp,
        foul: true,
        keepTurn: false,
        reason: shooter === 'player' ? 'Noire empochée trop tôt !' : "L'IA empoche la noire trop tôt !",
        newPlayerGroup: playerGroup,
      };
    }
    return {
      winner: shooter,
      foul: false,
      keepTurn: false,
      reason: shooter === 'player' ? 'Boule 8 empochée : VICTOIRE !' : "L'IA empoche la 8 et remporte la manche.",
      newPlayerGroup: playerGroup,
    };
  }

  const objectPotted = pocketedIds.filter((id) => id !== 0 && id !== 8);
  let madeOwn = false;

  if (objectPotted.length > 0) {
    if (!playerGroup && !scratched) {
      const firstGrp = getBallGroup(objectPotted[0]);
      if (firstGrp === 'solids' || firstGrp === 'stripes') {
        playerGroup = shooter === 'player' ? firstGrp : firstGrp === 'solids' ? 'stripes' : 'solids';
        madeOwn = true;
      }
    } else if (shooterGroup) {
      madeOwn = objectPotted.some((id) => getBallGroup(id) === shooterGroup);
    }
  }

  if (scratched) {
    return {
      winner: null,
      foul: true,
      keepTurn: false,
      reason: shooter === 'player' ? 'Blanche empochée : faute !' : "Faute de l'IA (blanche empochée).",
      newPlayerGroup: playerGroup,
    };
  }

  if (madeOwn) {
    const grpTxt =
      playerGroup === null
        ? ''
        : shooter === 'player'
          ? playerGroup === 'solids'
            ? ' (Pleines)'
            : ' (Rayées)'
          : '';
    return {
      winner: null,
      foul: false,
      keepTurn: true,
      reason: shooter === 'player' ? `Super coup${grpTxt} ! Vous rejouez.` : "L'IA continue sa série.",
      newPlayerGroup: playerGroup,
    };
  }

  return {
    winner: null,
    foul: false,
    keepTurn: false,
    reason: shooter === 'player' ? "Au tour de l'IA" : 'À vous de jouer',
    newPlayerGroup: playerGroup,
  };
}
