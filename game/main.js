// Telaga Senja — bootstrap and the game loop.
// Input, the phase machine, and the clock live here; the rules live in
// fish.js, casting.js, tension.js and shop.js, the drawing in render.js.
import {
  createInitialState, currentSpot, currentRod, currentLine, currentBait,
  advanceTime, DAY_END_MINUTES,
} from './state.js';
import { SPECIES } from './state.js';
import { ensureFishPopulation, stepFish, rollWeight, removeFish } from './fish.js';
import { startCharging, stepCharging, releaseCast, stepBobber } from './casting.js';
import { startFight, stepFight } from './tension.js';
import { recordCatch, buyOrEquip, shopRows, canAffordCast, payForCast, startNewDay, daySummary } from './shop.js';
import { sounds, unlockAudio, setMuted } from './audio.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = createInitialState();
let randSeed = (Date.now() % 2147483647) || 1;
function rand() {
  randSeed = (randSeed * 1103515245 + 12345) & 0x7fffffff;
  return randSeed / 0x7fffffff;
}

/** Fit the 1280x720 lake to the window, letterboxed, keeping the mouse honest. */
function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function showBanner(title, sub, sub2 = '') {
  state.banner = { title, sub, sub2, t: 0 };
}

/** The bite window: hook inside it or the fish takes the bait and goes. */
function startBite(fish) {
  state.bite = { fish, window: 1.2 };
  state.phase = 'bite';
  sounds.bite();
  setStatus('Gigitan! Klik atau tekan spasi sekarang!');
}

function hookFish() {
  const fish = state.bite.fish;
  state.bite = null;
  removeFish(state, fish);
  const species = SPECIES[fish.species];
  const weight = rollWeight(species, currentSpot(state).depth, rand);
  state.fight = startFight(fish, species, currentRod(state), currentLine(state), rand);
  state.fight.weight = weight;
  state.phase = 'fight';
  sounds.reelTick();
  setStatus(`Terpancing ${species.name}! Jaga tegangan di zona hijau.`);
}

function resolveFight(result) {
  const fight = state.fight;
  const species = SPECIES[fight.species];
  state.fight = null;
  state.bobber = null;
  if (result === 'caught') {
    const value = Math.max(1, Math.round(fight.weight * species.valuePerKg));
    const entry = recordCatch(state, species, fight.weight, value);
    state.phase = 'caught';
    showBanner(
      `TANGKAPAN! ${species.name}`,
      `${entry.weight.toFixed(2)} kg  •  +${entry.value} koin`,
      species.id === 'koi' ? 'Ikan paling langka di telaga — hanya muncul saat senja di Air Dalam.' : '',
    );
    sounds.catch();
    setTimeout(() => sounds.coin(), 350);
    setStatus(`Menangkap ${species.name} seberat ${entry.weight.toFixed(2)} kilogram.`);
    setTimeout(() => { if (state.phase === 'caught') state.phase = 'idle'; }, 2600);
  } else if (result === 'snapped') {
    state.stats.snaps += 1;
    state.phase = 'idle';
    showBanner('SENAR PUTUS!', 'Teganganmu terlalu tinggi — ikan itu membawa kabur kailmu.', 'Beli senar yang lebih kuat di toko (B).');
    sounds.snap();
    setStatus('Senar putus. Ikan itu lolos.');
    setTimeout(() => { state.banner = null; }, 2600);
  } else {
    state.stats.escapes += 1;
    state.phase = 'idle';
    showBanner('IKANNYA LEPAS…', 'Senar terlalu kendur — kailnya terlepas.', 'Tahan gulunganmu, jangan biarkan tegangan turun.');
    sounds.escape();
    setStatus('Ikan itu lepas.');
    setTimeout(() => { state.banner = null; }, 2600);
  }
}

function endDay() {
  state.phase = 'dayend';
  state.bobber = null;
  state.fight = null;
  state.bite = null;
  const summary = daySummary(state);
  setStatus(`Hari selesai: ${summary.catches} ekor, ${summary.weight.toFixed(2)} kilogram, ${summary.coins} koin.`);
}

function switchSpot(index) {
  if (state.phase === 'fight' || state.phase === 'bite' || state.phase === 'casting') return;
  state.spotIndex = index;
  state.fish = [];
  state.bobber = null;
  sounds.click();
  setStatus(`Pindah ke ${currentSpot(state).name}.`);
}

// ---- input ----

canvas.addEventListener('mousemove', (event) => {
  const p = toGameCoords(event);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
});

canvas.addEventListener('mousedown', (event) => {
  unlockAudio();
  const p = toGameCoords(event);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
  state.mouse.down = true;
  handlePress(p.x, p.y);
});

window.addEventListener('mouseup', () => {
  state.mouse.down = false;
  if (state.phase === 'casting') {
    if (!canAffordCast(state)) {
      state.cast.charging = false;
      state.phase = 'idle';
      showBanner('Koin kurang untuk umpan ini', 'Pilih Cacing Tanah (gratis) atau tangkap ikan dulu.', '');
      setTimeout(() => { state.banner = null; }, 2400);
      return;
    }
    payForCast(state);
    releaseCast(state, currentRod(state));
    sounds.cast();
  }
});

function handlePress(x, y) {
  if (state.phase === 'title') {
    state.phase = 'idle';
    sounds.click();
    setStatus('Memancing dimulai. Tahan klik untuk melempar.');
    return;
  }
  if (state.phase === 'dayend') {
    startNewDay(state);
    sounds.click();
    return;
  }
  if (state.shopOpen) {
    handleShopClick(x, y);
    return;
  }
  if (state.phase === 'bite') {
    hookFish();
    return;
  }
  if (state.phase === 'caught') {
    state.banner = null;
    state.phase = 'idle';
    return;
  }
  if (state.phase === 'idle') {
    // Spot buttons on the top bar.
    if (y >= 10 && y <= 42) {
      for (let i = 0; i < 3; i += 1) {
        if (x >= 430 + i * 128 && x <= 430 + i * 128 + 118) {
          switchSpot(i);
          return;
        }
      }
    }
    startCharging(state);
    return;
  }
  if (state.phase === 'waiting') {
    // An early click reels the line back in.
    state.bobber = null;
    state.phase = 'idle';
    sounds.click();
  }
}

function handleShopClick(x, y) {
  const shopX = (VIEW_W - 780) / 2;
  const shopY = 110;
  // Tabs.
  if (y >= shopY + 88 && y <= shopY + 124) {
    for (let i = 0; i < 3; i += 1) {
      if (x >= shopX + 24 + i * 150 && x <= shopX + 24 + i * 150 + 138) {
        state.shopTab = ['rod', 'line', 'bait'][i];
        sounds.click();
        return;
      }
    }
  }
  // Rows.
  const rows = shopRows(state);
  rows.forEach((row, i) => {
    const ry = shopY + 144 + i * 108;
    if (x >= shopX + 24 && x <= shopX + 780 - 24 && y >= ry && y <= ry + 94) {
      const message = buyOrEquip(state, row);
      showBanner(message, '', '');
      sounds.buy();
      setTimeout(() => { if (state.banner) state.banner = null; }, 1800);
    }
  });
}

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  unlockAudio();
  const key = event.key.toLowerCase();
  if (key === ' ' || key === 'enter') spaceHeld = true;
  if (key === 'm') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (key === 'b' || key === 'escape') {
    if (state.phase !== 'fight' && state.phase !== 'bite' && state.phase !== 'casting') {
      state.shopOpen = !state.shopOpen;
      sounds.click();
    }
    return;
  }
  if (state.phase === 'dayend' && (key === 'r' || key === 'enter' || key === ' ')) {
    startNewDay(state);
    return;
  }
  if (state.phase === 'title' && (key === 'enter' || key === ' ')) {
    state.phase = 'idle';
    return;
  }
  if (key === '1' || key === '2' || key === '3') {
    switchSpot(Number(key) - 1);
    return;
  }
  if ((key === ' ' || key === 'enter')) {
    if (state.phase === 'bite') hookFish();
    else if (state.phase === 'idle') startCharging(state);
    else if (state.phase === 'waiting') { state.bobber = null; state.phase = 'idle'; }
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ' || key === 'enter') spaceHeld = false;
  if ((key === ' ' || key === 'enter') && state.phase === 'casting') {
    if (!canAffordCast(state)) {
      state.cast.charging = false;
      state.phase = 'idle';
      return;
    }
    payForCast(state);
    releaseCast(state, currentRod(state));
    sounds.cast();
  }
});

// ---- the loop ----

let last = performance.now();
let reelTickAcc = 0;
let spaceHeld = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!state.shotMode) {
    // The clock only runs while you play; the day ends at dusk.
    if (state.phase !== 'title' && state.phase !== 'dayend' && !state.shopOpen) {
      if (advanceTime(state, dt)) {
        if (state.phase === 'fight' || state.phase === 'bite') {
          // Let the fight finish; the day ends right after.
          state.minutes = DAY_END_MINUTES;
        } else {
          endDay();
        }
      }
    }
    if (state.phase === 'casting') stepCharging(state, dt);
    if (state.bobber) stepBobber(state, dt);
    if (state.phase !== 'title' && state.phase !== 'dayend') {
      ensureFishPopulation(state, rand);
      const biteEvent = stepFish(state, dt, rand, currentBait(state).attract);
      if (biteEvent && biteEvent.event === 'bite' && state.phase === 'waiting') {
        startBite(biteEvent.fish);
        sounds.nibble();
      }
    }
    if (state.phase === 'bite' && state.bite) {
      state.bite.window -= dt;
      if (state.bobber) state.bobber.twitch = 1;
      if (state.bite.window <= 0) {
        const fish = state.bite.fish;
        state.bite = null;
        state.bobber = null;
        state.phase = 'idle';
        fish.state = 'fleeing';
        fish.fleeT = 1.5;
        showBanner('Terlambat!', 'Ikan itu mencuri umpanmu dan kabur.', 'Klik saat pelampung tenggelam — jangan tunggu.');
        sounds.escape();
        setTimeout(() => { state.banner = null; }, 2400);
      }
    }
    if (state.phase === 'fight' && state.fight) {
      const reeling = state.mouse.down || spaceHeld;
      const result = stepFight(state.fight, dt, reeling);
      // The fish drags the line end around while it runs.
      if (state.bobber && state.fight.runTime > 0) {
        state.bobber.x += state.fight.runDirection * 26 * dt;
        state.bobber.x = Math.max(120, Math.min(1200, state.bobber.x));
      }
      if (reeling) {
        reelTickAcc += dt;
        if (reelTickAcc > 0.24) { reelTickAcc = 0; sounds.reelTick(); }
      }
      for (const eventName of state.fight.events) {
        if (eventName === 'jump') sounds.jump();
      }
      if (result) {
        const endedAtDusk = state.minutes >= DAY_END_MINUTES;
        resolveFight(result);
        if (endedAtDusk && state.phase === 'idle') endDay();
      }
    }
    if (state.banner) state.banner.t += dt;
  }

  render(ctx, state, now);
  requestAnimationFrame(frame);
}

// A screenshot scene (?shot=cast|fight|catch|shop) stages a real game state
// and holds it still, so the frame is the game itself, deterministically.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, state);
  setStatus('Telaga Senja — screenshot scene.');
} else {
  setStatus('Telaga Senja — klik untuk mulai memancing.');
}
requestAnimationFrame(frame);
