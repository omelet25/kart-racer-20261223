// Race simulation: twelve karts, three laps, drift-charged boosts, flower
// gates, position-weighted items and a line-following rival field. The
// renderer reads this state; nothing here knows about pixels.

import { RACERS, GRID_SIZE } from './racers.js';
import { LAPS_PER_RACE } from './courses.js';
import { rollItem, itemById, seededRandom } from './items.js';
import { buildTrack, segmentAt, segmentIndexAt, SEGMENT_LENGTH, MAX_SPEED } from './track.js';

export const COUNTDOWN_SECONDS = 3.4;

function makeKart(racerIndex, gridSlot, isPlayer, random) {
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  return {
    racerIndex,
    isPlayer,
    gridSlot,
    // Staggered grid behind the line: two columns, front row nearest it.
    dist: -(row * 2.1 + 1.6) * SEGMENT_LENGTH,
    x: col === 0 ? -0.42 : 0.42,
    speed: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    place: gridSlot + 1,
    spinTimer: 0,
    spinAngle: 0,
    boostTimer: 0,
    boostPower: 1,
    shieldTimer: 0,
    ghostTimer: 0,
    slowTimer: 0,
    item: null,
    rouletteTimer: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    driftTier: 0,
    steerVisual: 0,
    offroad: false,
    aiLane: (col === 0 ? -0.42 : 0.42) + (random() - 0.5) * 0.3,
    aiPhase: random() * Math.PI * 2,
    aiItemTimer: 5 + random() * 9,
    lastSegment: -1,
    lapStart: 0,
    bestLap: null,
    lastLapTime: null,
  };
}

export function createRace({ course, mode, playerIndex, seed }) {
  const random = seededRandom(seed || 1234567);
  const track = buildTrack(course);
  // Grid order: rivals shuffled by skill with noise, player starts eighth so
  // the opening corners have a pack to chase and a pack to defend from.
  const order = RACERS.map((_, i) => i).filter((i) => i !== playerIndex);
  order.sort((a, b) => (RACERS[b].skill + random() * 0.05) - (RACERS[a].skill + random() * 0.05));
  const karts = [];
  let rivalCursor = 0;
  for (let slot = 0; slot < GRID_SIZE; slot++) {
    if (slot === 7) {
      karts.push(makeKart(playerIndex, slot, true, random));
    } else {
      karts.push(makeKart(order[rivalCursor++], slot, false, random));
    }
  }
  if (mode === 'timetrial') {
    for (const kart of karts) if (!kart.isPlayer) kart.dist = -100000 - kart.gridSlot * 1000;
  }
  const race = {
    course,
    mode,
    track,
    karts,
    player: karts.find((kart) => kart.isPlayer),
    random,
    phase: 'countdown',
    countdown: COUNTDOWN_SECONDS,
    countBeep: 4,
    time: 0,
    particles: [],
    projectiles: [],
    traps: [],
    message: '',
    messageTimer: 0,
    shake: 0,
    events: [],
    finishCount: 0,
  };
  updatePlaces(race);
  return race;
}

export function raceDistance(race) {
  return race.track.length * LAPS_PER_RACE;
}

function updatePlaces(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  sorted.forEach((kart, i) => { kart.place = i + 1; });
  race.standings = sorted;
}

function say(race, text, seconds = 1.6) {
  race.message = text;
  race.messageTimer = seconds;
}

function spawnParticles(race, kart, kind, count) {
  for (let i = 0; i < count; i++) {
    race.particles.push({
      kind,
      dist: kart.dist - 120 + race.random() * 60,
      x: kart.x + (race.random() - 0.5) * 0.34,
      vx: (race.random() - 0.5) * 0.9,
      life: 0.45 + race.random() * 0.4,
      age: 0,
      size: 0.5 + race.random() * 0.9,
    });
  }
  if (race.particles.length > 420) race.particles.splice(0, race.particles.length - 420);
}

function spinKart(race, kart, source) {
  if (kart.finished || kart.spinTimer > 0) return;
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    race.events.push({ type: 'shieldBlock', kart });
    if (kart.isPlayer) say(race, 'Leaf Shield blocked it!');
    spawnParticles(race, kart, 'leaf', 10);
    return;
  }
  if (kart.ghostTimer > 0) return;
  kart.spinTimer = 1.15;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftTier = 0;
  race.events.push({ type: 'hit', kart, source });
  if (kart.isPlayer) {
    say(race, 'Spun out!');
    race.shake = 0.5;
  }
  spawnParticles(race, kart, 'star', 12);
}

function grantBoost(race, kart, seconds, power) {
  kart.boostTimer = Math.max(kart.boostTimer, seconds);
  kart.boostPower = Math.max(kart.boostPower, power);
  if (kart.isPlayer) race.events.push({ type: 'boost', kart });
  spawnParticles(race, kart, 'petal', 8);
}

// Fire the held item. Player and rivals share this path, so every item the
// HUD promises is one the field can also use against you.
export function useItem(race, kart) {
  if (!kart.item || kart.spinTimer > 0 || race.phase !== 'racing') return false;
  const item = itemById(kart.item);
  kart.item = null;
  race.events.push({ type: 'launch', kart, item: item.id });
  if (item.kind === 'boost') {
    grantBoost(race, kart, 1.15, 1.32);
  } else if (item.kind === 'gust') {
    grantBoost(race, kart, 1.5, 1.36);
    kart.shieldTimer = Math.max(kart.shieldTimer, 1.6);
  } else if (item.kind === 'golden') {
    grantBoost(race, kart, 2.6, 1.42);
    kart.shieldTimer = Math.max(kart.shieldTimer, 3.2);
    if (kart.isPlayer) say(race, 'Golden Seed!');
  } else if (item.kind === 'shield') {
    kart.shieldTimer = 9;
  } else if (item.kind === 'mist') {
    kart.ghostTimer = 4;
    grantBoost(race, kart, 1.8, 1.3);
  } else if (item.kind === 'rain') {
    let soaked = 0;
    for (const rival of race.karts) {
      if (rival !== kart && !rival.finished && rival.dist > kart.dist) {
        rival.slowTimer = Math.max(rival.slowTimer, 2.6);
        soaked++;
      }
    }
    if (kart.isPlayer) say(race, soaked ? `Rain Barrel soaked ${soaked} rivals!` : 'Rain Barrel!');
    spawnParticles(race, kart, 'rain', 22);
  } else if (item.kind === 'projectile' || item.kind === 'homing') {
    race.projectiles.push({
      kind: item.kind,
      owner: kart,
      dist: kart.dist + 340,
      x: kart.x,
      speed: kart.speed + MAX_SPEED * 0.55,
      life: item.kind === 'homing' ? 4.5 : 3,
    });
  } else if (item.kind === 'trap') {
    race.traps.push({
      kind: item.id,
      owner: kart,
      dist: kart.dist - 420,
      x: kart.x,
      armTimer: 0.8,
      life: 40,
    });
  }
  return true;
}

function pickupBoxes(race, kart) {
  if (race.mode === 'timetrial') return;
  const segment = segmentAt(race.track, kart.dist);
  if (!segment.boxes || kart.item || kart.rouletteTimer > 0) return;
  for (let i = 0; i < segment.boxes.length; i++) {
    if (segment.boxTaken[i]) continue;
    if (Math.abs(kart.x - segment.boxes[i]) < 0.34) {
      segment.boxTaken[i] = true;
      segment.boxTimer = 6;
      kart.rouletteTimer = kart.isPlayer ? 0.75 : 0.4;
      if (kart.isPlayer) race.events.push({ type: 'pickup', kart });
      spawnParticles(race, kart, 'sparkle', 7);
      return;
    }
  }
}

function crossGate(race, kart, segment) {
  if (!segment.gate) return;
  if (kart.drifting && kart.driftCharge > 0.25) {
    kart.driftCharge += 0.85;
    grantBoost(race, kart, 0.55, 1.3);
    spawnParticles(race, kart, 'petal', 16);
    if (kart.isPlayer) {
      say(race, 'Bloom Gate! Drift charged!');
      race.events.push({ type: 'gate', kart });
    }
  } else if (kart.isPlayer && kart.speed > MAX_SPEED * 0.5) {
    say(race, 'Drift through Bloom Gates to charge them', 1.2);
  }
}

function updatePlayer(race, input, dt) {
  const kart = race.player;
  const racer = RACERS[kart.racerIndex];
  const segment = segmentAt(race.track, kart.dist);
  const speedRatio = kart.speed / MAX_SPEED;
  kart.offroad = Math.abs(kart.x) > 1.02;

  if (kart.spinTimer > 0) {
    kart.speed = Math.max(MAX_SPEED * 0.12, kart.speed - MAX_SPEED * 1.5 * dt);
  } else {
    const boostCap = kart.boostTimer > 0 ? kart.boostPower : 1;
    let cap = MAX_SPEED * racer.speed * boostCap;
    if (kart.offroad && kart.boostTimer <= 0) cap = Math.min(cap, MAX_SPEED * 0.42);
    if (kart.slowTimer > 0) cap *= 0.72;
    if (input.accelerate) {
      kart.speed += MAX_SPEED * 0.34 * racer.accel * dt * (kart.boostTimer > 0 ? 1.7 : 1);
    } else if (input.brake) {
      kart.speed -= MAX_SPEED * 0.85 * dt;
    } else {
      kart.speed -= MAX_SPEED * 0.14 * dt;
    }
    if (kart.speed > cap) kart.speed = Math.max(cap, kart.speed - MAX_SPEED * 0.9 * dt);
    kart.speed = Math.max(0, kart.speed);

    // Drift: hold the button while steering at speed to slide and charge;
    // release to spend the charge as a boost. Three spark tiers.
    const wantsDrift = input.drift && Math.abs(input.steer) > 0.25 && speedRatio > 0.42;
    if (wantsDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(input.steer);
      kart.driftCharge = 0;
      kart.driftTier = 0;
    }
    if (kart.drifting) {
      if (!input.drift || speedRatio < 0.3) {
        if (kart.driftTier > 0) {
          grantBoost(race, kart, 0.45 + kart.driftTier * 0.42, 1.26 + kart.driftTier * 0.06);
          say(race, kart.driftTier >= 3 ? 'Petal boost!' : 'Drift boost!', 0.9);
        }
        kart.drifting = false;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      } else {
        kart.driftCharge += dt;
        const tier = kart.driftCharge > 2.4 ? 3 : kart.driftCharge > 1.35 ? 2 : kart.driftCharge > 0.55 ? 1 : 0;
        if (tier > kart.driftTier) {
          kart.driftTier = tier;
          race.events.push({ type: 'driftTier', kart, tier });
        }
        kart.speed -= MAX_SPEED * 0.045 * dt;
        spawnParticles(race, kart, tier >= 3 ? 'petal' : tier === 2 ? 'gold' : 'spark', 2);
      }
    }

    const steerPower = (kart.drifting ? 2.65 : 2.05) * racer.grip;
    const steer = kart.drifting
      ? kart.driftDir * 0.72 + input.steer * 0.55
      : input.steer;
    kart.x += steer * steerPower * dt * Math.min(1, speedRatio * 1.6 + 0.12);
    kart.steerVisual += ((kart.drifting ? kart.driftDir * 0.5 : input.steer * 0.22) - kart.steerVisual) * Math.min(1, dt * 9);
  }

  // Centrifugal push: fast corners throw the kart wide unless it drifts.
  kart.x -= segment.curve * speedRatio * dt * (kart.drifting ? 0.16 : 0.34);
  kart.x = Math.max(-1.85, Math.min(1.85, kart.x));
  if (kart.offroad && speedRatio > 0.3) spawnParticles(race, kart, 'leaf', 1);
}

function updateRival(race, kart, dt) {
  const racer = RACERS[kart.racerIndex];
  const segment = segmentAt(race.track, kart.dist);
  const ahead = segmentAt(race.track, kart.dist + SEGMENT_LENGTH * 7);
  const curveLoad = Math.max(Math.abs(segment.curve), Math.abs(ahead.curve) * 0.8);

  // Rubber-banding keeps the pack honest but bounded: a rival far behind
  // gains a few percent, one far ahead gives a few back.
  const gap = (race.player.dist - kart.dist) / SEGMENT_LENGTH;
  const band = Math.max(-0.035, Math.min(0.05, gap * 0.0016));
  let cap = MAX_SPEED * racer.speed * (0.9 + racer.skill * 0.1) * (1 + band);
  cap *= 1 - Math.min(0.3, curveLoad * 0.038) * (1.15 - racer.skill * 0.3);
  if (kart.boostTimer > 0) cap *= kart.boostPower;
  if (kart.slowTimer > 0) cap *= 0.7;
  if (Math.abs(kart.x) > 1.02) cap = Math.min(cap, MAX_SPEED * 0.45);
  if (kart.spinTimer > 0) cap = MAX_SPEED * 0.12;
  if (kart.finished) cap = MAX_SPEED * 0.55;

  const accel = MAX_SPEED * 0.3 * racer.accel;
  if (kart.speed < cap) kart.speed = Math.min(cap, kart.speed + accel * dt);
  else kart.speed = Math.max(cap, kart.speed - MAX_SPEED * 0.8 * dt);

  // Racing line: drift toward the inside of the coming bend, wander a little,
  // and step aside for a kart directly ahead.
  const inside = Math.max(-0.72, Math.min(0.72, -ahead.curve * 0.14));
  let targetX = inside + Math.sin(race.time * 0.35 + kart.aiPhase) * 0.22 + kart.aiLane * 0.24;
  for (const other of race.karts) {
    if (other === kart) continue;
    const dz = other.dist - kart.dist;
    if (dz > 0 && dz < SEGMENT_LENGTH * 2.2 && Math.abs(other.x - kart.x) < 0.4) {
      targetX = kart.x + (kart.x <= other.x ? -0.62 : 0.62);
    }
  }
  const steerRate = 1.15 * racer.grip;
  const dx = Math.max(-steerRate * dt, Math.min(steerRate * dt, (targetX - kart.x) * dt * 1.7));
  kart.x += dx;
  kart.x -= segment.curve * (kart.speed / MAX_SPEED) * dt * 0.3;
  kart.x = Math.max(-1.5, Math.min(1.5, kart.x));
  kart.steerVisual += (Math.max(-0.3, Math.min(0.3, dx * 6)) - kart.steerVisual) * Math.min(1, dt * 6);
  kart.drifting = Math.abs(segment.curve) > 3.4 && kart.speed > MAX_SPEED * 0.55 && kart.spinTimer <= 0;
  if (kart.drifting) {
    kart.driftDir = Math.sign(segment.curve);
    spawnParticles(race, kart, 'spark', 1);
  }

  // Rivals spend items on their own clock, defence when leading, mischief
  // when chasing.
  kart.aiItemTimer -= dt;
  if (kart.item && kart.aiItemTimer <= 0 && race.phase === 'racing' && !kart.finished) {
    useItem(race, kart);
    kart.aiItemTimer = 5 + race.random() * 9;
  }
}

function updateProjectiles(race, dt) {
  for (const shot of race.projectiles) {
    shot.life -= dt;
    if (shot.kind === 'homing') {
      let target = null;
      let best = Infinity;
      for (const kart of race.karts) {
        if (kart === shot.owner || kart.finished) continue;
        const dz = kart.dist - shot.dist;
        if (dz > -200 && dz < SEGMENT_LENGTH * 46 && dz < best) { best = dz; target = kart; }
      }
      if (target) {
        shot.x += Math.max(-1.7 * dt, Math.min(1.7 * dt, (target.x - shot.x) * dt * 3.2));
        shot.speed = Math.max(shot.speed, target.speed + MAX_SPEED * 0.34);
      }
      spawnParticles(race, { dist: shot.dist, x: shot.x }, 'pollen', 1);
    }
    shot.dist += shot.speed * dt;
    for (const kart of race.karts) {
      if (kart === shot.owner || kart.finished || kart.ghostTimer > 0) continue;
      if (Math.abs(kart.dist - shot.dist) < 300 && Math.abs(kart.x - shot.x) < 0.36) {
        spinKart(race, kart, shot.kind);
        shot.life = 0;
        break;
      }
    }
  }
  race.projectiles = race.projectiles.filter((shot) => shot.life > 0);

  for (const trap of race.traps) {
    trap.life -= dt;
    trap.armTimer -= dt;
    if (trap.armTimer > 0) continue;
    for (const kart of race.karts) {
      if (kart === trap.owner || kart.finished || kart.ghostTimer > 0) continue;
      if (Math.abs(kart.dist - trap.dist) < 280 && Math.abs(kart.x - trap.x) < 0.34) {
        spinKart(race, kart, 'trap');
        trap.life = 0;
        break;
      }
    }
  }
  race.traps = race.traps.filter((trap) => trap.life > 0);
}

function updateCollisions(race) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      if (a.ghostTimer > 0 || b.ghostTimer > 0) continue;
      const dz = Math.abs(a.dist - b.dist);
      const dx = Math.abs(a.x - b.x);
      if (dz < 330 && dx < 0.34) {
        const push = (0.34 - dx) / 2 + 0.012;
        const dir = a.x <= b.x ? -1 : 1;
        a.x += dir * push;
        b.x -= dir * push;
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        faster.speed = Math.max(slower.speed * 0.96, faster.speed * 0.93);
        if (a.isPlayer || b.isPlayer) race.shake = Math.max(race.shake, 0.16);
      }
    }
  }
}

function updateLapAndFinish(race, kart) {
  const total = raceDistance(race);
  const lap = Math.max(1, Math.min(LAPS_PER_RACE, Math.floor(kart.dist / total * LAPS_PER_RACE) + 1));
  if (lap > kart.lap && !kart.finished) {
    kart.lap = lap;
    kart.lastLapTime = race.time - kart.lapStart;
    kart.lapStart = race.time;
    if (!kart.bestLap || kart.lastLapTime < kart.bestLap) kart.bestLap = kart.lastLapTime;
    if (kart.isPlayer) {
      race.events.push({ type: 'lap', kart, lap });
      say(race, lap >= LAPS_PER_RACE ? 'Final lap!' : `Lap ${lap} of ${LAPS_PER_RACE}`);
    }
  }
  if (!kart.finished && kart.dist >= total) {
    kart.finished = true;
    kart.finishTime = race.time;
    kart.lap = LAPS_PER_RACE;
    race.finishCount++;
    if (kart.isPlayer) {
      race.events.push({ type: 'finish', kart });
      say(race, 'Finished!', 2.4);
    }
  }
}

// Advance the whole race by dt seconds. Input is the player's driving intent;
// events accumulate for sound and messages, then the caller drains them.
export function updateRace(race, input, dt) {
  race.events = [];
  if (race.messageTimer > 0) race.messageTimer -= dt;
  race.shake = Math.max(0, race.shake - dt * 1.4);

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const beep = Math.ceil(race.countdown);
    if (beep < race.countBeep && beep >= 0) {
      race.countBeep = beep;
      race.events.push({ type: 'count', final: beep === 0 });
    }
    for (const kart of race.karts) {
      kart.steerVisual = Math.sin(race.countdown * 9 + kart.gridSlot) * 0.02;
    }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.time = 0;
      for (const kart of race.karts) kart.lapStart = 0;
      say(race, 'GO!', 0.9);
    }
    return race;
  }
  if (race.phase !== 'racing') return race;

  race.time += dt;
  updatePlayer(race, input, dt);
  for (const kart of race.karts) if (!kart.isPlayer) updateRival(race, kart, dt);

  for (const kart of race.karts) {
    kart.dist += kart.speed * dt;
    if (kart.spinTimer > 0) {
      kart.spinTimer -= dt;
      kart.spinAngle += dt * 11;
      if (kart.spinTimer <= 0) kart.spinAngle = 0;
    }
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    if (kart.boostTimer <= 0) kart.boostPower = 1;
    kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
    kart.ghostTimer = Math.max(0, kart.ghostTimer - dt);
    kart.slowTimer = Math.max(0, kart.slowTimer - dt);
    if (kart.rouletteTimer > 0) {
      kart.rouletteTimer -= dt;
      if (kart.rouletteTimer <= 0 && !kart.item) {
        kart.item = rollItem(kart.place, GRID_SIZE, race.random);
        if (kart.isPlayer) {
          race.events.push({ type: 'rouletteDone', kart, item: kart.item });
          say(race, itemById(kart.item).name + ' — Space to use', 1.3);
        }
      }
    }
    const segmentIndex = segmentIndexAt(race.track, kart.dist);
    if (segmentIndex !== kart.lastSegment) {
      kart.lastSegment = segmentIndex;
      crossGate(race, kart, race.track.segments[segmentIndex]);
    }
    pickupBoxes(race, kart);
    updateLapAndFinish(race, kart);
  }

  for (const segment of race.track.segments) {
    if (segment.boxTimer > 0) {
      segment.boxTimer -= dt;
      if (segment.boxTimer <= 0 && segment.boxTaken) {
        segment.boxTaken = segment.boxTaken.map(() => false);
      }
    }
  }

  updateProjectiles(race, dt);
  updateCollisions(race);
  updatePlaces(race);

  for (const particle of race.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
  }
  race.particles = race.particles.filter((particle) => particle.age < particle.life);

  if (race.player.finished) race.phase = 'finished';
  return race;
}

// Projected finishing order for the results table: finishers by time, then
// the rest by distance with an estimated time at their current pace.
export function finalStandings(race) {
  updatePlaces(race);
  const total = raceDistance(race);
  return race.standings.map((kart, i) => ({
    kart,
    place: i + 1,
    time: kart.finishTime !== null
      ? kart.finishTime
      : race.time + Math.max(0, total - kart.dist) / Math.max(2200, kart.speed),
    estimated: kart.finishTime === null,
  }));
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}
