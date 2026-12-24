import {
  CosmicPhenomenon,
  GalaxyDefinition,
  MechanicTwist,
  ObstacleKind,
  SpaceObjectKind,
} from './types';

interface GalaxySeedSpec {
  slug: string;
  fr: string;
  en: string;
  es: string;
  tagFr: string;
  tagEn: string;
  tagEs: string;
  primary: string;
  secondary: string;
  accent: string;
  nebulaA: string;
  nebulaB: string;
  bgHex: string;
  frameHex: string;
  objects: SpaceObjectKind[];
  phenomenon: CosmicPhenomenon;
  obstacle: Exclude<ObstacleKind, 'none'>;
  mechanic: MechanicTwist;
  bossArchetype: GalaxyDefinition['bossArchetype'];
  bossFr: string;
  bossEn: string;
  bossEs: string;
  mood: GalaxyDefinition['musicMood'];
  rootHz: number;
}

const RAW_GALAXIES: GalaxySeedSpec[] = [
  // Sector 1 (1–10) — Aube Stellaire / Stellar Dawn
  {
    slug: 'crystal',
    fr: 'Cristal Cosmique', en: 'Cosmic Crystal', es: 'Cristal Cósmico',
    tagFr: 'Prismes glacés et reflets stellaires', tagEn: 'Icy prisms and stellar reflections', tagEs: 'Prismas helados y reflejos estelares',
    primary: '#38bdf8', secondary: '#a78bfa', accent: '#f472b6', nebulaA: '#1d4ed8', nebulaB: '#7c3aed', bgHex: '#060c1f', frameHex: '#1b315e',
    objects: ['cosmic_crystal', 'star', 'moon', 'planet', 'comet', 'energy_sphere'],
    phenomenon: 'prism_drift', obstacle: 'ice', mechanic: 'standard',
    bossArchetype: 'prism_empress', bossFr: 'Impératrice de Quartz', bossEn: 'Quartz Empress', bossEs: 'Emperatriz de Cuarzo', mood: 'serene', rootHz: 220,
  },
  {
    slug: 'electric',
    fr: 'Galaxie Électrique', en: 'Electric Galaxy', es: 'Galaxia Eléctrica',
    tagFr: 'Arcs haute tension et satellites actifs', tagEn: 'High-voltage arcs and active satellites', tagEs: 'Arcos de alta tensión y satélites activos',
    primary: '#00c2ff', secondary: '#2563eb', accent: '#facc15', nebulaA: '#0284c7', nebulaB: '#1d4ed8', bgHex: '#040a1a', frameHex: '#0e3468',
    objects: ['energy_sphere', 'satellite', 'star', 'comet', 'sun', 'cosmic_crystal'],
    phenomenon: 'electric_arc', obstacle: 'plasma_lock', mechanic: 'double_charge',
    bossArchetype: 'storm_archon', bossFr: 'Archonte Foudroyant', bossEn: 'Thunder Archon', bossEs: 'Arconte Fulminante', mood: 'electric', rootHz: 246.9,
  },
  {
    slug: 'golden_stars',
    fr: 'Étoiles Dorées', en: 'Golden Stars', es: 'Estrellas Doradas',
    tagFr: 'Amas solaires en fusion constante', tagEn: 'Solar clusters in radiant fusion', tagEs: 'Cúmulos solares en fusión radiante',
    primary: '#facc15', secondary: '#f97316', accent: '#fef08a', nebulaA: '#b45309', nebulaB: '#d97706', bgHex: '#140b05', frameHex: '#4f2c11',
    objects: ['star', 'sun', 'planet', 'comet', 'energy_sphere', 'mini_galaxy'],
    phenomenon: 'solar_flare', obstacle: 'shield', mechanic: 'chain_amp',
    bossArchetype: 'solar_titan', bossFr: 'Titan d’Or Solaire', bossEn: 'Golden Solar Titan', bossEs: 'Titán Solar Dorado', mood: 'radiant', rootHz: 261.6,
  },
  {
    slug: 'black_holes',
    fr: 'Trous Noirs', en: 'Black Holes', es: 'Agujeros Negros',
    tagFr: 'Singularités et courbure gravitationnelle', tagEn: 'Singularities and gravity bending', tagEs: 'Singularidades y curvatura gravitacional',
    primary: '#a855f7', secondary: '#f97316', accent: '#38bdf8', nebulaA: '#3b0764', nebulaB: '#7c2d12', bgHex: '#06030e', frameHex: '#2f164a',
    objects: ['black_hole', 'dark_matter', 'star', 'mini_galaxy', 'cosmic_crystal', 'comet'],
    phenomenon: 'gravity_lens', obstacle: 'dark_matter', mechanic: 'gravity_boost',
    bossArchetype: 'singularity', bossFr: 'Dévoreur d’Horizon', bossEn: 'Horizon Devourer', bossEs: 'Devorador de Horizontes', mood: 'mystery', rootHz: 196,
  },
  {
    slug: 'frozen_planets',
    fr: 'Planètes Glacées', en: 'Frozen Planets', es: 'Planetas Helados',
    tagFr: 'Cryosphères, comètes et aurores polaires', tagEn: 'Cryospheres, comets and polar auroras', tagEs: 'Criosferas, cometas y auroras polares',
    primary: '#7dd3fc', secondary: '#2dd4bf', accent: '#e0f2fe', nebulaA: '#0369a1', nebulaB: '#0f766e', bgHex: '#05111b', frameHex: '#153a50',
    objects: ['planet', 'moon', 'comet', 'cosmic_crystal', 'star', 'satellite'],
    phenomenon: 'aurora_storm', obstacle: 'ice', mechanic: 'standard',
    bossArchetype: 'frost_leviathan', bossFr: 'Léviathan Boréal', bossEn: 'Boreal Leviathan', bossEs: 'Leviatán Boreal', mood: 'serene', rootHz: 233.1,
  },
  {
    slug: 'supernovas',
    fr: 'Supernovas', en: 'Supernovas', es: 'Supernovas',
    tagFr: 'Explosions d’étoiles massives', tagEn: 'Massive stellar detonations', tagEs: 'Detonaciones estelares masivas',
    primary: '#fb7185', secondary: '#f59e0b', accent: '#fef08a', nebulaA: '#9f1239', nebulaB: '#c2410c', bgHex: '#16060b', frameHex: '#4f1826',
    objects: ['sun', 'star', 'meteorite', 'energy_sphere', 'comet', 'mini_galaxy'],
    phenomenon: 'solar_flare', obstacle: 'shield', mechanic: 'chain_amp',
    bossArchetype: 'solar_titan', bossFr: 'Cœur de Supernova', bossEn: 'Supernova Core', bossEs: 'Núcleo de Supernova', mood: 'epic', rootHz: 293.7,
  },
  {
    slug: 'meteorites',
    fr: 'Météorites', en: 'Meteorites', es: 'Meteoritos',
    tagFr: 'Pluies de roches incandescentes', tagEn: 'Showers of glowing cosmic rock', tagEs: 'Lluvias de rocas incandescentes',
    primary: '#fb923c', secondary: '#94a3b8', accent: '#fde047', nebulaA: '#7c2d12', nebulaB: '#334155', bgHex: '#100a08', frameHex: '#3e2920',
    objects: ['meteorite', 'planet', 'moon', 'comet', 'star', 'satellite'],
    phenomenon: 'meteor_shower', obstacle: 'shield', mechanic: 'gravity_boost',
    bossArchetype: 'solar_titan', bossFr: 'Astéroïde Alpha', bossEn: 'Alpha Asteroid', bossEs: 'Asteroide Alfa', mood: 'epic', rootHz: 207.7,
  },
  {
    slug: 'nebulae',
    fr: 'Nébuleuses', en: 'Nebulae', es: 'Nebulosas',
    tagFr: 'Nuages ionisés multicolores', tagEn: 'Multicolored ionized clouds', tagEs: 'Nubes ionizadas multicolores',
    primary: '#ec4899', secondary: '#38bdf8', accent: '#a855f7', nebulaA: '#831843', nebulaB: '#1e3a8a', bgHex: '#0b0618', frameHex: '#3a1a4e',
    objects: ['mini_galaxy', 'cosmic_crystal', 'energy_sphere', 'star', 'planet', 'comet'],
    phenomenon: 'nebula_bloom', obstacle: 'ice', mechanic: 'double_charge',
    bossArchetype: 'prism_empress', bossFr: 'Souveraine Voile', bossEn: 'Veil Sovereign', bossEs: 'Soberana del Velo', mood: 'serene', rootHz: 277.2,
  },
  {
    slug: 'antimatter',
    fr: 'Antimatière', en: 'Antimatter', es: 'Antimateria',
    tagFr: 'Ruptures énergétiques inversées', tagEn: 'Inverted energy rifts', tagEs: 'Grietas energéticas invertidas',
    primary: '#2dd4bf', secondary: '#e11d48', accent: '#f0f9ff', nebulaA: '#115e59', nebulaB: '#881337', bgHex: '#050c0f', frameHex: '#133a3d',
    objects: ['dark_matter', 'energy_sphere', 'black_hole', 'cosmic_crystal', 'star', 'satellite'],
    phenomenon: 'antimatter_rift', obstacle: 'plasma_lock', mechanic: 'portal_warp',
    bossArchetype: 'void_sovereign', bossFr: 'Spectre Anti-Phase', bossEn: 'Anti-Phase Wraith', bossEs: 'Espectro Antifase', mood: 'mystery', rootHz: 220,
  },
  {
    slug: 'blue_suns',
    fr: 'Soleils Bleus', en: 'Blue Suns', es: 'Soles Azules',
    tagFr: 'Étoiles hypergéantes azur', tagEn: 'Azure hypergiant stars', tagEs: 'Estrellas hipergigantes azur',
    primary: '#60a5fa', secondary: '#06b6d4', accent: '#e0f2fe', nebulaA: '#1e40af', nebulaB: '#0e7490', bgHex: '#040a1d', frameHex: '#152e60',
    objects: ['sun', 'energy_sphere', 'star', 'planet', 'comet', 'mini_galaxy'],
    phenomenon: 'electric_arc', obstacle: 'shield', mechanic: 'chain_amp',
    bossArchetype: 'storm_archon', bossFr: 'Régent Sirian', bossEn: 'Sirian Regent', bossEs: 'Regente Siriano', mood: 'radiant', rootHz: 293.7,
  },

  // Sector 2 (11–20) — Frontières Ionisées / Ionized Frontiers
  {
    slug: 'cosmic_storms',
    fr: 'Tempêtes Cosmiques', en: 'Cosmic Storms', es: 'Tormentas Cósmicas',
    tagFr: 'Foudre ionique en chaîne', tagEn: 'Chained ionic lightning', tagEs: 'Rayos iónicos en cadena',
    primary: '#38bdf8', secondary: '#facc15', accent: '#818cf8', nebulaA: '#1d4ed8', nebulaB: '#4338ca', bgHex: '#050819', frameHex: '#1b265c',
    objects: ['energy_sphere', 'satellite', 'comet', 'meteorite', 'star', 'sun'],
    phenomenon: 'electric_arc', obstacle: 'plasma_lock', mechanic: 'double_charge',
    bossArchetype: 'storm_archon', bossFr: 'Seigneur Maelström', bossEn: 'Maelstrom Lord', bossEs: 'Señor Maelstrom', mood: 'electric', rootHz: 261.6,
  },
  {
    slug: 'dark_matter',
    fr: 'Matière Noire', en: 'Dark Matter', es: 'Materia Oscura',
    tagFr: 'Éclats d’obsidienne gravitationnelle', tagEn: 'Gravitational obsidian shards', tagEs: 'Fragmentos de obsidiana gravitacional',
    primary: '#8b5cf6', secondary: '#312e81', accent: '#c084fc', nebulaA: '#1e1b4b', nebulaB: '#4c1d95', bgHex: '#04030c', frameHex: '#211844',
    objects: ['dark_matter', 'black_hole', 'mini_galaxy', 'moon', 'cosmic_crystal', 'meteorite'],
    phenomenon: 'void_pulse', obstacle: 'dark_matter', mechanic: 'dark_spread',
    bossArchetype: 'void_sovereign', bossFr: 'Roi d’Obsidienne', bossEn: 'Obsidian King', bossEs: 'Rey de Obsidiana', mood: 'mystery', rootHz: 185,
  },
  {
    slug: 'parallel_dims',
    fr: 'Dimensions Parallèles', en: 'Parallel Dimensions', es: 'Dimensiones Paralelas',
    tagFr: 'Portails miroirs et sauts quantiques', tagEn: 'Mirror portals and quantum hops', tagEs: 'Portales espejo y saltos cuánticos',
    primary: '#22d3ee', secondary: '#e879f9', accent: '#f8fafc', nebulaA: '#155e75', nebulaB: '#86198f', bgHex: '#06081a', frameHex: '#281f52',
    objects: ['mini_galaxy', 'cosmic_crystal', 'satellite', 'energy_sphere', 'star', 'black_hole'],
    phenomenon: 'prism_drift', obstacle: 'plasma_lock', mechanic: 'portal_warp',
    bossArchetype: 'prism_empress', bossFr: 'Oracle Duplice', bossEn: 'Twin Oracle', bossEs: 'Oráculo Gemelo', mood: 'mystery', rootHz: 246.9,
  },
  {
    slug: 'time_vortex',
    fr: 'Vortex Temporels', en: 'Time Vortices', es: 'Vórtices Temporales',
    tagFr: 'Horloges célestes et boucles d’éther', tagEn: 'Celestial clocks and ether loops', tagEs: 'Relojes celestes y bucles de éter',
    primary: '#fbbf24', secondary: '#14b8a6', accent: '#fef3c7', nebulaA: '#78350f', nebulaB: '#115e59', bgHex: '#0b0a08', frameHex: '#3c3119',
    objects: ['mini_galaxy', 'moon', 'star', 'satellite', 'comet', 'black_hole'],
    phenomenon: 'time_vortex', obstacle: 'plasma_lock', mechanic: 'time_bonus',
    bossArchetype: 'singularity', bossFr: 'Chronos Astral', bossEn: 'Astral Chronos', bossEs: 'Cronos Astral', mood: 'epic', rootHz: 220,
  },
  {
    slug: 'infinite_energy',
    fr: 'Énergie Infinie', en: 'Infinite Energy', es: 'Energía Infinita',
    tagFr: 'Flux pur sans limites', tagEn: 'Pure boundless energy flux', tagEs: 'Flujo puro sin límites',
    primary: '#34d399', secondary: '#00c2ff', accent: '#fef08a', nebulaA: '#065f46', nebulaB: '#0369a1', bgHex: '#03120e', frameHex: '#0c3e36',
    objects: ['energy_sphere', 'sun', 'star', 'mini_galaxy', 'cosmic_crystal', 'satellite'],
    phenomenon: 'aurora_storm', obstacle: 'plasma_lock', mechanic: 'double_charge',
    bossArchetype: 'storm_archon', bossFr: 'Cœur Infini', bossEn: 'Infinite Core', bossEs: 'Núcleo Infinito', mood: 'radiant', rootHz: 311.1,
  },
  {
    slug: 'crimson_nebula',
    fr: 'Nébuleuse Écarlate', en: 'Crimson Nebula', es: 'Nebulosa Escarlata',
    tagFr: 'Vagues plasma rubis', tagEn: 'Ruby plasma waves', tagEs: 'Ondas de plasma rubí',
    primary: '#f43f5e', secondary: '#c026d3', accent: '#fecdd3', nebulaA: '#881337', nebulaB: '#701a75', bgHex: '#15040a', frameHex: '#4b132a',
    objects: ['planet', 'sun', 'cosmic_crystal', 'comet', 'meteorite', 'star'],
    phenomenon: 'nebula_bloom', obstacle: 'shield', mechanic: 'chain_amp',
    bossArchetype: 'solar_titan', bossFr: 'Braise Éternelle', bossEn: 'Eternal Ember', bossEs: 'Brasa Eterna', mood: 'epic', rootHz: 233.1,
  },
  {
    slug: 'emerald_ring',
    fr: 'Anneau d’Émeraude', en: 'Emerald Ring', es: 'Anillo Esmeralda',
    tagFr: 'Ceintures de béryl orbital', tagEn: 'Orbital beryl belts', tagEs: 'Cinturones de berilo orbital',
    primary: '#10b981', secondary: '#2dd4bf', accent: '#a7f3d0', nebulaA: '#065f46', nebulaB: '#0f766e', bgHex: '#03110d', frameHex: '#124034',
    objects: ['planet', 'cosmic_crystal', 'moon', 'satellite', 'star', 'comet'],
    phenomenon: 'aurora_storm', obstacle: 'ice', mechanic: 'standard',
    bossArchetype: 'prism_empress', bossFr: 'Gardienne Jade', bossEn: 'Jade Warden', bossEs: 'Guardiana Jade', mood: 'serene', rootHz: 246.9,
  },
  {
    slug: 'silver_moons',
    fr: 'Lunes d’Argent', en: 'Silver Moons', es: 'Lunas de Plata',
    tagFr: 'Archipels lunaires silencieux', tagEn: 'Silent lunar archipelagos', tagEs: 'Archipiélagos lunares silenciosos',
    primary: '#cbd5e1', secondary: '#38bdf8', accent: '#f8fafc', nebulaA: '#334155', nebulaB: '#0c4a6e', bgHex: '#070c14', frameHex: '#253447',
    objects: ['moon', 'planet', 'meteorite', 'star', 'satellite', 'comet'],
    phenomenon: 'prism_drift', obstacle: 'ice', mechanic: 'gravity_boost',
    bossArchetype: 'frost_leviathan', bossFr: 'Séléné d’Acier', bossEn: 'Steel Selene', bossEs: 'Selene de Acero', mood: 'serene', rootHz: 196,
  },
  {
    slug: 'diamond_dust',
    fr: 'Poussière de Diamant', en: 'Diamond Dust', es: 'Polvo de Diamante',
    tagFr: 'Nuées cristallines étincelantes', tagEn: 'Sparkling crystal clouds', tagEs: 'Nubes cristalinas brillantes',
    primary: '#e0f2fe', secondary: '#818cf8', accent: '#f472b6', nebulaA: '#3730a3', nebulaB: '#075985', bgHex: '#080b18', frameHex: '#273158',
    objects: ['cosmic_crystal', 'star', 'moon', 'energy_sphere', 'comet', 'mini_galaxy'],
    phenomenon: 'prism_drift', obstacle: 'ice', mechanic: 'chain_amp',
    bossArchetype: 'prism_empress', bossFr: 'Reine Adamantine', bossEn: 'Adamant Queen', bossEs: 'Reina Adamantina', mood: 'radiant', rootHz: 329.6,
  },
  {
    slug: 'pulsar_choir',
    fr: 'Chœur des Pulsars', en: 'Pulsar Choir', es: 'Coro de Púlsares',
    tagFr: 'Balises rotatives cadencées', tagEn: 'Rhythmic rotating beacons', tagEs: 'Balizas rotativas rítmicas',
    primary: '#06b6d4', secondary: '#f472b6', accent: '#fef08a', nebulaA: '#164e63', nebulaB: '#831843', bgHex: '#050b16', frameHex: '#153a4d',
    objects: ['energy_sphere', 'sun', 'satellite', 'star', 'mini_galaxy', 'comet'],
    phenomenon: 'electric_arc', obstacle: 'plasma_lock', mechanic: 'double_charge',
    bossArchetype: 'storm_archon', bossFr: 'Cantor Neutron', bossEn: 'Neutron Cantor', bossEs: 'Cantor Neutrón', mood: 'electric', rootHz: 277.2,
  },

  // Sector 3 (21–30) — Abysses & Forges / Abysses & Forges
  {
    slug: 'obsidian_forge',
    fr: 'Forge d’Obsidienne', en: 'Obsidian Forge', es: 'Forja de Obsidiana',
    tagFr: 'Magma stellaire et basaltes noirs', tagEn: 'Stellar magma and dark basalt', tagEs: 'Magma estelar y basalto oscuro',
    primary: '#f97316', secondary: '#dc2626', accent: '#fde047', nebulaA: '#7c2d12', nebulaB: '#450a0a', bgHex: '#120605', frameHex: '#431d15',
    objects: ['meteorite', 'sun', 'planet', 'dark_matter', 'star', 'comet'],
    phenomenon: 'meteor_shower', obstacle: 'shield', mechanic: 'shield_regen',
    bossArchetype: 'solar_titan', bossFr: 'Colosse Igné', bossEn: 'Igneous Colossus', bossEs: 'Coloso Ígneo', mood: 'epic', rootHz: 196,
  },
  {
    slug: 'azure_comet',
    fr: 'Sillage de Comètes', en: 'Comet Wake', es: 'Estela de Cometas',
    tagFr: 'Pluies filantes à haute vitesse', tagEn: 'High-speed shooting rains', tagEs: 'Lluvias fugaces a gran velocidad',
    primary: '#38bdf8', secondary: '#6366f1', accent: '#ffffff', nebulaA: '#0369a1', nebulaB: '#312e81', bgHex: '#040919', frameHex: '#162d5a',
    objects: ['comet', 'star', 'moon', 'cosmic_crystal', 'satellite', 'planet'],
    phenomenon: 'meteor_shower', obstacle: 'ice', mechanic: 'time_bonus',
    bossArchetype: 'frost_leviathan', bossFr: 'Glisseur Boréal', bossEn: 'Boreal Glider', bossEs: 'Planeador Boreal', mood: 'electric', rootHz: 261.6,
  },
  {
    slug: 'amber_rings',
    fr: 'Anneaux d’Ambre', en: 'Amber Rings', es: 'Anillos de Ámbar',
    tagFr: 'Géantes gazeuses dorées', tagEn: 'Golden ringed gas giants', tagEs: 'Gigantes gaseosos dorados',
    primary: '#d97706', secondary: '#fbbf24', accent: '#fed7aa', nebulaA: '#78350f', nebulaB: '#9a3412', bgHex: '#120a04', frameHex: '#472b12',
    objects: ['planet', 'moon', 'sun', 'star', 'meteorite', 'mini_galaxy'],
    phenomenon: 'nebula_bloom', obstacle: 'shield', mechanic: 'standard',
    bossArchetype: 'solar_titan', bossFr: 'Saturne Souverain', bossEn: 'Sovereign Saturn', bossEs: 'Saturno Soberano', mood: 'radiant', rootHz: 220,
  },
  {
    slug: 'violet_rift',
    fr: 'Faille Violette', en: 'Violet Rift', es: 'Grieta Violeta',
    tagFr: 'Déchirure spatiale vibrante', tagEn: 'Vibrating spatial tear', tagEs: 'Desgarro espacial vibrante',
    primary: '#a855f7', secondary: '#ec4899', accent: '#e0e7ff', nebulaA: '#581c87', nebulaB: '#831843', bgHex: '#0a0415', frameHex: '#351754',
    objects: ['black_hole', 'mini_galaxy', 'cosmic_crystal', 'dark_matter', 'energy_sphere', 'star'],
    phenomenon: 'antimatter_rift', obstacle: 'dark_matter', mechanic: 'portal_warp',
    bossArchetype: 'void_sovereign', bossFr: 'Gardien de Faille', bossEn: 'Rift Keeper', bossEs: 'Guardián de la Grieta', mood: 'mystery', rootHz: 207.7,
  },
  {
    slug: 'cobalt_orbit',
    fr: 'Orbite de Cobalt', en: 'Cobalt Orbit', es: 'Órbita de Cobalto',
    tagFr: 'Constellations mécaniques précises', tagEn: 'Precision mechanical constellations', tagEs: 'Constelaciones mecánicas precisas',
    primary: '#2563eb', secondary: '#06b6d4', accent: '#93c5fd', nebulaA: '#1e3a8a', nebulaB: '#155e75', bgHex: '#040a18', frameHex: '#122c5c',
    objects: ['satellite', 'planet', 'energy_sphere', 'star', 'moon', 'comet'],
    phenomenon: 'electric_arc', obstacle: 'shield', mechanic: 'double_charge',
    bossArchetype: 'storm_archon', bossFr: 'Sentinel Orbital', bossEn: 'Orbital Sentinel', bossEs: 'Centinela Orbital', mood: 'electric', rootHz: 246.9,
  },
  {
    slug: 'quasar_abyss',
    fr: 'Abysse des Quasars', en: 'Quasar Abyss', es: 'Abismo de Cuásares',
    tagFr: 'Jets relativistes aveuglants', tagEn: 'Blinding relativistic jets', tagEs: 'Chorros relativistas deslumbrantes',
    primary: '#fb7185', secondary: '#38bdf8', accent: '#fef08a', nebulaA: '#9f1239', nebulaB: '#075985', bgHex: '#0a0514', frameHex: '#3c1b3b',
    objects: ['black_hole', 'sun', 'energy_sphere', 'mini_galaxy', 'star', 'dark_matter'],
    phenomenon: 'gravity_lens', obstacle: 'dark_matter', mechanic: 'chain_amp',
    bossArchetype: 'singularity', bossFr: 'Archon Quasar', bossEn: 'Quasar Archon', bossEs: 'Arconte Cuásar', mood: 'epic', rootHz: 293.7,
  },
  {
    slug: 'coral_nebula',
    fr: 'Nébuleuse Corail', en: 'Coral Nebula', es: 'Nebulosa Coral',
    tagFr: 'Récifs stellaires irisés', tagEn: 'Iridescent stellar reefs', tagEs: 'Arrecifes estelares iridiscentes',
    primary: '#fb7185', secondary: '#2dd4bf', accent: '#fde68a', nebulaA: '#9f1239', nebulaB: '#115e59', bgHex: '#100810', frameHex: '#432033',
    objects: ['planet', 'cosmic_crystal', 'star', 'moon', 'energy_sphere', 'mini_galaxy'],
    phenomenon: 'nebula_bloom', obstacle: 'ice', mechanic: 'standard',
    bossArchetype: 'prism_empress', bossFr: 'Sirène de Corail', bossEn: 'Coral Siren', bossEs: 'Sirena de Coral', mood: 'serene', rootHz: 261.6,
  },
  {
    slug: 'titanium_belt',
    fr: 'Ceinture de Titane', en: 'Titanium Belt', es: 'Cinturón de Titanio',
    tagFr: 'Météorites chromées et balises', tagEn: 'Chrome meteorites and beacons', tagEs: 'Meteoritos cromados y balizas',
    primary: '#94a3b8', secondary: '#00c2ff', accent: '#e2e8f0', nebulaA: '#1e293b', nebulaB: '#0c4a6e', bgHex: '#070b12', frameHex: '#273549',
    objects: ['meteorite', 'satellite', 'moon', 'planet', 'energy_sphere', 'star'],
    phenomenon: 'meteor_shower', obstacle: 'shield', mechanic: 'shield_regen',
    bossArchetype: 'storm_archon', bossFr: 'Bastion Titane', bossEn: 'Titanium Bastion', bossEs: 'Bastión Titanio', mood: 'electric', rootHz: 220,
  },
  {
    slug: 'jade_eclipse',
    fr: 'Éclipse de Jade', en: 'Jade Eclipse', es: 'Eclipse de Jade',
    tagFr: 'Couronnes vertes en ombre totale', tagEn: 'Green coronas in total shadow', tagEs: 'Coronas verdes en sombra total',
    primary: '#4ade80', secondary: '#0f766e', accent: '#bbf7d0', nebulaA: '#14532d', nebulaB: '#134e4a', bgHex: '#03100b', frameHex: '#143b2a',
    objects: ['sun', 'moon', 'planet', 'cosmic_crystal', 'dark_matter', 'star'],
    phenomenon: 'aurora_storm', obstacle: 'dark_matter', mechanic: 'gravity_boost',
    bossArchetype: 'void_sovereign', bossFr: 'Éclipse Vivante', bossEn: 'Living Eclipse', bossEs: 'Eclipse Viviente', mood: 'mystery', rootHz: 233.1,
  },
  {
    slug: 'prism_sanctum',
    fr: 'Sanctuaire Prismatique', en: 'Prismatic Sanctum', es: 'Santuario Prismático',
    tagFr: 'Arcs spectraux parfaits', tagEn: 'Perfect spectral arcs', tagEs: 'Arcos espectrales perfectos',
    primary: '#c084fc', secondary: '#38bdf8', accent: '#fbbf24', nebulaA: '#6b21a8', nebulaB: '#0369a1', bgHex: '#09061a', frameHex: '#2d2159',
    objects: ['cosmic_crystal', 'mini_galaxy', 'star', 'energy_sphere', 'sun', 'comet'],
    phenomenon: 'prism_drift', obstacle: 'plasma_lock', mechanic: 'portal_warp',
    bossArchetype: 'prism_empress', bossFr: 'Matriarche Irisée', bossEn: 'Iris Matriarch', bossEs: 'Matriarca Iridiscente', mood: 'radiant', rootHz: 329.6,
  },

  // Sector 4 (31–40) — Confins Éternels / Eternal Reaches
  {
    slug: 'plasma_ocean',
    fr: 'Océan de Plasma', en: 'Plasma Ocean', es: 'Océano de Plasma',
    tagFr: 'Marées d’ions turquoise', tagEn: 'Turquoise ion tides', tagEs: 'Mareas de iones turquesa',
    primary: '#2dd4bf', secondary: '#0284c7', accent: '#ccfbf1', nebulaA: '#0f766e', nebulaB: '#075985', bgHex: '#030f16', frameHex: '#0f3c4c',
    objects: ['energy_sphere', 'planet', 'comet', 'star', 'mini_galaxy', 'satellite'],
    phenomenon: 'electric_arc', obstacle: 'plasma_lock', mechanic: 'double_charge',
    bossArchetype: 'frost_leviathan', bossFr: 'Kraken Ionique', bossEn: 'Ionic Kraken', bossEs: 'Kraken Iónico', mood: 'electric', rootHz: 246.9,
  },
  {
    slug: 'star_nursery',
    fr: 'Pouponnière d’Étoiles', en: 'Star Nursery', es: 'Cuna de Estrellas',
    tagFr: 'Naissance continue de soleils', tagEn: 'Continuous birth of young suns', tagEs: 'Nacimiento continuo de soles',
    primary: '#fde047', secondary: '#f472b6', accent: '#bae6fd', nebulaA: '#a16207', nebulaB: '#9d174d', bgHex: '#130714', frameHex: '#462238',
    objects: ['star', 'sun', 'mini_galaxy', 'comet', 'cosmic_crystal', 'planet'],
    phenomenon: 'nebula_bloom', obstacle: 'ice', mechanic: 'chain_amp',
    bossArchetype: 'solar_titan', bossFr: 'Berceau Ardent', bossEn: 'Ardent Cradle', bossEs: 'Cuna Ardiente', mood: 'radiant', rootHz: 293.7,
  },
  {
    slug: 'iron_nebula',
    fr: 'Nébuleuse de Fer', en: 'Iron Nebula', es: 'Nebulosa de Hierro',
    tagFr: 'Noyaux métalliques indestructibles', tagEn: 'Indestructible metal cores', tagEs: 'Núcleos metálicos indestructibles',
    primary: '#f59e0b', secondary: '#64748b', accent: '#fed7aa', nebulaA: '#78350f', nebulaB: '#1e293b', bgHex: '#0d0908', frameHex: '#372a23',
    objects: ['meteorite', 'satellite', 'moon', 'dark_matter', 'planet', 'sun'],
    phenomenon: 'meteor_shower', obstacle: 'shield', mechanic: 'shield_regen',
    bossArchetype: 'solar_titan', bossFr: 'Dreadnought Fer', bossEn: 'Iron Dreadnought', bossEs: 'Acorazado de Hierro', mood: 'epic', rootHz: 185,
  },
  {
    slug: 'opal_halo',
    fr: 'Halo d’Opale', en: 'Opal Halo', es: 'Halo de Ópalo',
    tagFr: 'Lumière nacrée à double réfraction', tagEn: 'Pearlescent double-refraction light', tagEs: 'Luz nacarada de doble refracción',
    primary: '#f0abfc', secondary: '#67e8f9', accent: '#fef9c3', nebulaA: '#701a75', nebulaB: '#155e75', bgHex: '#090718', frameHex: '#31234f',
    objects: ['cosmic_crystal', 'moon', 'planet', 'star', 'comet', 'energy_sphere'],
    phenomenon: 'prism_drift', obstacle: 'ice', mechanic: 'standard',
    bossArchetype: 'prism_empress', bossFr: 'Duchesse d’Opale', bossEn: 'Opal Duchess', bossEs: 'Duquesa de Ópalo', mood: 'serene', rootHz: 277.2,
  },
  {
    slug: 'magnetar_core',
    fr: 'Cœur de Magnétar', en: 'Magnetar Core', es: 'Núcleo Magnetar',
    tagFr: 'Champs magnétiques titanesques', tagEn: 'Colossal magnetic fields', tagEs: 'Campos magnéticos colosales',
    primary: '#00c2ff', secondary: '#f43f5e', accent: '#ffffff', nebulaA: '#0c4a6e', nebulaB: '#881337', bgHex: '#060818', frameHex: '#25214d',
    objects: ['energy_sphere', 'black_hole', 'satellite', 'star', 'sun', 'dark_matter'],
    phenomenon: 'gravity_lens', obstacle: 'plasma_lock', mechanic: 'gravity_boost',
    bossArchetype: 'singularity', bossFr: 'Pôle Magnétar', bossEn: 'Magnetar Pole', bossEs: 'Polo Magnetar', mood: 'electric', rootHz: 220,
  },
  {
    slug: 'sapphire_void',
    fr: 'Vide de Saphir', en: 'Sapphire Void', es: 'Vacío de Zafiro',
    tagFr: 'Profondeur royale et calme absolu', tagEn: 'Royal depth and absolute calm', tagEs: 'Profundidad real y calma absoluta',
    primary: '#3b82f6', secondary: '#1d4ed8', accent: '#7dd3fc', nebulaA: '#1e3a8a', nebulaB: '#1e1b4b', bgHex: '#030616', frameHex: '#112257',
    objects: ['cosmic_crystal', 'moon', 'black_hole', 'planet', 'star', 'mini_galaxy'],
    phenomenon: 'void_pulse', obstacle: 'dark_matter', mechanic: 'dark_spread',
    bossArchetype: 'void_sovereign', bossFr: 'Monarque Saphir', bossEn: 'Sapphire Monarch', bossEs: 'Monarca Zafiro', mood: 'mystery', rootHz: 196,
  },
  {
    slug: 'aurora_crown',
    fr: 'Couronne d’Aurores', en: 'Aurora Crown', es: 'Corona de Auroras',
    tagFr: 'Rubans lumineux géants', tagEn: 'Giant luminous ribbons', tagEs: 'Cintas luminosas gigantes',
    primary: '#2dd4bf', secondary: '#a78bfa', accent: '#4ade80', nebulaA: '#0f766e', nebulaB: '#5b21b6', bgHex: '#040e18', frameHex: '#183750',
    objects: ['energy_sphere', 'planet', 'comet', 'star', 'cosmic_crystal', 'moon'],
    phenomenon: 'aurora_storm', obstacle: 'ice', mechanic: 'time_bonus',
    bossArchetype: 'frost_leviathan', bossFr: 'Esprit Polaire', bossEn: 'Polar Spirit', bossEs: 'Espíritu Polar', mood: 'serene', rootHz: 261.6,
  },
  {
    slug: 'hyper_drift',
    fr: 'Dérive Hyperespace', en: 'Hyperspace Drift', es: 'Deriva Hiperespacial',
    tagFr: 'Lignes de fuite supraluminiques', tagEn: 'Faster-than-light streaks', tagEs: 'Estelas superlumínicas',
    primary: '#60a5fa', secondary: '#facc15', accent: '#34d399', nebulaA: '#1e40af', nebulaB: '#065f46', bgHex: '#04091a', frameHex: '#12305a',
    objects: ['comet', 'satellite', 'star', 'mini_galaxy', 'energy_sphere', 'sun'],
    phenomenon: 'time_vortex', obstacle: 'plasma_lock', mechanic: 'portal_warp',
    bossArchetype: 'storm_archon', bossFr: 'Pilote Tachyon', bossEn: 'Tachyon Pilot', bossEs: 'Piloto Taquión', mood: 'electric', rootHz: 311.1,
  },
  {
    slug: 'phantom_ring',
    fr: 'Anneaux Fantômes', en: 'Phantom Rings', es: 'Anillos Fantasma',
    tagFr: 'Astres translucides en écho', tagEn: 'Echoing translucent worlds', tagEs: 'Astros translúcidos en eco',
    primary: '#c4b5fd', secondary: '#94a3b8', accent: '#67e8f9', nebulaA: '#4c1d95', nebulaB: '#334155', bgHex: '#080716', frameHex: '#28244a',
    objects: ['moon', 'dark_matter', 'planet', 'mini_galaxy', 'cosmic_crystal', 'star'],
    phenomenon: 'void_pulse', obstacle: 'dark_matter', mechanic: 'dark_spread',
    bossArchetype: 'void_sovereign', bossFr: 'Écho Spectral', bossEn: 'Spectral Echo', bossEs: 'Eco Espectral', mood: 'mystery', rootHz: 207.7,
  },
  {
    slug: 'helios_throne',
    fr: 'Trône d’Hélios', en: 'Helios Throne', es: 'Trono de Helios',
    tagFr: 'Fours solaires d’or blanc', tagEn: 'White-gold solar furnaces', tagEs: 'Hornos solares de oro blanco',
    primary: '#fbbf24', secondary: '#f43f5e', accent: '#fef9c3', nebulaA: '#92400e', nebulaB: '#9f1239', bgHex: '#140806', frameHex: '#4c2419',
    objects: ['sun', 'star', 'planet', 'energy_sphere', 'comet', 'mini_galaxy'],
    phenomenon: 'solar_flare', obstacle: 'shield', mechanic: 'chain_amp',
    bossArchetype: 'solar_titan', bossFr: 'Hélios Suprême', bossEn: 'Supreme Helios', bossEs: 'Helios Supremo', mood: 'epic', rootHz: 293.7,
  },

  // Sector 5 (41–50) — Infini Absolu / Absolute Infinity
  {
    slug: 'zero_point',
    fr: 'Point Zéro', en: 'Zero Point', es: 'Punto Cero',
    tagFr: 'Équilibre quantique pur', tagEn: 'Pure quantum equilibrium', tagEs: 'Equilibrio cuántico puro',
    primary: '#e0f2fe', secondary: '#00c2ff', accent: '#a855f7', nebulaA: '#0c4a6e', nebulaB: '#4c1d95', bgHex: '#040814', frameHex: '#1c2b52',
    objects: ['energy_sphere', 'black_hole', 'cosmic_crystal', 'star', 'mini_galaxy', 'satellite'],
    phenomenon: 'antimatter_rift', obstacle: 'plasma_lock', mechanic: 'portal_warp',
    bossArchetype: 'singularity', bossFr: 'Architecte Zéro', bossEn: 'Zero Architect', bossEs: 'Arquitecto Cero', mood: 'mystery', rootHz: 220,
  },
  {
    slug: 'chrono_spire',
    fr: 'Flèche du Temps', en: 'Chrono Spire', es: 'Aguja del Tiempo',
    tagFr: 'Spirales d’éons lumineux', tagEn: 'Spirals of luminous eons', tagEs: 'Espirales de eones luminosos',
    primary: '#facc15', secondary: '#38bdf8', accent: '#f472b6', nebulaA: '#854d0e', nebulaB: '#075985', bgHex: '#090914', frameHex: '#333152',
    objects: ['mini_galaxy', 'comet', 'sun', 'moon', 'star', 'black_hole'],
    phenomenon: 'time_vortex', obstacle: 'plasma_lock', mechanic: 'time_bonus',
    bossArchetype: 'singularity', bossFr: 'Gardien d’Éons', bossEn: 'Eon Keeper', bossEs: 'Guardián de Eones', mood: 'epic', rootHz: 246.9,
  },
  {
    slug: 'eternal_ice',
    fr: 'Glace Éternelle', en: 'Eternal Ice', es: 'Hielo Eterno',
    tagFr: 'Zéro absolu cristallin', tagEn: 'Crystalline absolute zero', tagEs: 'Cero absoluto cristalino',
    primary: '#bae6fd', secondary: '#0ea5e9', accent: '#ffffff', nebulaA: '#075985', nebulaB: '#164e63', bgHex: '#040e19', frameHex: '#163b57',
    objects: ['cosmic_crystal', 'planet', 'comet', 'moon', 'star', 'energy_sphere'],
    phenomenon: 'aurora_storm', obstacle: 'ice', mechanic: 'shield_regen',
    bossArchetype: 'frost_leviathan', bossFr: 'Cœur Cryo-Infini', bossEn: 'Cryo-Infinity Core', bossEs: 'Núcleo Crio-Infinito', mood: 'serene', rootHz: 261.6,
  },
  {
    slug: 'omega_nebula',
    fr: 'Nébuleuse Oméga', en: 'Omega Nebula', es: 'Nebulosa Omega',
    tagFr: 'Crépuscule polychrome ultime', tagEn: 'Ultimate polychrome twilight', tagEs: 'Crepúsculo policromo definitivo',
    primary: '#f472b6', secondary: '#fb923c', accent: '#38bdf8', nebulaA: '#831843', nebulaB: '#9a3412', bgHex: '#110615', frameHex: '#431a42',
    objects: ['mini_galaxy', 'sun', 'planet', 'cosmic_crystal', 'star', 'comet'],
    phenomenon: 'nebula_bloom', obstacle: 'shield', mechanic: 'chain_amp',
    bossArchetype: 'prism_empress', bossFr: 'Souveraine Oméga', bossEn: 'Omega Sovereign', bossEs: 'Soberana Omega', mood: 'epic', rootHz: 293.7,
  },
  {
    slug: 'void_cathedral',
    fr: 'Cathédrale du Vide', en: 'Void Cathedral', es: 'Catedral del Vacío',
    tagFr: 'Arches gravitationnelles monumentales', tagEn: 'Monumental gravity arches', tagEs: 'Arcos gravitacionales monumentales',
    primary: '#a78bfa', secondary: '#1e1b4b', accent: '#38bdf8', nebulaA: '#312e81', nebulaB: '#581c87', bgHex: '#04030f', frameHex: '#231b4a',
    objects: ['black_hole', 'dark_matter', 'mini_galaxy', 'cosmic_crystal', 'star', 'moon'],
    phenomenon: 'void_pulse', obstacle: 'dark_matter', mechanic: 'dark_spread',
    bossArchetype: 'void_sovereign', bossFr: 'Pontife du Néant', bossEn: 'Void Pontiff', bossEs: 'Pontífice del Vacío', mood: 'mystery', rootHz: 185,
  },
  {
    slug: 'celestial_core',
    fr: 'Noyau Céleste', en: 'Celestial Core', es: 'Núcleo Celestial',
    tagFr: 'Forge primordiale d’énergie', tagEn: 'Primordial energy forge', tagEs: 'Forja primordial de energía',
    primary: '#34d399', secondary: '#fbbf24', accent: '#60a5fa', nebulaA: '#065f46', nebulaB: '#92400e', bgHex: '#06100d', frameHex: '#1d4034',
    objects: ['sun', 'energy_sphere', 'star', 'planet', 'mini_galaxy', 'satellite'],
    phenomenon: 'solar_flare', obstacle: 'plasma_lock', mechanic: 'double_charge',
    bossArchetype: 'storm_archon', bossFr: 'Cœur Primordial', bossEn: 'Primordial Core', bossEs: 'Núcleo Primordial', mood: 'radiant', rootHz: 329.6,
  },
  {
    slug: 'mirror_cosmos',
    fr: 'Cosmos Miroir', en: 'Mirror Cosmos', es: 'Cosmos Espejo',
    tagFr: 'Symétries dimensionnelles pures', tagEn: 'Pure dimensional symmetries', tagEs: 'Simetrías dimensionales puras',
    primary: '#67e8f9', secondary: '#f0abfc', accent: '#fef08a', nebulaA: '#155e75', nebulaB: '#86198f', bgHex: '#06081a', frameHex: '#243058',
    objects: ['cosmic_crystal', 'mini_galaxy', 'black_hole', 'planet', 'comet', 'star'],
    phenomenon: 'prism_drift', obstacle: 'plasma_lock', mechanic: 'portal_warp',
    bossArchetype: 'prism_empress', bossFr: 'Reflet Absolu', bossEn: 'Absolute Reflection', bossEs: 'Reflejo Absoluto', mood: 'mystery', rootHz: 277.2,
  },
  {
    slug: 'titan_frontier',
    fr: 'Frontière des Titans', en: 'Titan Frontier', es: 'Frontera de Titanes',
    tagFr: 'Remparts cosmiques de haute intensité', tagEn: 'High-intensity cosmic ramparts', tagEs: 'Murallas cósmicas de alta intensidad',
    primary: '#fb7185', secondary: '#facc15', accent: '#38bdf8', nebulaA: '#881337', nebulaB: '#854d0e', bgHex: '#12060a', frameHex: '#471e26',
    objects: ['meteorite', 'sun', 'black_hole', 'satellite', 'energy_sphere', 'star'],
    phenomenon: 'meteor_shower', obstacle: 'shield', mechanic: 'shield_regen',
    bossArchetype: 'solar_titan', bossFr: 'Titan Suprême', bossEn: 'Supreme Titan', bossEs: 'Titán Supremo', mood: 'epic', rootHz: 233.1,
  },
  {
    slug: 'astralis_gate',
    fr: 'Porte d’Astralis', en: 'Astralis Gate', es: 'Puerta de Astralis',
    tagFr: 'Dernier seuil avant l’infini', tagEn: 'Final threshold before infinity', tagEs: 'Último umbral antes del infinito',
    primary: '#38bdf8', secondary: '#c084fc', accent: '#fef08a', nebulaA: '#1d4ed8', nebulaB: '#7e22ce', bgHex: '#05071b', frameHex: '#1f285e',
    objects: ['mini_galaxy', 'energy_sphere', 'black_hole', 'sun', 'cosmic_crystal', 'star'],
    phenomenon: 'electric_arc', obstacle: 'plasma_lock', mechanic: 'portal_warp',
    bossArchetype: 'singularity', bossFr: 'Gardien d’Astralis', bossEn: 'Astralis Warden', bossEs: 'Guardián de Astralis', mood: 'epic', rootHz: 261.6,
  },
  {
    slug: 'buzz_infinity',
    fr: 'Infini BUZZ360', en: 'BUZZ360 Infinity', es: 'Infinito BUZZ360',
    tagFr: 'Apothéose intergalactique ultime', tagEn: 'Ultimate intergalactic apotheosis', tagEs: 'Apoteosis intergaláctica definitiva',
    primary: '#00c2ff', secondary: '#facc15', accent: '#f472b6', nebulaA: '#0284c7', nebulaB: '#7c3aed', bgHex: '#030616', frameHex: '#13326b',
    objects: ['mini_galaxy', 'black_hole', 'sun', 'cosmic_crystal', 'energy_sphere', 'star'],
    phenomenon: 'gravity_lens', obstacle: 'dark_matter', mechanic: 'chain_amp',
    bossArchetype: 'void_sovereign', bossFr: 'Empereur de l’Infini', bossEn: 'Emperor of Infinity', bossEs: 'Emperador del Infinito', mood: 'epic', rootHz: 329.6,
  },
];

// Normalize any accidental obstacle typo cleanly
const VALID_OBSTACLES: Exclude<ObstacleKind, 'none'>[] = ['ice', 'shield', 'dark_matter', 'plasma_lock'];

// Build deterministic curved constellation map positions across 5 sectors
function buildMapCoord(index: number): { x: number; y: number } {
  const sector = Math.floor(index / 10);
  const local = index % 10;
  // Serpentine path inside each sector so map flows nicely left-to-right then right-to-left
  const forward = sector % 2 === 0;
  const col = forward ? local : 9 - local;
  const x = 8 + col * 9.3 + Math.sin(index * 1.7) * 2.1;
  const y = 12 + sector * 18.5 + Math.cos(local * 0.9 + sector) * 4.4;
  return {
    x: Math.max(5, Math.min(95, x)),
    y: Math.max(7, Math.min(93, y)),
  };
}

export const GALAXIES: GalaxyDefinition[] = RAW_GALAXIES.map((g, i) => {
  const pos = buildMapCoord(i);
  const obs = VALID_OBSTACLES.includes(g.obstacle) ? g.obstacle : 'plasma_lock';
  return {
    id: i + 1,
    sector: Math.floor(i / 10) + 1,
    slug: g.slug,
    names: { fr: g.fr, en: g.en, es: g.es },
    taglines: { fr: g.tagFr, en: g.tagEn, es: g.tagEs },
    palette: {
      primary: g.primary,
      secondary: g.secondary,
      accent: g.accent,
      nebulaA: g.nebulaA,
      nebulaB: g.nebulaB,
      bgHex: g.bgHex,
      frameHex: g.frameHex,
      tileA: '#0c162b',
      tileB: '#121f3a',
      rimHex: g.primary,
    },
    objects: g.objects,
    phenomenon: g.phenomenon,
    obstacleFlavor: obs,
    mechanic: g.mechanic,
    bossName: { fr: g.bossFr, en: g.bossEn, es: g.bossEs },
    bossArchetype: g.bossArchetype,
    mapX: pos.x,
    mapY: pos.y,
    musicRootHz: g.rootHz,
    musicMood: g.mood,
  };
});

export const SECTOR_NAMES: Record<number, Record<'fr' | 'en' | 'es', string>> = {
  1: { fr: 'Aube Stellaire', en: 'Stellar Dawn', es: 'Alba Estelar' },
  2: { fr: 'Frontières Ionisées', en: 'Ionized Frontiers', es: 'Fronteras Ionizadas' },
  3: { fr: 'Abysses & Forges', en: 'Abysses & Forges', es: 'Abismos y Forjas' },
  4: { fr: 'Confins Éternels', en: 'Eternal Reaches', es: 'Confines Eternos' },
  5: { fr: 'Infini Absolu', en: 'Absolute Infinity', es: 'Infinito Absoluto' },
};

export const TOTAL_GALAXIES = GALAXIES.length; // 50
export const LEVELS_PER_GALAXY = 2000;
export const TOTAL_GALAXY_LEVELS = TOTAL_GALAXIES * LEVELS_PER_GALAXY; // 100,000

export function getGalaxy(galaxyId: number): GalaxyDefinition {
  const clamped = Math.max(1, Math.min(TOTAL_GALAXIES, Math.floor(galaxyId)));
  return GALAXIES[clamped - 1];
}
