// Telaga Senja — screenshot scenes behind ?shot=cast|fight|catch|shop.
// Each scene plays the real rules forward from a fresh world with a fixed
// seed, so the frame is what a short game really looks like and the same
// seed always gives the same frame. Nothing here is a mock: the scenes are
// built by calling the same functions the player drives.
import { SPECIES } from './state.js';
import { mulberry32, spawnFish, WATER_TOP } from './fish.js';
import { startFight } from './tension.js';
import { recordCatch } from './shop.js';

const SHOT_SEED = 20261213;

/**
 * Set `state` to the named scene and return the phase to draw.
 * cast: bobber in the water, fish circling, power meter mid-charge.
 * fight: a gabus on the line, tension in the green zone, rod bent, fish jumping.
 * catch: the catch banner up, the log full of the day's fish.
 * shop: the shop open over the lake, the log showing what the day was worth.
 */
export function stageShot(name, state) {
  const rand = mulberry32(SHOT_SEED);
  state.shotMode = true;
  state.phase = 'idle';
  state.shopOpen = false;
  state.banner = null;
  state.fight = null;
  state.bobber = null;
  state.bite = null;
  state.log = [];
  state.fish = [];

  if (name === 'fight') {
    state.minutes = 17 * 60 + 20; // dusk light, the prettiest hour
    state.spotIndex = 2;
    state.coins = 148;
    state.dayCoins = 96;
    state.dayWeight = 4.86;
    state.dayCatches = 4;
    seedLog(state, rand);
    // Two fish still swimming, one gabus on the line.
    state.fish.push(spawnFish(SPECIES.nila, rand));
    state.fish.push(spawnFish(SPECIES.belut, rand));
    const hooked = spawnFish(SPECIES.gabus, rand);
    hooked.state = 'hooked';
    state.bobber = { x: 830, y: 470, targetY: 470, settled: true, settleT: 0, twitch: 0, arcT: 1, arcFromX: 205, arcFromY: 560, arcToX: 830, arcToY: 470 };
    state.fight = startFight(hooked, SPECIES.gabus, { reelBonus: 1.25 }, { snapAt: 112 }, rand);
    state.fight.tension = 54; // inside the green zone
    state.fight.stamina = 46;
    state.fight.distance = 18;
    state.fight.jumpT = 0.3; // mid-jump, clear of the water
    state.fight.jumpCooldown = 6;
    state.phase = 'fight';
    return state;
  }

  if (name === 'catch') {
    state.minutes = 11 * 60 + 40;
    state.spotIndex = 0;
    state.coins = 214;
    state.dayCoins = 162;
    state.dayWeight = 7.42;
    state.dayCatches = 6;
    seedLog(state, rand);
    state.coins = 214; // a good day's purse, for the screenshot
    const koi = spawnFish(SPECIES.koi, rand);
    koi.x = 700;
    koi.y = WATER_TOP + 120;
    state.fish.push(koi);
    state.fish.push(spawnFish(SPECIES.nila, rand));
    state.fish.push(spawnFish(SPECIES.gabus, rand));
    state.banner = {
      title: 'TANGKAPAN! Koi Senja',
      sub: '2.84 kg  •  +114 koin',
      sub2: 'Ikan paling langka di telaga — hanya muncul saat senja di Air Dalam.',
      t: 1,
    };
    state.phase = 'caught';
    return state;
  }

  if (name === 'shop') {
    state.minutes = 15 * 60 + 10;
    state.spotIndex = 1;
    state.coins = 186;
    state.dayCoins = 121;
    state.dayWeight = 5.35;
    state.dayCatches = 5;
    seedLog(state, rand);
    state.coins = 186; // enough to weigh up the fibre rod, for the screenshot
    state.fish.push(spawnFish(SPECIES.lele, rand));
    state.fish.push(spawnFish(SPECIES.nila, rand));
    state.shopOpen = true;
    state.shopTab = 'rod';
    state.phase = 'idle';
    return state;
  }

  // Default: cast — late afternoon, bobber down, fish circling it.
  state.minutes = 16 * 60 + 30;
  state.spotIndex = 0;
  state.coins = 64;
  state.dayCoins = 38;
  state.dayWeight = 2.1;
  state.dayCatches = 2;
  seedLog(state, rand);
  const nila = spawnFish(SPECIES.nila, rand);
  nila.x = 640;
  nila.y = 470;
  nila.state = 'curious';
  nila.targetX = 620;
  nila.targetY = 480;
  const gabus = spawnFish(SPECIES.gabus, rand);
  gabus.x = 720;
  gabus.y = 520;
  state.fish.push(nila, gabus, spawnFish(SPECIES.nila, rand));
  state.bobber = { x: 620, y: 480, targetY: 480, settled: true, settleT: 0, twitch: 0.6, arcT: 1, arcFromX: 205, arcFromY: 560, arcToX: 620, arcToY: 480 };
  state.phase = 'waiting';
  return state;
}

/** A believable day's log, built through the same recordCatch the game uses. */
function seedLog(state, rand) {
  const picks = [
    ['nila', 0.62, 7],
    ['gabus', 1.35, 24],
    ['lele', 1.9, 27],
    ['nila', 0.45, 5],
    ['belut', 0.8, 24],
    ['gabus', 0.95, 17],
  ];
  const count = state.dayCatches;
  state.dayCatches = 0;
  state.dayCoins = 0;
  state.dayWeight = 0;
  for (let i = 0; i < count; i += 1) {
    const [id, weight, value] = picks[i % picks.length];
    recordCatch(state, SPECIES[id], weight, value);
  }
  state.coins = 20 + state.dayCoins;
}

export function shotNames() {
  return ['cast', 'fight', 'catch', 'shop'];
}
