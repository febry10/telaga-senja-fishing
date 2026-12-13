// Telaga Senja — the shop and the day's worth.
// Coins earned from catches buy better gear; the shop is where a good day
// turns into a better tomorrow. The day log is the receipt: every catch,
// its weight, its value, and what the whole day was worth.
import { RODS, LINES, BAITS } from './state.js';

export const SHOP_TABS = [
  { id: 'rod', name: 'Joran' },
  { id: 'line', name: 'Senar' },
  { id: 'bait', name: 'Umpan' },
];

/** The three rows of the open shop tab, with what each one costs and does. */
export function shopRows(state) {
  if (state.shopTab === 'rod') {
    return RODS.map((item, i) => ({
      kind: 'rod', index: i, item,
      owned: state.owned.rods[i],
      equipped: state.gear.rod === i,
    }));
  }
  if (state.shopTab === 'line') {
    return LINES.map((item, i) => ({
      kind: 'line', index: i, item,
      owned: state.owned.lines[i],
      equipped: state.gear.line === i,
    }));
  }
  return BAITS.map((item, i) => ({
    kind: 'bait', index: i, item,
    owned: state.owned.baits[i],
    equipped: state.gear.bait === i,
  }));
}

/**
 * Buy (or equip) a shop row. Returns a short message for the banner:
 * bought, equipped, already owned, or not enough coins.
 */
export function buyOrEquip(state, row) {
  const ownedKey = row.kind === 'rod' ? 'rods' : row.kind === 'line' ? 'lines' : 'baits';
  const gearKey = row.kind;
  if (state.owned[ownedKey][row.index]) {
    state.gear[gearKey] = row.index;
    return `${row.item.name} dipakai.`;
  }
  if (state.coins < row.item.price) {
    return `Koin kurang — ${row.item.name} butuh ${row.item.price} koin.`;
  }
  state.coins -= row.item.price;
  state.owned[ownedKey][row.index] = true;
  state.gear[gearKey] = row.index;
  return `${row.item.name} dibeli dan dipakai!`;
}

/** The price of one cast with the current bait, or 0 for free worms. */
export function baitCostPerCast(state) {
  return BAITS[state.gear.bait].perCast;
}

/** Can the player afford to cast with the bait they have picked? */
export function canAffordCast(state) {
  return state.coins >= baitCostPerCast(state);
}

/** Pay for the cast's bait. Called once, when the line leaves the rod. */
export function payForCast(state) {
  state.coins -= baitCostPerCast(state);
}

/**
 * Record a catch: the log, the day's worth, the coins, and the personal best.
 * Returns the log entry the renderer shows in the banner.
 */
export function recordCatch(state, species, weightKg, value) {
  const entry = {
    species: species.id,
    name: species.name,
    weight: weightKg,
    value,
    time: state.minutes,
  };
  state.log.unshift(entry);
  if (state.log.length > 6) state.log.length = 6;
  state.coins += value;
  state.dayCoins += value;
  state.dayWeight = Math.round((state.dayWeight + weightKg) * 100) / 100;
  state.dayCatches += 1;
  if (weightKg > state.stats.bestWeight) {
    state.stats.bestWeight = weightKg;
    state.stats.bestSpecies = species.name;
  }
  return entry;
}

/** The day's receipt: what the day was worth, for the log panel and the summary. */
export function daySummary(state) {
  const best = state.log.reduce((bestSoFar, entry) => (
    !bestSoFar || entry.weight > bestSoFar.weight ? entry : bestSoFar
  ), null);
  return {
    catches: state.dayCatches,
    coins: state.dayCoins,
    weight: state.dayWeight,
    best,
  };
}

/** Start a new day: the log and the day's worth reset, coins and gear stay. */
export function startNewDay(state) {
  state.day += 1;
  state.minutes = 6 * 60;
  state.dayCoins = 0;
  state.dayWeight = 0;
  state.dayCatches = 0;
  state.log = [];
  state.fish = [];
  state.bobber = null;
  state.fight = null;
  state.bite = null;
  state.banner = null;
  state.phase = 'idle';
}
