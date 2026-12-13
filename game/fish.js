// Telaga Senja — fish: spawning, swimming, and deciding to bite.
// The fish are the game: each species keeps its own depth, speed and courage,
// and a bite is something you watch for, not something you mash for.
import { SPECIES, SPOTS, activityAt, currentSpot } from './state.js';

/** Small deterministic RNG (mulberry32) so screenshot scenes stage the same way twice. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WATER_TOP = 300;
export const WATER_BOTTOM = 700;
export const WATER_LEFT = 40;
export const WATER_RIGHT = 1240;

/** Pick a species that belongs to this spot and is awake at this hour. */
export function pickSpeciesForSpot(spot, hour, rand) {
  const awake = spot.species
    .map((id) => SPECIES[id])
    .filter((s) => activityAt(s, hour) > 0);
  if (awake.length === 0) return SPECIES[spot.species[0]];
  const weights = awake.map((s) => activityAt(s, hour) * (s.id === 'koi' ? 0.4 : 1));
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (let i = 0; i < awake.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return awake[i];
  }
  return awake[awake.length - 1];
}

/** One fish, freshly spawned at its species' depth, swimming its own way. */
export function spawnFish(species, rand, width = 1200) {
  const [dMin, dMax] = species.depth;
  const depth = dMin + rand() * (dMax - dMin);
  const dir = rand() < 0.5 ? -1 : 1;
  return {
    species: species.id,
    x: WATER_LEFT + rand() * width,
    y: WATER_TOP + 24 + depth * (WATER_BOTTOM - WATER_TOP - 60),
    depth,
    dir,
    speed: (14 + rand() * 22) * species.fight * 0.55,
    wobble: rand() * Math.PI * 2,
    wobbleSpeed: 1.2 + rand() * 1.6,
    state: 'swim', // swim | curious | nibbling | hooked | fleeing
    targetX: null,
    targetY: null,
    nibbleT: 0,
    biteT: 0,
    jumpT: -1,
    seed: rand(),
  };
}

/** Keep the lake populated: 5 fish per spot, topped up as they are caught or leave. */
export function ensureFishPopulation(state, rand) {
  const spot = currentSpot(state);
  const hour = state.minutes / 60;
  while (state.fish.length < 5) {
    state.fish.push(spawnFish(pickSpeciesForSpot(spot, hour, rand), rand));
  }
}

/**
 * Swim every fish one step. A fish near the bobber gets curious, creeps in,
 * nibbles, and — if it is bold enough and the hour and bait are right — bites.
 * Returns 'bite' with the fish when a bite starts, else null.
 */
export function stepFish(state, dt, rand, baitAttract) {
  const bobber = state.bobber;
  const hour = state.minutes / 60;
  for (const fish of state.fish) {
    const species = SPECIES[fish.species];
    fish.wobble += fish.wobbleSpeed * dt;
    if (fish.state === 'swim') {
      fish.x += fish.dir * fish.speed * dt;
      fish.y += Math.sin(fish.wobble) * 6 * dt;
      if (fish.x < WATER_LEFT + 20) { fish.x = WATER_LEFT + 20; fish.dir = 1; }
      if (fish.x > WATER_RIGHT - 20) { fish.x = WATER_RIGHT - 20; fish.dir = -1; }
      // A bobber in the water draws the curious ones in.
      if (bobber && bobber.settled) {
        const dx = bobber.x - fish.x;
        const dy = bobber.y - fish.y;
        const dist = Math.hypot(dx, dy);
        const reach = 260 * baitAttract;
        if (dist < reach && rand() < species.boldness * activityAt(species, hour) * dt * 0.9) {
          fish.state = 'curious';
          fish.targetX = bobber.x;
          fish.targetY = bobber.y;
        }
      }
    } else if (fish.state === 'curious') {
      const dx = fish.targetX - fish.x;
      const dy = fish.targetY - fish.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 26) {
        fish.state = 'nibbling';
        fish.nibbleT = 0.6 + rand() * 1.4;
      } else {
        const step = 46 * dt;
        fish.x += (dx / dist) * step;
        fish.y += (dy / dist) * step;
        fish.dir = dx >= 0 ? 1 : -1;
      }
      if (!bobber || !bobber.settled) fish.state = 'swim';
    } else if (fish.state === 'nibbling') {
      fish.nibbleT -= dt;
      // The bobber twitches while a fish nibbles — the warning before the bite.
      if (bobber) bobber.twitch = Math.min(1, bobber.twitch + dt * 2);
      if (fish.nibbleT <= 0) {
        const takesIt = rand() < species.boldness * activityAt(species, hour) * baitAttract;
        if (takesIt) {
          fish.state = 'hooked';
          return { event: 'bite', fish };
        }
        fish.state = 'fleeing';
        fish.fleeT = 1.5;
      }
    } else if (fish.state === 'fleeing') {
      fish.fleeT -= dt;
      fish.x -= fish.dir * fish.speed * 2.4 * dt;
      if (fish.fleeT <= 0) fish.state = 'swim';
    }
  }
  return null;
}

/** Roll a weight for a catch of this species: bigger at deeper spots, rarer at the top end. */
export function rollWeight(species, spotDepth, rand) {
  const range = species.maxWeight - species.minWeight;
  const luck = Math.pow(rand(), 1.6);
  const depthBonus = 1 + (spotDepth - 0.45) * 0.35;
  const weight = (species.minWeight + range * luck) * depthBonus;
  return Math.round(Math.min(species.maxWeight * 1.25, weight) * 100) / 100;
}

/** Remove the hooked fish from the lake (it is on the line now). */
export function removeFish(state, fish) {
  const index = state.fish.indexOf(fish);
  if (index >= 0) state.fish.splice(index, 1);
}

export function spotById(id) {
  return SPOTS.find((s) => s.id === id) ?? SPOTS[0];
}
