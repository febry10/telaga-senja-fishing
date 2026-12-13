// Telaga Senja — casting: aim with the mouse, hold to charge the throw,
// release to send the line arcing into the water. Gear changes the cast:
// a better rod throws further with the same effort.
import { WATER_TOP, WATER_BOTTOM, WATER_LEFT, WATER_RIGHT } from './fish.js';

export const ROD_BASE_X = 150;
export const ROD_BASE_Y = 668;
export const ROD_TIP_X = 205;
export const ROD_TIP_Y = 560;

/** Where the bobber may land: the fishable water, never the bank or the reeds. */
export function clampCastTarget(x, y) {
  return {
    x: Math.min(WATER_RIGHT - 30, Math.max(WATER_LEFT + 60, x)),
    y: Math.min(WATER_BOTTOM - 24, Math.max(WATER_TOP + 26, y)),
  };
}

/** How far a cast of this power flies, in pixels from the rod tip. */
export function castDistance(power, rod) {
  const base = 260 + power * 620;
  return base * (1 + rod.castBonus);
}

/** Start charging a cast: the power meter swings until the player lets go. */
export function startCharging(state) {
  state.cast.charging = true;
  state.cast.power = 0;
  state.cast.direction = 1;
  state.phase = 'casting';
}

/** The power meter swings 0 -> 100 -> 0 while held: timing is the skill. */
export function stepCharging(state, dt) {
  if (!state.cast.charging) return;
  state.cast.power += state.cast.direction * 118 * dt;
  if (state.cast.power >= 100) { state.cast.power = 100; state.cast.direction = -1; }
  if (state.cast.power <= 0) { state.cast.power = 0; state.cast.direction = 1; }
}

/**
 * Release the cast. The line arcs from the rod tip toward the aim point and
 * the bobber lands where the power carries it; a weak cast drops short, a
 * full one can reach the deep water where the big fish live.
 */
export function releaseCast(state, rod) {
  const aim = clampCastTarget(state.mouse.x, state.mouse.y);
  const power = Math.max(8, state.cast.power) / 100;
  const distance = castDistance(power, rod);
  const dx = aim.x - ROD_TIP_X;
  const dy = aim.y - ROD_TIP_Y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = Math.min(1, distance / len);
  const landX = ROD_TIP_X + dx * reach;
  const landY = ROD_TIP_Y + dy * reach;
  state.cast.charging = false;
  state.bobber = {
    x: landX,
    y: landY,
    targetY: landY,
    settled: false,
    settleT: 0,
    twitch: 0,
    arcT: 0,
    arcFromX: ROD_TIP_X,
    arcFromY: ROD_TIP_Y,
    arcToX: landX,
    arcToY: landY,
  };
  state.phase = 'waiting';
  state.stats.casts += 1;
  return state.bobber;
}

/** The bobber flies its arc, splashes down, then bobs on the water. */
export function stepBobber(state, dt) {
  const bobber = state.bobber;
  if (!bobber) return;
  if (!bobber.settled) {
    bobber.arcT += dt * 1.9;
    if (bobber.arcT >= 1) {
      bobber.arcT = 1;
      bobber.settled = true;
      bobber.settleT = 0.5;
    }
    const t = bobber.arcT;
    bobber.x = bobber.arcFromX + (bobber.arcToX - bobber.arcFromX) * t;
    const arcHeight = 170 * (1 - Math.abs(bobber.arcToX - bobber.arcFromX) / 900);
    bobber.y = bobber.arcFromY + (bobber.arcToY - bobber.arcFromY) * t - Math.sin(t * Math.PI) * arcHeight;
  } else {
    if (bobber.settleT > 0) bobber.settleT -= dt;
    bobber.y = bobber.targetY + Math.sin(performance.now() / 480) * 2.5;
    bobber.twitch = Math.max(0, bobber.twitch - dt * 1.4);
  }
}

/** Where the bobber is on its arc right now, for the line renderer. */
export function bobberArcPoint(bobber) {
  if (!bobber) return null;
  if (bobber.settled) return { x: bobber.x, y: bobber.y };
  return { x: bobber.x, y: bobber.y };
}
