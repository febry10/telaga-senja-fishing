// Telaga Senja — render: every pixel is drawn in code.
// Sky and water carry the mood of the hour; fish are drawn to look like
// their species; the interface sits above the water, never in it.
import { SPECIES, SPOTS, dayProgress, hourOf, currentSpot, currentRod, currentLine, currentBait } from './state.js';
import { WATER_TOP, WATER_BOTTOM, WATER_LEFT, WATER_RIGHT } from './fish.js';
import { TENSION_SAFE_LOW, TENSION_SAFE_HIGH, tensionFraction, tensionZone } from './tension.js';
import { shopRows, daySummary } from './shop.js';
import { ROD_BASE_X, ROD_BASE_Y } from './casting.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

/** Sky keyframes through the day: dawn, morning, noon, afternoon, dusk. */
const SKY_KEYS = [
  { p: 0.0, top: '#f7b267', mid: '#f4845f', low: '#e56b8c', sun: '#fff3c4' },
  { p: 0.25, top: '#7ec8e3', mid: '#a8d8ea', low: '#d8ecf3', sun: '#fff8d6' },
  { p: 0.5, top: '#4aa3df', mid: '#8ec9ee', low: '#cfe9f7', sun: '#fffbe8' },
  { p: 0.75, top: '#5b8fd6', mid: '#f2a65a', low: '#f7cf8a', sun: '#ffe9a8' },
  { p: 1.0, top: '#2c2a5e', mid: '#b5506e', low: '#f08a4b', sun: '#ff9e5e' },
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

/** The sky colour at this point in the day, blended between keyframes. */
export function skyColors(p) {
  for (let i = 0; i < SKY_KEYS.length - 1; i += 1) {
    const a = SKY_KEYS[i];
    const b = SKY_KEYS[i + 1];
    if (p >= a.p && p <= b.p) {
      const t = (p - a.p) / (b.p - a.p || 1);
      return {
        top: mixColor(a.top, b.top, t),
        mid: mixColor(a.mid, b.mid, t),
        low: mixColor(a.low, b.low, t),
        sun: mixColor(a.sun, b.sun, t),
      };
    }
  }
  return { top: SKY_KEYS[4].top, mid: SKY_KEYS[4].mid, low: SKY_KEYS[4].low, sun: SKY_KEYS[4].sun };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function formatClock(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatKg(weight) {
  return `${weight.toFixed(2)} kg`;
}

/** The whole frame: sky, lake, fish, line, and the interface above it. */
export function render(ctx, state, nowMs) {
  const p = dayProgress(state);
  drawSky(ctx, state, p, nowMs);
  drawWater(ctx, state, p, nowMs);
  drawFishLayer(ctx, state, nowMs);
  drawRodAndLine(ctx, state, nowMs);
  drawBobber(ctx, state, nowMs);
  if (state.phase === 'title') drawTitle(ctx, state);
  else drawHud(ctx, state, nowMs);
  if (state.phase === 'casting') drawPowerMeter(ctx, state);
  if (state.phase === 'bite') drawBitePrompt(ctx, state, nowMs);
  if (state.phase === 'fight' && state.fight) drawTensionMeter(ctx, state);
  if (state.banner) drawBanner(ctx, state);
  if (state.shopOpen) drawShop(ctx, state);
  if (state.phase === 'dayend') drawDayEnd(ctx, state);
}

function drawSky(ctx, state, p, nowMs) {
  const sky = skyColors(p);
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_TOP);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, WATER_TOP);

  // The sun crosses the sky and sinks at dusk; a pale moon rises after.
  const sunX = 180 + p * 920;
  const sunY = 210 - Math.sin(p * Math.PI) * 130;
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Slow clouds, drifting with the hour.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + nowMs * 0.004 * (1 + i * 0.3)) % 1500) - 110;
    const cy = 56 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 52, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hills and a treeline, darker as dusk falls.
  ctx.fillStyle = p > 0.8 ? '#3a2f52' : '#5d7a52';
  ctx.beginPath();
  ctx.moveTo(0, WATER_TOP);
  ctx.lineTo(0, 236);
  ctx.quadraticCurveTo(320, 168, 640, 228);
  ctx.quadraticCurveTo(960, 182, 1280, 240);
  ctx.lineTo(1280, WATER_TOP);
  ctx.closePath();
  ctx.fill();
  // A few palm silhouettes on the far bank.
  ctx.strokeStyle = p > 0.8 ? '#2c2447' : '#3f5c39';
  ctx.lineWidth = 5;
  for (const [tx, ty, s] of [[1120, 238, 1], [1180, 244, 0.8], [120, 240, 0.9]]) {
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + 8 * s, ty - 34 * s, tx + 2 * s, ty - 52 * s);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let f = 0; f < 5; f += 1) {
      const a = -0.4 - f * 0.45;
      ctx.beginPath();
      ctx.moveTo(tx + 2 * s, ty - 52 * s);
      ctx.quadraticCurveTo(tx + 2 * s + Math.cos(a) * 26 * s, ty - 52 * s + Math.sin(a) * 16 * s, tx + 2 * s + Math.cos(a) * 40 * s, ty - 52 * s + Math.sin(a) * 30 * s);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
  }
}

function drawWater(ctx, state, p, nowMs) {
  const spot = currentSpot(state);
  const grad = ctx.createLinearGradient(0, WATER_TOP, 0, VIEW_H);
  grad.addColorStop(0, spot.waterTint);
  grad.addColorStop(0.5, shade(spot.waterTint, -18));
  grad.addColorStop(1, shade(spot.waterTint, -46));
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_TOP, VIEW_W, VIEW_H - WATER_TOP);

  // The surface: a bright line and slow rolling wavelets.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 8) {
    const y = WATER_TOP + Math.sin(x * 0.02 + nowMs / 700) * 2.5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 4; row += 1) {
    const yBase = WATER_TOP + 52 + row * 88;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 10) {
      const y = yBase + Math.sin(x * 0.015 + nowMs / 900 + row * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Sun glitter on the water at dusk and dawn.
  if (p < 0.12 || p > 0.82) {
    ctx.fillStyle = 'rgba(255,220,150,0.35)';
    for (let i = 0; i < 26; i += 1) {
      const gx = 480 + ((i * 197) % 320);
      const gy = WATER_TOP + 14 + ((i * 89) % 300);
      const w = 14 + ((i * 37) % 30);
      ctx.fillRect(gx, gy + Math.sin(nowMs / 500 + i) * 2, w, 2);
    }
  }

  // Lily pads drift on the calm spots.
  ctx.fillStyle = '#2f7a3d';
  for (const [lx, ly, lr] of [[980, 420, 26], [1040, 470, 20], [330, 620, 24], [880, 600, 18]]) {
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0.3, Math.PI * 2 - 0.3);
    ctx.lineTo(lx, ly);
    ctx.closePath();
    ctx.fill();
  }

  // Reeds on the marsh spot; the deep spot is open water.
  if (state.spotIndex !== 2) {
    ctx.strokeStyle = '#2c6b34';
    ctx.lineWidth = 4;
    const reeds = state.spotIndex === 1 ? 14 : 6;
    for (let i = 0; i < reeds; i += 1) {
      const rx = 30 + i * 26 + (i % 3) * 8;
      const lean = Math.sin(nowMs / 800 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(rx, WATER_BOTTOM + 20);
      ctx.quadraticCurveTo(rx + lean, 420, rx + lean * 2, 330 + (i % 4) * 12);
      ctx.stroke();
    }
  }

  // The pier of the Dermaga spot, jutting into the lake.
  if (state.spotIndex === 0) {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(40, WATER_TOP + 8, 190, 14);
    ctx.fillStyle = '#54371f';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(58 + i * 46, WATER_TOP + 22, 10, 60);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(40, WATER_TOP + 8, 190, 4);
  }
}

function shade(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, v + amount));
  return `rgb(${clamp(r)},${clamp(g)},${clamp(b)})`;
}

function drawFishLayer(ctx, state, nowMs) {
  for (const fish of state.fish) {
    drawFish(ctx, fish, SPECIES[fish.species], nowMs, 1);
  }
  // The hooked fish swims just under the line's end, visible through the water.
  if (state.phase === 'fight' && state.fight && state.bobber) {
    const fish = state.fight.fish;
    const jumping = state.fight.jumpT >= 0;
    const jumpArc = jumping ? Math.sin((0.55 - state.fight.jumpT) / 0.55 * Math.PI) : 0;
    const fy = jumping
      ? state.bobber.y - 46 - jumpArc * 150
      : state.bobber.y + 26;
    const ghost = { ...fish, x: state.bobber.x, y: fy };
    ctx.globalAlpha = jumping ? 1 : 0.85;
    drawFish(ctx, ghost, SPECIES[fish.species], nowMs, jumping ? 1 : 0.9);
    ctx.globalAlpha = 1;
    if (jumping) {
      // Splash rings where the fish broke the surface.
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i += 1) {
        const r = 14 + jumpArc * 30 + i * 12;
        ctx.beginPath();
        ctx.ellipse(state.bobber.x, WATER_TOP + 4, r, r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(state.bobber.x, state.bobber.y + 4, 26 + Math.sin(nowMs / 300) * 4, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** One fish, drawn to look like its species: shape, pattern, fins, tail. */
function drawFish(ctx, fish, species, nowMs, scale) {
  const len = species.length * scale;
  const h = species.pattern === 'eel' ? len * 0.16 : len * 0.42;
  const dir = fish.dir || 1;
  const wiggle = Math.sin(fish.wobble + nowMs / 240) * 0.12;
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(wiggle * dir);
  ctx.scale(dir, 1);

  // Tail.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.62, -h * 0.62);
  ctx.lineTo(-len * 0.62, h * 0.62);
  ctx.closePath();
  ctx.fill();

  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  bodyGrad.addColorStop(0, species.body);
  bodyGrad.addColorStop(1, species.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, len / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dorsal fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -h * 0.42);
  ctx.quadraticCurveTo(0, -h * 0.85, len * 0.16, -h * 0.4);
  ctx.closePath();
  ctx.fill();

  // Species pattern.
  if (species.pattern === 'stripes') {
    ctx.strokeStyle = 'rgba(40,70,90,0.55)';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * len * 0.09, -h * 0.32);
      ctx.lineTo(i * len * 0.09 - 4, h * 0.32);
      ctx.stroke();
    }
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = 'rgba(30,45,20,0.5)';
    for (const [sx, sy, sr] of [[-0.2, -0.1, 4], [0.05, 0.12, 5], [0.22, -0.12, 3.5], [-0.02, -0.18, 3]]) {
      ctx.beginPath();
      ctx.arc(sx * len, sy * h, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'koi') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [sx, sy, sr] of [[-0.15, -0.08, 7], [0.12, 0.1, 6], [0.28, -0.05, 4]]) {
      ctx.beginPath();
      ctx.arc(sx * len, sy * h, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(200,60,30,0.7)';
    ctx.beginPath();
    ctx.arc(0.02 * len, -0.05 * h, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === 'whiskers') {
    ctx.strokeStyle = '#d8d8c8';
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.42, side * 2);
      ctx.quadraticCurveTo(len * 0.58, side * 8, len * 0.66, side * 16);
      ctx.stroke();
    }
  } else if (species.pattern === 'eel') {
    ctx.strokeStyle = 'rgba(60,45,15,0.6)';
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * len * 0.07, -h * 0.3);
      ctx.lineTo(i * len * 0.07 - 3, h * 0.3);
      ctx.stroke();
    }
  }

  // Eye.
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.arc(len * 0.32, -h * 0.1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(len * 0.32 + 1, -h * 0.1 - 1, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRodAndLine(ctx, state, nowMs) {
  const tension = state.fight ? tensionFraction(state.fight) : 0;
  const bend = state.phase === 'fight' ? 26 + tension * 55 : 0;
  const tipX = 205 - bend * 0.4;
  const tipY = 560 - bend * 0.55;
  // The angler's rod, rising from the bank at bottom-left.
  ctx.strokeStyle = '#7a4a26';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(ROD_BASE_X, ROD_BASE_Y);
  ctx.quadraticCurveTo(185, 620, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#a8763e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ROD_BASE_X, ROD_BASE_Y);
  ctx.quadraticCurveTo(185, 620, tipX, tipY);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.arc(168, 636, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8a24a';
  ctx.beginPath();
  ctx.arc(168, 636, 5, 0, Math.PI * 2);
  ctx.fill();

  // The line: taut in a fight, sagging while the bobber floats. When the fish
  // jumps, the line follows it out of the water.
  let end = state.bobber ? { x: state.bobber.x, y: state.bobber.y } : null;
  if (end && state.phase === 'fight' && state.fight && state.fight.jumpT >= 0) {
    const jumpArc = Math.sin((0.55 - state.fight.jumpT) / 0.55 * Math.PI);
    end = { x: end.x, y: end.y - 46 - jumpArc * 150 };
  }
  if (end) {
    const slack = state.phase === 'fight' ? 6 + (1 - tension) * 10 : 34;
    const midX = (tipX + end.x) / 2;
    const midY = Math.min(tipY, end.y) - slack + Math.max(0, (end.y - tipY) * 0.5);
    ctx.strokeStyle = state.phase === 'fight' && tensionZone(state.fight) === 'risky' ? '#ff5a4a' : 'rgba(240,240,230,0.9)';
    ctx.lineWidth = state.phase === 'fight' ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY, end.x, end.y - 4);
    ctx.stroke();
    // Tension trembles the line.
    if (state.phase === 'fight') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.1) {
        const qx = (1 - t) * (1 - t) * tipX + 2 * (1 - t) * t * midX + t * t * end.x;
        const qy = (1 - t) * (1 - t) * tipY + 2 * (1 - t) * t * midY + t * t * (end.y - 4);
        const wob = Math.sin(nowMs / 90 + t * 18) * tension * 3;
        if (t === 0) ctx.moveTo(qx, qy + wob);
        else ctx.lineTo(qx, qy + wob);
      }
      ctx.stroke();
    }
  }
}

function drawBobber(ctx, state, nowMs) {
  const bobber = state.bobber;
  if (!bobber || state.phase === 'fight') return;
  const dip = bobber.twitch > 0.4 ? 5 : 0;
  const x = bobber.x;
  const y = bobber.y + dip;
  // Ripple rings where the bobber sits.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 2; i += 1) {
    const r = 12 + ((nowMs / 600 + i * 0.5) % 1) * 22;
    ctx.globalAlpha = 0.45 * (1 - ((nowMs / 600 + i * 0.5) % 1));
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // The float: red top, white belly, a little stem.
  ctx.fillStyle = '#e33d2e';
  ctx.beginPath();
  ctx.arc(x, y - 6, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f7f3e8';
  ctx.beginPath();
  ctx.arc(x, y - 6, 7, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 13);
  ctx.lineTo(x, y - 20);
  ctx.stroke();
  if (bobber.twitch > 0.3) {
    text(ctx, '…', x + 16, y - 14, 16, '#ffffff', 'left', '700');
  }
}

function drawHud(ctx, state, nowMs) {
  // Top bar.
  ctx.fillStyle = 'rgba(12,20,28,0.72)';
  ctx.fillRect(0, 0, VIEW_W, 52);
  text(ctx, '🎣 TELAGA SENJA', 16, 27, 20, '#ffd98a', 'left', '800', 'Georgia, serif');
  text(ctx, `Hari ${state.day}`, 210, 27, 14, '#cfe8ef', 'left', '600');
  // Clock: a little day arc with the sun's position.
  const p = dayProgress(state);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(330, 34, 12, Math.PI, 0);
  ctx.stroke();
  const sunA = Math.PI + p * Math.PI;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(330 + Math.cos(sunA) * 12, 34 + Math.sin(sunA) * 12, 5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, formatClock(state.minutes), 352, 27, 15, '#ffffff', 'left', '700');

  // Spot buttons.
  SPOTS.forEach((spot, i) => {
    const x = 430 + i * 128;
    const active = state.spotIndex === i;
    ctx.fillStyle = active ? '#e8a13c' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, 10, 118, 32, 8);
    ctx.fill();
    text(ctx, `${i + 1} · ${spot.name}`, x + 59, 27, 13, active ? '#241708' : '#eaf6f8', 'center', '700');
  });

  // Coins and the day's worth (the full log lives in the side panel).
  text(ctx, `🪙 ${state.coins} koin`, 1264, 27, 16, '#ffd76a', 'right', '800');

  drawLogPanel(ctx, state);

  // Bottom hints.
  ctx.fillStyle = 'rgba(12,20,28,0.55)';
  ctx.fillRect(0, VIEW_H - 30, VIEW_W, 30);
  const hints = state.phase === 'waiting'
    ? 'Tunggu ikan menggigit… klik / spasi saat pelampung tenggelam!'
    : state.phase === 'fight'
      ? 'TAHAN klik / spasi untuk menggulung — jaga tegangan di zona hijau!'
      : 'Tahan klik untuk mengisi lemparan, lepas untuk melempar  •  1/2/3 ganti spot  •  B toko  •  M suara';
  text(ctx, hints, 640, VIEW_H - 15, 13, '#eaf6f8', 'center', '500');

  // Gear strip, bottom-left above the hints.
  const rod = currentRod(state);
  const line = currentLine(state);
  const bait = currentBait(state);
  text(ctx, `${rod.name}  •  ${line.name}  •  ${bait.name}`, 16, VIEW_H - 52, 13, 'rgba(255,255,255,0.85)', 'left', '600');
}

function drawLogPanel(ctx, state) {
  const x = 968;
  const y = 64;
  const w = 296;
  const h = 226;
  ctx.fillStyle = 'rgba(12,20,28,0.66)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  text(ctx, 'LOG HARI INI — HASIL MEMANCING', x + 14, y + 18, 12, '#ffd98a', 'left', '800');
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 32);
  ctx.lineTo(x + w - 14, y + 32);
  ctx.stroke();
  if (state.log.length === 0) {
    text(ctx, 'Belum ada tangkapan.', x + 14, y + 58, 13, '#9fb8c0', 'left', '500');
    text(ctx, 'Lempar kailmu dan tunggu', x + 14, y + 80, 13, '#9fb8c0', 'left', '500');
    text(ctx, 'gigitan pertama.', x + 14, y + 100, 13, '#9fb8c0', 'left', '500');
  } else {
    state.log.slice(0, 5).forEach((entry, i) => {
      const ey = y + 54 + i * 26;
      text(ctx, `${entry.name}`, x + 14, ey, 13, '#ffffff', 'left', '700');
      text(ctx, `${formatKg(entry.weight)}`, x + 150, ey, 13, '#cfe8ef', 'left', '500');
      text(ctx, `+${entry.value} koin`, x + w - 14, ey, 13, '#ffd76a', 'right', '700');
    });
  }
  const summary = daySummary(state);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + h - 36);
  ctx.lineTo(x + w - 14, y + h - 36);
  ctx.stroke();
  text(ctx, `Total: ${summary.catches} ekor · ${summary.weight.toFixed(2)} kg`, x + 14, y + h - 18, 13, '#ffffff', 'left', '700');
  text(ctx, `+${summary.coins} koin`, x + w - 14, y + h - 18, 13, '#ffd76a', 'right', '800');
}

function drawPowerMeter(ctx, state) {
  const x = 40;
  const y = 560;
  const w = 260;
  const h = 20;
  ctx.fillStyle = 'rgba(12,20,28,0.7)';
  roundRect(ctx, x - 8, y - 26, w + 16, 62, 10);
  ctx.fill();
  text(ctx, 'TENAGA LEMPARAN — lepas untuk melempar', x, y - 12, 12, '#ffd98a', 'left', '700');
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const power = state.cast.power / 100;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7ec850');
  grad.addColorStop(0.6, '#e8c13c');
  grad.addColorStop(1, '#e85a3c');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(4, w * power), h, 6);
  ctx.fill();
  // The aim marker follows the mouse.
  text(ctx, `Bidik: ${Math.round(state.mouse.x)}, ${Math.round(state.mouse.y)}`, x, y + 34, 12, '#cfe8ef', 'left', '500');
}

function drawBitePrompt(ctx, state, nowMs) {
  if (!state.bobber) return;
  const blink = Math.floor(nowMs / 180) % 2 === 0;
  const x = state.bobber.x;
  const y = state.bobber.y - 78;
  if (blink) {
    ctx.fillStyle = '#ffdf3c';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '!', x, y + 1, 34, '#a33d00', 'center', '900');
  }
  text(ctx, 'GIGITAN! KLIK / SPASI SEKARANG!', 640, 120, 24, '#ffffff', 'center', '900');
  const remain = state.bite ? Math.max(0, state.bite.window) : 0;
  ctx.fillStyle = 'rgba(12,20,28,0.6)';
  roundRect(ctx, 540, 140, 200, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffdf3c';
  roundRect(ctx, 540, 140, 200 * (remain / 1.2), 10, 5);
  ctx.fill();
}

function drawTensionMeter(ctx, state) {
  const fight = state.fight;
  const x = 340;
  const y = 606;
  const w = 600;
  const h = 26;
  ctx.fillStyle = 'rgba(12,20,28,0.72)';
  roundRect(ctx, x - 14, y - 34, w + 28, 96, 12);
  ctx.fill();
  text(ctx, 'TEGANGAN SENAR', x, y - 18, 12, '#ffd98a', 'left', '800');
  text(ctx, tensionZone(fight) === 'safe' ? 'Zona hijau — gulung terus!' : tensionZone(fight) === 'risky' ? 'AWAS! Senar hampir putus — lepas!' : 'Terlalu kendur — ikan bisa lepas!', x + w, y - 18, 12, tensionZone(fight) === 'risky' ? '#ff8a7a' : '#cfe8ef', 'right', '700');
  // Track with the green zone marked.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  const safeX = x + (TENSION_SAFE_LOW / fight.lineSnapAt) * w;
  const safeW = ((TENSION_SAFE_HIGH - TENSION_SAFE_LOW) / fight.lineSnapAt) * w;
  ctx.fillStyle = 'rgba(110,220,110,0.55)';
  ctx.fillRect(safeX, y, safeW, h);
  // The needle.
  const frac = tensionFraction(fight);
  const nx = x + frac * w;
  ctx.fillStyle = frac > TENSION_SAFE_HIGH / fight.lineSnapAt ? '#ff5a4a' : '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, y - 6);
  ctx.lineTo(nx - 7, y - 16);
  ctx.lineTo(nx + 7, y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(nx - 2, y, 4, h);
  // Stamina bar: how tired the fish is.
  text(ctx, `DAYA IKAN ${SPECIES[fight.species].name}`, x, y + 44, 12, '#ffd98a', 'left', '800');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y + 54, w, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#7ec850';
  roundRect(ctx, x, y + 54, w * (1 - fight.stamina / 100), 10, 5);
  ctx.fill();
  text(ctx, `${Math.round(fight.distance)} m`, x + w, y + 44, 12, '#cfe8ef', 'right', '700');
}

function drawBanner(ctx, state) {
  const banner = state.banner;
  if (!banner) return;
  const alpha = Math.min(1, banner.t * 4);
  ctx.globalAlpha = alpha;
  const w = 520;
  const h = 150;
  const x = (VIEW_W - w) / 2;
  const y = 150;
  ctx.fillStyle = 'rgba(12,20,28,0.85)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  text(ctx, banner.title, 640, y + 34, 26, '#ffd98a', 'center', '900', 'Georgia, serif');
  text(ctx, banner.sub, 640, y + 72, 16, '#ffffff', 'center', '600');
  if (banner.sub2) text(ctx, banner.sub2, 640, y + 100, 14, '#cfe8ef', 'center', '500');
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,14,24,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'TELAGA SENJA', 640, 210, 72, '#ffd98a', 'center', '900', 'Georgia, serif');
  text(ctx, 'Memancing di danau saat senja — baca airnya, jaga senarmu,', 640, 282, 20, '#ffffff', 'center', '500');
  text(ctx, 'dan bawa pulang tangkapan terbaik hari ini.', 640, 310, 20, '#ffffff', 'center', '500');
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) text(ctx, '▶  KLIK UNTUK MULAI MEMANCING', 640, 400, 24, '#ffdf3c', 'center', '800');
  text(ctx, 'Tahan klik untuk mengisi lemparan • Lepas untuk melempar • Klik saat pelampung tenggelam', 640, 470, 15, '#d8ecf3', 'center', '500');
  text(ctx, 'Tahan klik/spasi saat bertarung — jaga tegangan di zona hijau • B toko • 1/2/3 ganti spot', 640, 496, 15, '#d8ecf3', 'center', '500');
  if (state.stats.bestWeight > 0) {
    text(ctx, `Tangkapan terbaikmu: ${state.stats.bestSpecies} ${state.stats.bestWeight.toFixed(2)} kg`, 640, 548, 15, '#ffd98a', 'center', '700');
  }
}

function drawShop(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 780;
  const h = 500;
  const x = (VIEW_W - w) / 2;
  const y = 110;
  ctx.fillStyle = '#16222c';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  text(ctx, 'TOKO PANCING PAK DARMO', 640, y + 34, 26, '#ffd98a', 'center', '900', 'Georgia, serif');
  text(ctx, `Koinmu: ${state.coins}  •  Tutup dengan B atau Esc`, 640, y + 64, 14, '#cfe8ef', 'center', '600');
  // Tabs.
  const tabs = [{ id: 'rod', name: 'Joran' }, { id: 'line', name: 'Senar' }, { id: 'bait', name: 'Umpan' }];
  tabs.forEach((tab, i) => {
    const tx = x + 24 + i * 150;
    const active = state.shopTab === tab.id;
    ctx.fillStyle = active ? '#e8a13c' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, tx, y + 88, 138, 36, 8);
    ctx.fill();
    text(ctx, tab.name, tx + 69, y + 107, 15, active ? '#241708' : '#eaf6f8', 'center', '700');
  });
  // Rows.
  const rows = shopRows(state);
  rows.forEach((row, i) => {
    const ry = y + 144 + i * 108;
    ctx.fillStyle = row.equipped ? 'rgba(232,161,60,0.18)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x + 24, ry, w - 48, 94, 10);
    ctx.fill();
    ctx.strokeStyle = row.equipped ? '#e8a13c' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + 24, ry, w - 48, 94, 10);
    ctx.stroke();
    text(ctx, row.item.name, x + 44, ry + 24, 18, '#ffffff', 'left', '800');
    text(ctx, row.item.desc, x + 44, ry + 50, 13, '#b8ccd4', 'left', '500');
    const price = row.owned ? (row.equipped ? 'DIPAKAI ✓' : 'Klik untuk memakai') : `${row.item.price} koin`;
    text(ctx, price, x + w - 44, ry + 30, 15, row.owned ? '#7ec850' : '#ffd76a', 'right', '800');
    if (row.kind === 'rod') text(ctx, `Lemparan +${Math.round(row.item.castBonus * 100)}% · Gulungan ×${row.item.reelBonus}`, x + 44, ry + 74, 12, '#8fb8c4', 'left', '500');
    if (row.kind === 'line') text(ctx, `Putus di tegangan ${row.item.snapAt}`, x + 44, ry + 74, 12, '#8fb8c4', 'left', '500');
    if (row.kind === 'bait') text(ctx, row.item.perCast === 0 ? 'Gratis selamanya' : `${row.item.perCast} koin per lemparan · daya tarik ×${row.item.attract}`, x + 44, ry + 74, 12, '#8fb8c4', 'left', '500');
  });
  if (state.banner) drawBanner(ctx, state);
}

function drawDayEnd(ctx, state) {
  ctx.fillStyle = 'rgba(10,14,24,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 620;
  const h = 420;
  const x = (VIEW_W - w) / 2;
  const y = 150;
  ctx.fillStyle = '#16222c';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  const summary = daySummary(state);
  text(ctx, 'SENJA TURUN — HARI SELESAI', 640, y + 44, 26, '#ffd98a', 'center', '900', 'Georgia, serif');
  text(ctx, `Hari ${state.day} di Telaga Senja`, 640, y + 80, 15, '#cfe8ef', 'center', '500');
  const lines = [
    [`Tangkapan`, `${summary.catches} ekor`],
    [`Total berat`, `${summary.weight.toFixed(2)} kg`],
    [`Koin hari ini`, `+${summary.coins} koin`],
    [`Koinmu sekarang`, `${state.coins} koin`],
  ];
  lines.forEach(([label, value], i) => {
    const ly = y + 130 + i * 40;
    text(ctx, label, x + 60, ly, 17, '#d8ecf3', 'left', '600');
    text(ctx, value, x + w - 60, ly, 17, '#ffd76a', 'right', '800');
  });
  if (summary.best) {
    text(ctx, `Tangkapan terbaik: ${summary.best.name} — ${summary.best.weight.toFixed(2)} kg (+${summary.best.value} koin)`, 640, y + 300, 15, '#ffffff', 'center', '700');
  }
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) text(ctx, 'Tekan R atau klik untuk hari berikutnya', 640, y + 360, 18, '#ffdf3c', 'center', '800');
}
