// Game shell: screen flow (menu, select, race, results), cup progression,
// input routing, sound events and the render loop. The race itself lives in
// race.js; this file only decides which race is running and what is shown.

import { COURSES, CUPS, coursesInCup } from './courses.js';
import { RACERS, CUP_POINTS, ordinal } from './racers.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRace, updateRace, useItem, finalStandings } from './race.js';
import { drawRace } from './render.js';
import { drawMenu, drawSelect, drawResults, drawPause, menuButtons, selectLayout, resultsButtons } from './screens.js';
import { SEGMENT_LENGTH, MAX_SPEED, segmentAt } from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const audio = createAudio();

const state = {
  screen: 'menu',
  mode: 'cup',
  playerIndex: 0,
  cupIndex: 0,
  courseIndex: 0,
  hoverId: null,
  race: null,
  paused: false,
  cupRaceIndex: 0,
  cupPoints: new Array(RACERS.length).fill(0),
  resultsRows: [],
  resultsTitle: '',
  resultsSub: '',
  cupComplete: '',
  hasNext: false,
  finishDelay: 0,
  shot: null,
};

function currentCourse() {
  return COURSES[state.courseIndex];
}

function startRace() {
  const course = currentCourse();
  const seed = 1000 + state.courseIndex * 7919 + state.cupRaceIndex * 104729 + state.playerIndex * 31;
  state.race = createRace({ course, mode: state.mode, playerIndex: state.playerIndex, seed });
  state.screen = 'race';
  state.paused = false;
  state.finishDelay = 0;
}

function startCup() {
  state.cupPoints = new Array(RACERS.length).fill(0);
  state.cupRaceIndex = 0;
  const first = coursesInCup(CUPS[state.cupIndex].id)[0];
  state.courseIndex = COURSES.indexOf(first);
  startRace();
}

function showResults() {
  const race = state.race;
  const standings = finalStandings(race);
  const isCup = state.mode === 'cup';
  if (isCup) {
    for (const row of standings) {
      state.cupPoints[row.kart.racerIndex] += CUP_POINTS[row.place - 1];
    }
  }
  state.resultsRows = standings.map((row) => ({
    place: row.place,
    racerIndex: row.kart.racerIndex,
    isPlayer: row.kart.isPlayer,
    time: row.time,
    estimated: row.estimated,
    points: isCup ? CUP_POINTS[row.place - 1] : null,
    total: isCup ? state.cupPoints[row.kart.racerIndex] : null,
  }));
  const playerRow = state.resultsRows.find((row) => row.isPlayer);
  state.resultsTitle = state.mode === 'timetrial'
    ? 'Time Trial Complete'
    : `You finished ${ordinal(playerRow.place)} of 12`;
  state.resultsSub = isCup
    ? `${CUPS[state.cupIndex].name} · race ${state.cupRaceIndex + 1} of 3 · ${race.course.name}`
    : `${race.course.name} · 3 laps`;
  state.hasNext = isCup && state.cupRaceIndex < 2;
  state.cupComplete = '';
  if (isCup && !state.hasNext) {
    const champion = state.cupPoints.indexOf(Math.max(...state.cupPoints));
    state.cupComplete = champion === state.playerIndex
      ? `${CUPS[state.cupIndex].name} champion — the glasshouse is yours!`
      : `${RACERS[champion].name} takes the ${CUPS[state.cupIndex].name}.`;
  }
  state.screen = 'results';
}

function nextCupRace() {
  state.cupRaceIndex++;
  const course = coursesInCup(CUPS[state.cupIndex].id)[state.cupRaceIndex];
  state.courseIndex = COURSES.indexOf(course);
  startRace();
}

function handleEvents() {
  for (const event of state.race.events) {
    if (event.type === 'count') audio.count(event.final);
    else if (event.type === 'pickup') audio.pickup();
    else if (event.type === 'rouletteDone') audio.rouletteDone();
    else if (event.type === 'boost') audio.boost();
    else if (event.type === 'driftTier') audio.driftTier(event.tier);
    else if (event.type === 'gate') audio.gate();
    else if (event.type === 'hit' && event.kart.isPlayer) audio.hit();
    else if (event.type === 'shieldBlock' && event.kart.isPlayer) audio.shieldBlock();
    else if (event.type === 'launch' && event.kart.isPlayer) audio.launch();
    else if (event.type === 'lap') audio.lap();
    else if (event.type === 'finish') audio.finish();
  }
}

function hitTest(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function onPress(event) {
  if (event.type === 'hover') {
    state.hoverId = null;
    const buttons = state.screen === 'menu' ? menuButtons(WIDTH, HEIGHT)
      : state.screen === 'select'
        ? [...selectLayout(WIDTH, HEIGHT).cups, ...selectLayout(WIDTH, HEIGHT).cards,
          selectLayout(WIDTH, HEIGHT).start, selectLayout(WIDTH, HEIGHT).back]
        : state.screen === 'results' ? resultsButtons(WIDTH, HEIGHT, state.hasNext)
          : [];
    for (const rect of buttons) if (hitTest(rect, event.x, event.y)) state.hoverId = rect.id;
    return;
  }
  audio.unlock();
  if (event.type === 'key') return onKey(event.code);
  if (event.type !== 'click') return;

  if (state.screen === 'menu') {
    for (const rect of menuButtons(WIDTH, HEIGHT)) {
      if (hitTest(rect, event.x, event.y)) {
        state.mode = rect.id.replace('mode-', '');
        state.screen = 'select';
        audio.click();
        return;
      }
    }
    // Racer strip along the bottom of the menu.
    const stripY = HEIGHT - 86;
    if (event.y > stripY - 6 && event.y < stripY + 62) {
      const index = Math.round((event.x - (WIDTH / 2 - 330)) / 60);
      if (index >= 0 && index < RACERS.length) {
        state.playerIndex = index;
        audio.click();
      }
    }
  } else if (state.screen === 'select') {
    const layout = selectLayout(WIDTH, HEIGHT);
    for (const rect of layout.cups) {
      if (hitTest(rect, event.x, event.y)) {
        state.cupIndex = CUPS.indexOf(rect.cup);
        state.mode = 'cup';
        const first = coursesInCup(rect.cup.id)[0];
        state.courseIndex = COURSES.indexOf(first);
        audio.click();
        return;
      }
    }
    for (const rect of layout.cards) {
      if (hitTest(rect, event.x, event.y)) {
        state.courseIndex = COURSES.indexOf(rect.course);
        state.cupIndex = CUPS.findIndex((cup) => cup.id === rect.course.cup);
        audio.click();
        return;
      }
    }
    if (hitTest(layout.start, event.x, event.y)) {
      audio.click();
      if (state.mode === 'cup') startCup(); else startRace();
    } else if (hitTest(layout.back, event.x, event.y)) {
      state.screen = 'menu';
      audio.click();
    }
  } else if (state.screen === 'results') {
    for (const rect of resultsButtons(WIDTH, HEIGHT, state.hasNext)) {
      if (!hitTest(rect, event.x, event.y)) continue;
      audio.click();
      if (rect.id === 'next') nextCupRace();
      else if (rect.id === 'retry') { if (state.mode === 'cup') startCup(); else startRace(); }
      else state.screen = 'menu';
    }
  }
}

function onKey(code) {
  if (code === 'KeyM') { audio.toggleMute(); return; }
  if (state.screen === 'menu') {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      state.playerIndex = (state.playerIndex + RACERS.length - 1) % RACERS.length;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      state.playerIndex = (state.playerIndex + 1) % RACERS.length;
    } else if (code === 'Digit1') { state.mode = 'cup'; state.screen = 'select'; }
    else if (code === 'Digit2') { state.mode = 'single'; state.screen = 'select'; }
    else if (code === 'Digit3') { state.mode = 'timetrial'; state.screen = 'select'; }
    else if (code === 'Enter') state.screen = 'select';
  } else if (state.screen === 'select') {
    if (code === 'Escape') state.screen = 'menu';
    else if (code === 'Enter') { if (state.mode === 'cup') startCup(); else startRace(); }
    else if (code === 'ArrowRight') state.courseIndex = Math.min(COURSES.length - 1, state.courseIndex + 1);
    else if (code === 'ArrowLeft') state.courseIndex = Math.max(0, state.courseIndex - 1);
    else if (code === 'ArrowDown') state.courseIndex = Math.min(COURSES.length - 1, state.courseIndex + 3);
    else if (code === 'ArrowUp') state.courseIndex = Math.max(0, state.courseIndex - 3);
    if (code.startsWith('Arrow')) {
      state.cupIndex = CUPS.findIndex((cup) => cup.id === COURSES[state.courseIndex].cup);
    }
  } else if (state.screen === 'race') {
    if (code === 'KeyP' || code === 'Escape') state.paused = !state.paused;
    else if (code === 'KeyR' && state.paused) { state.paused = false; startRace(); }
    else if (code === 'KeyQ' && state.paused) { state.paused = false; state.screen = 'menu'; }
  } else if (state.screen === 'results') {
    if (code === 'Enter') {
      if (state.hasNext) nextCupRace(); else state.screen = 'menu';
    } else if (code === 'Escape') state.screen = 'menu';
  }
}

const input = createInput(canvas, onPress);

// Deterministic staged scenes for screenshots: ?shot=cover|grid|drift|courses
// arranges a real race state and holds it still for the camera.
function stageShot(kind) {
  state.shot = kind;
  if (kind === 'courses') {
    state.mode = 'cup';
    state.cupIndex = 0;
    state.courseIndex = 0;
    state.screen = 'select';
    return;
  }
  state.mode = 'single';
  if (kind === 'grid') {
    state.courseIndex = COURSES.findIndex((c) => c.id === 'citrus-orangery');
    startRace();
    state.race.countdown = 2.35;
    return;
  }
  if (kind === 'drift') {
    state.courseIndex = COURSES.findIndex((c) => c.id === 'bamboo-arcade');
    startRace();
    const race = state.race;
    race.phase = 'racing';
    race.time = 47.6;
    // Find a stretch with a flower gate 9-13 segments ahead.
    let base = 60;
    for (let i = 40; i < race.track.count - 20; i++) {
      if (race.track.segments[i + 11].gate && Math.abs(race.track.segments[i].curve) < 3) { base = i; break; }
    }
    const player = race.player;
    player.dist = race.track.length + base * SEGMENT_LENGTH;
    player.x = -0.18;
    player.speed = MAX_SPEED * 0.9;
    player.lap = 2;
    player.drifting = true;
    player.driftDir = 1;
    player.driftCharge = 2.55;
    player.driftTier = 3;
    player.steerVisual = 0.48;
    player.item = 'pollen-pod';
    player.bestLap = 41.2;
    const rivals = race.karts.filter((kart) => !kart.isPlayer);
    const spots = [[3.2, 0.55], [5.6, -0.5], [8.4, 0.2], [12, -0.62], [-1.6, 0.72], [-3, -0.8]];
    rivals.forEach((kart, i) => {
      const spot = spots[i] || [-8 - i * 3, 0];
      kart.dist = player.dist + spot[0] * SEGMENT_LENGTH;
      kart.x = spot[1];
      kart.speed = MAX_SPEED * 0.84;
      kart.lap = 2;
    });
    rivals[0].spinTimer = 0.8;
    rivals[0].spinAngle = 2.4;
    race.projectiles.push({
      kind: 'homing', owner: player,
      dist: player.dist + 3.6 * SEGMENT_LENGTH, x: 0.08,
      speed: MAX_SPEED, life: 3,
    });
    race.message = 'Petal drift charged — release for boost!';
    race.messageTimer = 2;
    for (let i = 0; i < 26; i++) {
      race.particles.push({
        kind: i % 3 ? 'petal' : 'gold',
        dist: player.dist - 160 - i * 22,
        x: player.x + (i % 2 ? 0.3 : -0.3) + Math.sin(i * 2.1) * 0.08,
        vx: 0, life: 1, age: i * 0.012, size: 0.9,
      });
    }
    updateRace(race, { steer: 1, accelerate: true, brake: false, drift: true }, 0);
    return;
  }
  // Cover: mid-pack on lap 2, finish arch and item row ahead.
  state.courseIndex = COURSES.findIndex((c) => c.id === 'fern-hollow');
  startRace();
  const race = state.race;
  race.phase = 'racing';
  race.time = 83.4;
  const count = race.track.count;
  let base = count - 16;
  let bestScore = Infinity;
  for (let i = count - 26; i < count - 10; i++) {
    let boxGap = 99;
    for (let j = 3; j < 14; j++) {
      if (race.track.segments[(i + j) % count].boxes) { boxGap = j; break; }
    }
    const finishGap = count - i;
    const score = Math.abs(finishGap - 15) * 2 + Math.abs(boxGap - 7);
    if (score < bestScore) { bestScore = score; base = i; }
  }
  const player = race.player;
  player.dist = race.track.length + base * SEGMENT_LENGTH;
  player.x = 0.08;
  player.speed = MAX_SPEED * 0.88;
  player.lap = 2;
  player.item = 'golden-seed';
  player.boostTimer = 0.7;
  player.boostPower = 1.32;
  player.bestLap = 39.8;
  player.steerVisual = 0.14;
  const rivals = race.karts.filter((kart) => !kart.isPlayer);
  const spots = [
    [2.0, -0.7], [3.0, 0.62], [4.4, -0.3], [6.2, 0.25], [8.6, -0.68], [11.5, 0.7],
    [-1.15, 0.52], [-2.0, -0.46], [-2.85, 0.18],
    [16.5, -0.45], [-9, 0.2],
  ];
  rivals.forEach((kart, i) => {
    kart.dist = player.dist + spots[i][0] * SEGMENT_LENGTH;
    kart.x = spots[i][1];
    kart.speed = MAX_SPEED * (0.8 + (i % 4) * 0.03);
    kart.lap = 2;
    if (i === 2) kart.shieldTimer = 5;
    if (i === 3) { kart.boostTimer = 0.9; kart.boostPower = 1.3; }
  });
  race.message = '';
  race.messageTimer = 0;
  updateRace(race, { steer: 0, accelerate: false, brake: false, drift: false }, 0);
}

const shotKind = new URLSearchParams(window.location.search).get('shot');
if (shotKind) stageShot(shotKind);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  const time = state.shot ? 12.34 : now / 1000;

  if (state.screen === 'race' && state.race && !state.shot) {
    if (!state.paused) {
      const driving = input.poll();
      if (input.takeItem()) useItem(state.race, state.race.player);
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 60);
        updateRace(state.race, driving, step);
        remaining -= step;
      }
      handleEvents();
      const player = state.race.player;
      const segment = segmentAt(state.race.track, player.dist);
      state.race.skyOffset = (state.race.skyOffset || 0)
        + segment.curve * (player.speed / MAX_SPEED) * dt * 0.012;
      audio.engine(player.speed / MAX_SPEED, player.drifting, state.race.phase === 'racing');
      if (state.race.phase === 'finished') {
        state.finishDelay += dt;
        if (state.finishDelay > 1.7) showResults();
      }
    } else {
      audio.engine(0, false, false);
    }
  } else {
    audio.engine(0, false, false);
  }

  if (state.screen === 'menu') drawMenu(ctx, state, WIDTH, HEIGHT, time);
  else if (state.screen === 'select') drawSelect(ctx, state, WIDTH, HEIGHT, time);
  else if (state.screen === 'results') drawResults(ctx, state, WIDTH, HEIGHT, time);
  else if (state.screen === 'race' && state.race) {
    drawRace(ctx, state.race, WIDTH, HEIGHT, time);
    if (state.paused) drawPause(ctx, WIDTH, HEIGHT);
  }
  if (state.shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
