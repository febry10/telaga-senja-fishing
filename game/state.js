// Telaga Senja — game state: the single source of truth for one fishing day.
// Pure data and small helpers only; no canvas, no audio, no DOM here, so the
// rules can be tested headlessly.
export const DAY_START_MINUTES = 6 * 60; // 06:00
export const DAY_END_MINUTES = 18 * 60; // 18:00, dusk closes the day
export const DAY_LENGTH_SECONDS = 300; // one full day lasts 5 real minutes

/** The three fishing spots. Depth and species mix are what make each spot matter. */
export const SPOTS = [
  {
    id: 'dermaga',
    name: 'Dermaga',
    hint: 'Air dangkal, tenang — bagus untuk pemula',
    depth: 0.45,
    waterTint: '#2e7f8a',
    species: ['nila', 'gabus'],
  },
  {
    id: 'rawa',
    name: 'Rawa',
    hint: 'Di antara eceng gondok — lele dan belut bersembunyi',
    depth: 0.7,
    waterTint: '#276b5e',
    species: ['lele', 'belut', 'nila'],
  },
  {
    id: 'dalam',
    name: 'Air Dalam',
    hint: 'Paling dalam dan paling sulit — koi senja hanya di sini',
    depth: 1.0,
    waterTint: '#1d4e6e',
    species: ['gabus', 'belut', 'koi'],
  },
];

/**
 * The fish of Telaga Senja. Every species has its own look, depth, hours and
 * fight, so the right spot at the right hour with the right bait is a real
 * decision, not decoration.
 */
export const SPECIES = {
  nila: {
    id: 'nila',
    name: 'Nila',
    latin: 'Oreochromis niloticus',
    body: '#7fb3c8',
    belly: '#d9ecf2',
    fin: '#4e8fa8',
    pattern: 'stripes',
    minWeight: 0.3,
    maxWeight: 1.2,
    valuePerKg: 12,
    depth: [0.25, 0.6],
    activeHours: [6, 17],
    boldness: 0.85,
    fight: 0.6,
    length: 46,
  },
  lele: {
    id: 'lele',
    name: 'Lele',
    latin: 'Clarias gariepinus',
    body: '#5a5a58',
    belly: '#9a9a8e',
    fin: '#3d3d3a',
    pattern: 'whiskers',
    minWeight: 0.5,
    maxWeight: 3.0,
    valuePerKg: 14,
    depth: [0.7, 1.0],
    activeHours: [15, 18],
    boldness: 0.7,
    fight: 0.9,
    length: 58,
  },
  gabus: {
    id: 'gabus',
    name: 'Gabus',
    latin: 'Channa striata',
    body: '#6b7a3f',
    belly: '#c9c49a',
    fin: '#4a552c',
    pattern: 'spots',
    minWeight: 0.4,
    maxWeight: 2.0,
    valuePerKg: 18,
    depth: [0.4, 0.8],
    activeHours: [6, 18],
    boldness: 0.95,
    fight: 1.2,
    length: 54,
  },
  belut: {
    id: 'belut',
    name: 'Belut',
    latin: 'Monopterus albus',
    body: '#8a6f3c',
    belly: '#d8c08a',
    fin: '#6b5426',
    pattern: 'eel',
    minWeight: 0.3,
    maxWeight: 1.0,
    valuePerKg: 30,
    depth: [0.8, 1.0],
    activeHours: [10, 18],
    boldness: 0.45,
    fight: 1.0,
    length: 64,
  },
  koi: {
    id: 'koi',
    name: 'Koi Senja',
    latin: 'Cyprinus rubrofuscus',
    body: '#e8a13c',
    belly: '#f7e3b0',
    fin: '#fff3d6',
    pattern: 'koi',
    minWeight: 1.0,
    maxWeight: 4.0,
    valuePerKg: 40,
    depth: [0.5, 0.9],
    activeHours: [16, 18],
    boldness: 0.35,
    fight: 1.6,
    length: 72,
  },
};

/** Rods: longer casts, faster reeling, steadier tension. */
export const RODS = [
  { id: 'bambu', name: 'Joran Bambu', price: 0, castBonus: 0, reelBonus: 1.0, desc: 'Warisan kakek — pendek, tapi jujur.' },
  { id: 'fiber', name: 'Joran Fiber', price: 120, castBonus: 0.25, reelBonus: 1.25, desc: 'Lemparan lebih jauh, gulungan lebih cepat.' },
  { id: 'karbon', name: 'Joran Karbon', price: 300, castBonus: 0.5, reelBonus: 1.6, desc: 'Ringan dan kaku — untuk ikan yang serius.' },
];

/** Lines: stronger line forgives harder pulls before it snaps. */
export const LINES = [
  { id: 'kapas', name: 'Benang Kapas', price: 0, snapAt: 100, desc: 'Putus kalau terlalu dipaksa.' },
  { id: 'nilon', name: 'Senar Nilon', price: 80, snapAt: 112, desc: 'Tahan tarikan gabus yang mengamuk.' },
  { id: 'pe', name: 'Senar PE', price: 200, snapAt: 125, desc: 'Hampir mustahil putus — hampir.' },
];

/** Baits: what the fish smell, and which fish come to look. */
export const BAITS = [
  { id: 'cacing', name: 'Cacing Tanah', price: 0, perCast: 0, attract: 1.0, rareBonus: 0, desc: 'Gratis, selalu ada di bawah dermaga.' },
  { id: 'udang', name: 'Udang Kecil', price: 15, perCast: 3, attract: 1.35, rareBonus: 0.15, desc: 'Aromanya jauh — ikan datang lebih cepat.' },
  { id: 'pelet', name: 'Pelet Wangi', price: 30, perCast: 6, attract: 1.6, rareBonus: 0.4, desc: 'Racikan toko pancing — koi pun penasaran.' },
];

/** How active a species is at a given hour (0..1). Outside its hours it hides. */
export function activityAt(species, hour) {
  const [from, to] = species.activeHours;
  if (hour < from || hour > to) return 0;
  const mid = (from + to) / 2;
  const span = (to - from) / 2 || 1;
  return 0.55 + 0.45 * (1 - Math.abs(hour - mid) / span);
}

/** Coins a catch of this weight is worth. */
export function catchValue(species, weightKg) {
  return Math.max(1, Math.round(weightKg * species.valuePerKg));
}

/** A fresh day: coins and gear carry over, the log and the day's worth reset. */
export function createInitialState() {
  return {
    phase: 'title', // title | idle | casting | waiting | bite | fight | caught | dayend
    day: 1,
    minutes: DAY_START_MINUTES,
    coins: 20,
    dayCoins: 0,
    dayWeight: 0,
    dayCatches: 0,
    spotIndex: 0,
    gear: { rod: 0, line: 0, bait: 0 },
    owned: { rods: [true, false, false], lines: [true, false, false], baits: [true, false, false] },
    log: [],
    fish: [],
    bobber: null,
    cast: { power: 0, charging: false, direction: 1 },
    fight: null,
    bite: null,
    banner: null,
    shopTab: 'rod',
    shopOpen: false,
    muted: false,
    mouse: { x: 640, y: 360, down: false },
    stats: { casts: 0, snaps: 0, escapes: 0, bestWeight: 0, bestSpecies: null },
    shotMode: false,
  };
}

/** Hour of day as a float, 6.0 .. 18.0. */
export function hourOf(state) {
  return state.minutes / 60;
}

/** 0..1 through the day: 0 at dawn, 1 at dusk. */
export function dayProgress(state) {
  return Math.min(1, Math.max(0, (state.minutes - DAY_START_MINUTES) / (DAY_END_MINUTES - DAY_START_MINUTES)));
}

/** Advance the clock; returns true the moment the day ends. */
export function advanceTime(state, dtSeconds) {
  state.minutes += (dtSeconds / DAY_LENGTH_SECONDS) * (DAY_END_MINUTES - DAY_START_MINUTES);
  if (state.minutes >= DAY_END_MINUTES) {
    state.minutes = DAY_END_MINUTES;
    return true;
  }
  return false;
}

export function currentSpot(state) {
  return SPOTS[state.spotIndex];
}

export function currentRod(state) {
  return RODS[state.gear.rod];
}

export function currentLine(state) {
  return LINES[state.gear.line];
}

export function currentBait(state) {
  return BAITS[state.gear.bait];
}
