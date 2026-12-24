import { BoosterKind, GalaxyLang, SpaceObjectKind, SpecialKind } from './types';

export interface GalaxyStrings {
  title: string;
  slogan: string;
  play: string;
  continueRun: string;
  map: string;
  missions: string;
  chests: string;
  powers: string;
  trophies: string;
  leaderboard: string;
  events: string;
  settings: string;
  exitToBuzz: string;
  fullscreen: string;
  exitFullscreen: string;
  galaxyLabel: string;
  levelLabel: string;
  sectorLabel: string;
  ofLevels: string;
  moves: string;
  time: string;
  score: string;
  target: string;
  boss: string;
  bossHp: string;
  combo: string;
  objectives: string;
  hint: string;
  shuffle: string;
  pause: string;
  resume: string;
  restart: string;
  backToHub: string;
  backToMap: string;
  victoryTitle: string;
  defeatTitle: string;
  nextLevel: string;
  nextGalaxy: string;
  traveling: string;
  travelTo: string;
  locked: string;
  unlocked: string;
  completed: string;
  stars: string;
  dust: string;
  claim: string;
  claimed: string;
  openChest: string;
  chestReward: string;
  noChests: string;
  noMissions: string;
  playerAlias: string;
  quality: string;
  qualityAuto: string;
  qualityHigh: string;
  qualityMedium: string;
  qualityLow: string;
  music: string;
  sfx: string;
  language: string;
  resetData: string;
  selectBoosterTip: string;
  cancel: string;
  close: string;
  pageLabel: string;
  jumpToLevel: string;
  go: string;
  bossBadge: string;
  timedBadge: string;
  eventTitle: string;
  eventDesc: string;
  rank: string;
  you: string;
  emptyBoard: string;
  shuffling: string;
  objScore: string;
  objCollect: string;
  objObstacles: string;
  objBoss: string;
  objTimed: string;
  controlsHint: string;
  specials: Record<SpecialKind, string>;
  objects: Record<SpaceObjectKind, string>;
  boosters: Record<BoosterKind, { name: string; desc: string }>;
  missionTitles: Record<string, string>;
  trophiesList: Record<string, { name: string; desc: string }>;
}

export const GALAXY_I18N: Record<GalaxyLang, GalaxyStrings> = {
  fr: {
    title: 'BUZZ GALAXY CRUSH',
    slogan: 'Fusionne les étoiles. Déchaîne les galaxies. Conquiers l’infini.',
    play: 'Jouer',
    continueRun: 'Continuer',
    map: 'Carte 50 galaxies',
    missions: 'Missions',
    chests: 'Coffres',
    powers: 'Pouvoirs',
    trophies: 'Trophées',
    leaderboard: 'Classement',
    events: 'Événements',
    settings: 'Réglages',
    exitToBuzz: 'BUZZ Gaming',
    fullscreen: 'Plein écran',
    exitFullscreen: 'Quitter plein écran',
    galaxyLabel: 'Galaxie',
    levelLabel: 'Niveau',
    sectorLabel: 'Secteur',
    ofLevels: '100 000 niveaux',
    moves: 'Coups',
    time: 'Temps',
    score: 'Score',
    target: 'Objectif',
    boss: 'Boss galactique',
    bossHp: 'PV Boss',
    combo: 'Combo',
    objectives: 'Objectifs',
    hint: 'Indice',
    shuffle: 'Mélanger',
    pause: 'Pause',
    resume: 'Reprendre',
    restart: 'Recommencer',
    backToHub: 'Accueil 3D',
    backToMap: 'Carte spatiale',
    victoryTitle: 'Victoire cosmique !',
    defeatTitle: 'Énergie épuisée',
    nextLevel: 'Niveau suivant',
    nextGalaxy: 'Galaxie suivante',
    traveling: 'Saut hyperespace…',
    travelTo: 'Voyager vers',
    locked: 'Verrouillée',
    unlocked: 'Ouverte',
    completed: 'Conquise',
    stars: 'Étoiles',
    dust: 'Poussière',
    claim: 'Réclamer',
    claimed: 'Réclamé',
    openChest: 'Ouvrir le coffre',
    chestReward: 'Récompenses obtenues',
    noChests: 'Gagnez des niveaux et des boss pour obtenir des coffres cosmiques.',
    noMissions: 'Missions du jour terminées.',
    playerAlias: 'Pseudo joueur',
    quality: 'Qualité 3D',
    qualityAuto: 'Auto',
    qualityHigh: 'Haute',
    qualityMedium: 'Équilibrée',
    qualityLow: 'Fluide',
    music: 'Musique spatiale',
    sfx: 'Effets sonores',
    language: 'Langue',
    resetData: 'Réinitialiser la sauvegarde',
    selectBoosterTip: 'Cliquez sur une case du plateau pour activer ce pouvoir.',
    cancel: 'Annuler',
    close: 'Fermer',
    pageLabel: 'Page',
    jumpToLevel: 'Aller au niveau',
    go: 'OK',
    bossBadge: 'BOSS',
    timedBadge: 'CHRONO',
    eventTitle: 'Tournoi des Supernovas',
    eventDesc: 'Cumulez le plus de points aujourd’hui à travers les 50 galaxies pour remporter des coffres Nébuleuse.',
    rank: 'Rang',
    you: 'Vous',
    emptyBoard: 'Aucun coup possible — Vortex de mélange…',
    shuffling: 'Mélange stellaire',
    objScore: 'Score cible',
    objCollect: 'Collecter',
    objObstacles: 'Briser obstacles',
    objBoss: 'Vaincre le Boss',
    objTimed: 'Défi chrono',
    controlsHint: 'Cliquez ou glissez deux objets adjacents pour les fusionner.',
    specials: {
      none: '',
      beam_h: 'Rayon électrique H',
      beam_v: 'Rayon électrique V',
      satellite: 'Satellite destructeur',
      supernova: 'Supernova',
      cosmic_blast: 'Explosion cosmique',
      multi_lightning: 'Éclair multidirectionnel',
      black_hole: 'Trou noir',
      galactic_phenomenon: 'Phénomène galactique',
    },
    objects: {
      planet: 'Planète',
      sun: 'Soleil',
      moon: 'Lune',
      star: 'Étoile',
      cosmic_crystal: 'Cristal cosmique',
      meteorite: 'Météorite',
      comet: 'Comète',
      satellite: 'Satellite',
      energy_sphere: 'Sphère énergétique',
      dark_matter: 'Matière noire',
      mini_galaxy: 'Mini-galaxie',
      black_hole: 'Trou noir',
    },
    boosters: {
      hammer: { name: 'Marteau Météorite', desc: 'Détruit un objet ou un obstacle.' },
      beam_cross: { name: 'Croix Électrique', desc: 'Foudroie la ligne et la colonne.' },
      nova_bomb: { name: 'Bombe Nova', desc: 'Explosion cosmique 3×3.' },
      shuffle_vortex: { name: 'Vortex Mélange', desc: 'Réorganise tout le plateau.' },
      black_hole_orb: { name: 'Orbe Trou Noir', desc: 'Aspire un type d’objet entier.' },
    },
    missionTitles: {
      m_levels: 'Réussir {n} niveaux',
      m_combos: 'Réaliser {n} combos ×2+',
      m_specials: 'Créer {n} objets spéciaux',
      m_score: 'Atteindre {n} points cumulés',
      m_obstacles: 'Détruire {n} obstacles cosmiques',
      m_boss: 'Vaincre {n} boss galactique',
    },
    trophiesList: {
      first_star: { name: 'Première Étincelle', desc: 'Remporter votre premier niveau.' },
      combo_5: { name: 'Orage Électrique', desc: 'Enchaîner un combo ×5.' },
      special_15: { name: 'Architecte Stellaire', desc: 'Créer 15 objets spéciaux.' },
      boss_1: { name: 'Chasseur de Titans', desc: 'Vaincre un boss galactique.' },
      levels_25: { name: 'Explorateur Orbital', desc: 'Compléter 25 niveaux.' },
      levels_100: { name: 'Maître des Constellations', desc: 'Compléter 100 niveaux.' },
      galaxy_5: { name: 'Voyageur Intergalactique', desc: 'Débloquer 5 galaxies.' },
      dust_5000: { name: 'Collecteur Cosmique', desc: 'Accumuler 5 000 poussières.' },
      boss_10: { name: 'Fléau du Néant', desc: 'Vaincre 10 boss galactiques.' },
      combo_8: { name: 'Singularité Absolue', desc: 'Déclencher un combo ×8.' },
    },
  },
  en: {
    title: 'BUZZ GALAXY CRUSH',
    slogan: 'Merge the stars. Unleash galaxies. Conquer infinity.',
    play: 'Play',
    continueRun: 'Continue',
    map: '50-Galaxy Map',
    missions: 'Missions',
    chests: 'Chests',
    powers: 'Powers',
    trophies: 'Trophies',
    leaderboard: 'Leaderboard',
    events: 'Events',
    settings: 'Settings',
    exitToBuzz: 'BUZZ Gaming',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    galaxyLabel: 'Galaxy',
    levelLabel: 'Level',
    sectorLabel: 'Sector',
    ofLevels: '100,000 levels',
    moves: 'Moves',
    time: 'Time',
    score: 'Score',
    target: 'Target',
    boss: 'Galactic Boss',
    bossHp: 'Boss HP',
    combo: 'Combo',
    objectives: 'Objectives',
    hint: 'Hint',
    shuffle: 'Shuffle',
    pause: 'Pause',
    resume: 'Resume',
    restart: 'Restart',
    backToHub: '3D Hub',
    backToMap: 'Space Map',
    victoryTitle: 'Cosmic Victory!',
    defeatTitle: 'Energy Depleted',
    nextLevel: 'Next Level',
    nextGalaxy: 'Next Galaxy',
    traveling: 'Hyperspace jump…',
    travelTo: 'Warp to',
    locked: 'Locked',
    unlocked: 'Unlocked',
    completed: 'Conquered',
    stars: 'Stars',
    dust: 'Dust',
    claim: 'Claim',
    claimed: 'Claimed',
    openChest: 'Open Chest',
    chestReward: 'Rewards Claimed',
    noChests: 'Win levels and defeat bosses to earn cosmic chests.',
    noMissions: 'Daily missions completed.',
    playerAlias: 'Player alias',
    quality: '3D Quality',
    qualityAuto: 'Auto',
    qualityHigh: 'High',
    qualityMedium: 'Balanced',
    qualityLow: 'Smooth',
    music: 'Space music',
    sfx: 'Sound effects',
    language: 'Language',
    resetData: 'Reset save data',
    selectBoosterTip: 'Click any tile on the board to unleash this power.',
    cancel: 'Cancel',
    close: 'Close',
    pageLabel: 'Page',
    jumpToLevel: 'Jump to level',
    go: 'Go',
    bossBadge: 'BOSS',
    timedBadge: 'TIMED',
    eventTitle: 'Supernova Tournament',
    eventDesc: 'Rack up the highest score today across all 50 galaxies to earn Nebula chests.',
    rank: 'Rank',
    you: 'You',
    emptyBoard: 'No moves left — Vortex shuffle…',
    shuffling: 'Stellar shuffle',
    objScore: 'Target score',
    objCollect: 'Collect',
    objObstacles: 'Break obstacles',
    objBoss: 'Defeat Boss',
    objTimed: 'Timed run',
    controlsHint: 'Click or swipe two adjacent objects to merge them.',
    specials: {
      none: '',
      beam_h: 'Electric Beam H',
      beam_v: 'Electric Beam V',
      satellite: 'Destructor Satellite',
      supernova: 'Supernova',
      cosmic_blast: 'Cosmic Blast',
      multi_lightning: 'Multi-Lightning',
      black_hole: 'Black Hole',
      galactic_phenomenon: 'Galactic Phenomenon',
    },
    objects: {
      planet: 'Planet',
      sun: 'Sun',
      moon: 'Moon',
      star: 'Star',
      cosmic_crystal: 'Cosmic Crystal',
      meteorite: 'Meteorite',
      comet: 'Comet',
      satellite: 'Satellite',
      energy_sphere: 'Energy Sphere',
      dark_matter: 'Dark Matter',
      mini_galaxy: 'Mini Galaxy',
      black_hole: 'Black Hole',
    },
    boosters: {
      hammer: { name: 'Meteor Hammer', desc: 'Shatters a single tile or obstacle.' },
      beam_cross: { name: 'Electric Cross', desc: 'Blasts full row and column.' },
      nova_bomb: { name: 'Nova Bomb', desc: '3×3 cosmic detonation.' },
      shuffle_vortex: { name: 'Vortex Shuffle', desc: 'Rearranges every tile on board.' },
      black_hole_orb: { name: 'Black Hole Orb', desc: 'Pulls an entire object type.' },
    },
    missionTitles: {
      m_levels: 'Clear {n} levels',
      m_combos: 'Trigger {n} combos ×2+',
      m_specials: 'Forge {n} special objects',
      m_score: 'Earn {n} total points',
      m_obstacles: 'Break {n} cosmic obstacles',
      m_boss: 'Defeat {n} galactic boss',
    },
    trophiesList: {
      first_star: { name: 'First Spark', desc: 'Win your very first level.' },
      combo_5: { name: 'Electric Storm', desc: 'Chain a ×5 combo.' },
      special_15: { name: 'Stellar Architect', desc: 'Create 15 special objects.' },
      boss_1: { name: 'Titan Hunter', desc: 'Defeat a galactic boss.' },
      levels_25: { name: 'Orbital Explorer', desc: 'Complete 25 levels.' },
      levels_100: { name: 'Constellation Master', desc: 'Complete 100 levels.' },
      galaxy_5: { name: 'Intergalactic Traveler', desc: 'Unlock 5 galaxies.' },
      dust_5000: { name: 'Cosmic Collector', desc: 'Gather 5,000 dust.' },
      boss_10: { name: 'Bane of the Void', desc: 'Defeat 10 galactic bosses.' },
      combo_8: { name: 'Absolute Singularity', desc: 'Unleash an ×8 combo.' },
    },
  },
  es: {
    title: 'BUZZ GALAXY CRUSH',
    slogan: 'Fusiona las estrellas. Desata las galaxias. Conquista el infinito.',
    play: 'Jugar',
    continueRun: 'Continuar',
    map: 'Mapa 50 galaxias',
    missions: 'Misiones',
    chests: 'Cofres',
    powers: 'Poderes',
    trophies: 'Trofeos',
    leaderboard: 'Clasificación',
    events: 'Eventos',
    settings: 'Ajustes',
    exitToBuzz: 'BUZZ Gaming',
    fullscreen: 'Pantalla completa',
    exitFullscreen: 'Salir de pantalla completa',
    galaxyLabel: 'Galaxia',
    levelLabel: 'Nivel',
    sectorLabel: 'Sector',
    ofLevels: '100 000 niveles',
    moves: 'Movimientos',
    time: 'Tiempo',
    score: 'Puntos',
    target: 'Objetivo',
    boss: 'Jefe galáctico',
    bossHp: 'PV Jefe',
    combo: 'Combo',
    objectives: 'Objetivos',
    hint: 'Pista',
    shuffle: 'Mezclar',
    pause: 'Pausa',
    resume: 'Reanudar',
    restart: 'Reiniciar',
    backToHub: 'Inicio 3D',
    backToMap: 'Mapa espacial',
    victoryTitle: '¡Victoria cósmica!',
    defeatTitle: 'Energía agotada',
    nextLevel: 'Siguiente nivel',
    nextGalaxy: 'Siguiente galaxia',
    traveling: 'Salto hiperespacial…',
    travelTo: 'Viajar a',
    locked: 'Bloqueada',
    unlocked: 'Abierta',
    completed: 'Conquistada',
    stars: 'Estrellas',
    dust: 'Polvo',
    claim: 'Reclamar',
    claimed: 'Reclamado',
    openChest: 'Abrir cofre',
    chestReward: 'Recompensas obtenidas',
    noChests: 'Gana niveles y jefes para conseguir cofres cósmicos.',
    noMissions: 'Misiones diarias completadas.',
    playerAlias: 'Alias jugador',
    quality: 'Calidad 3D',
    qualityAuto: 'Auto',
    qualityHigh: 'Alta',
    qualityMedium: 'Equilibrada',
    qualityLow: 'Fluida',
    music: 'Música espacial',
    sfx: 'Efectos de sonido',
    language: 'Idioma',
    resetData: 'Reiniciar guardado',
    selectBoosterTip: 'Toca una casilla del tablero para activar este poder.',
    cancel: 'Cancelar',
    close: 'Cerrar',
    pageLabel: 'Página',
    jumpToLevel: 'Ir al nivel',
    go: 'Ir',
    bossBadge: 'JEFE',
    timedBadge: 'CRONO',
    eventTitle: 'Torneo de Supernovas',
    eventDesc: 'Acumula la mayor puntuación hoy en las 50 galaxias para ganar cofres Nebulosa.',
    rank: 'Rango',
    you: 'Tú',
    emptyBoard: 'Sin movimientos — Vórtice de mezcla…',
    shuffling: 'Mezcla estelar',
    objScore: 'Puntuación objetivo',
    objCollect: 'Recolectar',
    objObstacles: 'Romper obstáculos',
    objBoss: 'Derrotar al Jefe',
    objTimed: 'Desafío crono',
    controlsHint: 'Haz clic o desliza dos objetos adyacentes para fusionarlos.',
    specials: {
      none: '',
      beam_h: 'Rayo eléctrico H',
      beam_v: 'Rayo eléctrico V',
      satellite: 'Satélite destructor',
      supernova: 'Supernova',
      cosmic_blast: 'Explosión cósmica',
      multi_lightning: 'Rayo multidireccional',
      black_hole: 'Agujero negro',
      galactic_phenomenon: 'Fenómeno galáctico',
    },
    objects: {
      planet: 'Planeta',
      sun: 'Sol',
      moon: 'Luna',
      star: 'Estrella',
      cosmic_crystal: 'Cristal cósmico',
      meteorite: 'Meteorito',
      comet: 'Cometa',
      satellite: 'Satélite',
      energy_sphere: 'Esfera energética',
      dark_matter: 'Materia oscura',
      mini_galaxy: 'Mini-galaxia',
      black_hole: 'Agujero negro',
    },
    boosters: {
      hammer: { name: 'Martillo Meteorito', desc: 'Destruye un objeto u obstáculo.' },
      beam_cross: { name: 'Cruz Eléctrica', desc: 'Fulmina la fila y la columna.' },
      nova_bomb: { name: 'Bomba Nova', desc: 'Explosión cósmica 3×3.' },
      shuffle_vortex: { name: 'Vórtice Mezcla', desc: 'Reorganiza todo el tablero.' },
      black_hole_orb: { name: 'Orbe Agujero Negro', desc: 'Absorbe todo un tipo de objeto.' },
    },
    missionTitles: {
      m_levels: 'Superar {n} niveles',
      m_combos: 'Hacer {n} combos ×2+',
      m_specials: 'Crear {n} objetos especiales',
      m_score: 'Sumar {n} puntos totales',
      m_obstacles: 'Romper {n} obstáculos cósmicos',
      m_boss: 'Derrotar {n} jefe galáctico',
    },
    trophiesList: {
      first_star: { name: 'Primera Chispa', desc: 'Gana tu primer nivel.' },
      combo_5: { name: 'Tormenta Eléctrica', desc: 'Consigue un combo ×5.' },
      special_15: { name: 'Arquitecto Estelar', desc: 'Crea 15 objetos especiales.' },
      boss_1: { name: 'Cazador de Titanes', desc: 'Derrota a un jefe galáctico.' },
      levels_25: { name: 'Explorador Orbital', desc: 'Completa 25 niveles.' },
      levels_100: { name: 'Maestro de Constelaciones', desc: 'Completa 100 niveles.' },
      galaxy_5: { name: 'Viajero Intergaláctico', desc: 'Desbloquea 5 galaxias.' },
      dust_5000: { name: 'Coleccionista Cósmico', desc: 'Reúne 5 000 de polvo.' },
      boss_10: { name: 'Azote del Vacío', desc: 'Derrota a 10 jefes galácticos.' },
      combo_8: { name: 'Singularidad Absoluta', desc: 'Desata un combo ×8.' },
    },
  },
};
