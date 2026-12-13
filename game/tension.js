// Telaga Senja — the fight: tension, not mashing.
// Holding the reel raises tension and wears the fish down; letting go drops
// tension and lets the fish rest. Too much tension snaps the line, too little
// for too long lets the fish slip off. A catch is read, not mashed.
// Pure step function — no canvas, no DOM — so it can be tested headlessly.

/** The green zone: tension that reels without risking the line. */
export const TENSION_SAFE_LOW = 30;
export const TENSION_SAFE_HIGH = 70;
/** Slack this long and the hook works loose. */
export const SLACK_ESCAPE_SECONDS = 2.5;

/**
 * Start a fight with a hooked fish.
 * distance: how far out the fish is (metres of line); stamina 100 drains as
 * the fish is reeled in the green zone; runs and jumps are the fish fighting back.
 */
export function startFight(fish, species, rod, line, rand) {
  return {
    fish,
    species: species.id,
    tension: 42,
    stamina: 100,
    distance: 26 + rand() * 14,
    slackTime: 0,
    runTime: 0,
    runDirection: 1,
    nextRunIn: 1.2 + rand() * 2.2,
    jumpT: -1,
    jumpCooldown: 2 + rand() * 3,
    elapsed: 0,
    lineSnapAt: line.snapAt,
    reelPower: rod.reelBonus,
    fightPower: species.fight,
    events: [],
  };
}

/**
 * One step of the fight. `reeling` is true while the player holds the reel.
 * Returns one of: null (still fighting), 'caught', 'snapped', 'escaped'.
 * Every dramatic moment is pushed to fight.events for the renderer and sound.
 */
export function stepFight(fight, dt, reeling) {
  fight.elapsed += dt;
  fight.events.length = 0;

  // The fish picks its moments: a run pulls hard and drags line out.
  fight.nextRunIn -= dt;
  if (fight.nextRunIn <= 0 && fight.runTime <= 0) {
    fight.runTime = 0.9 + Math.random() * 1.4;
    fight.runDirection = Math.random() < 0.5 ? -1 : 1;
    fight.nextRunIn = 2.5 + Math.random() * 3.5;
    fight.events.push('run');
  }
  if (fight.runTime > 0) {
    fight.runTime -= dt;
    fight.tension += 26 * fight.fightPower * dt;
    fight.distance += 3.2 * fight.fightPower * dt;
    if (fight.runTime <= 0) fight.events.push('runEnd');
  }

  // A jump: the fish leaves the water, tension spikes, then slackens.
  fight.jumpCooldown -= dt;
  if (fight.jumpCooldown <= 0 && fight.jumpT < 0) {
    fight.jumpT = 0.55;
    fight.jumpCooldown = 4 + Math.random() * 4;
    fight.events.push('jump');
  }
  if (fight.jumpT >= 0) {
    fight.jumpT -= dt;
    fight.tension += 14 * fight.fightPower * dt;
  }

  if (reeling) {
    fight.tension += 34 * fight.reelPower * dt;
    fight.distance -= 4.6 * fight.reelPower * dt;
    // Reeling inside the green zone is what tires the fish out.
    if (fight.tension >= TENSION_SAFE_LOW && fight.tension <= TENSION_SAFE_HIGH) {
      fight.stamina -= 13 * dt;
    } else if (fight.tension > TENSION_SAFE_HIGH) {
      fight.stamina -= 5 * dt;
    } else {
      fight.stamina -= 2 * dt;
    }
    fight.slackTime = 0;
  } else {
    fight.tension -= 30 * dt;
    fight.distance += 1.1 * dt;
    if (fight.tension < 12) {
      fight.slackTime += dt;
      if (fight.slackTime > SLACK_ESCAPE_SECONDS) return 'escaped';
    } else {
      fight.slackTime = 0;
    }
  }

  // The line only holds so much: past the snap point it is gone.
  if (fight.tension >= fight.lineSnapAt) return 'snapped';
  fight.tension = Math.max(0, Math.min(fight.lineSnapAt, fight.tension));
  fight.distance = Math.max(4, Math.min(60, fight.distance));

  if (fight.stamina <= 0 || fight.distance <= 4) return 'caught';
  return null;
}

/** 0..1: how worn out the fish is — drives the catch bar and the fish's fight. */
export function weariness(fight) {
  return Math.min(1, Math.max(0, 1 - fight.stamina / 100));
}

/** 0..1: tension as a fraction of the line's breaking point. */
export function tensionFraction(fight) {
  return Math.min(1, Math.max(0, fight.tension / fight.lineSnapAt));
}

/** 'safe' | 'risky' | 'slack': what the tension meter should shout. */
export function tensionZone(fight) {
  if (fight.tension < TENSION_SAFE_LOW) return 'slack';
  if (fight.tension > TENSION_SAFE_HIGH) return 'risky';
  return 'safe';
}
