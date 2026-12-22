// Pseudo-3D renderer: the road is a loop of projected segments, karts and
// planting are flat sprites scaled by depth, and the HUD is drawn on the same
// canvas so screenshots show exactly what a player sees.

import { RACERS, ordinal } from './racers.js';
import { LAPS_PER_RACE } from './courses.js';
import { itemById, ITEMS } from './items.js';
import {
  SEGMENT_LENGTH, ROAD_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z,
  DRAW_DISTANCE, MAX_SPEED, segmentAt, segmentIndexAt,
} from './track.js';
import { drawKart, drawProp, drawItemBox, drawGate, drawItemIcon, roundRect, ellipse, leafShape } from './kart-art.js';
import { formatTime, raceDistance } from './race.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const KART_WORLD_WIDTH = 440;
const PROP_WORLD_HEIGHT = 1550;
const BOX_WORLD_SIZE = 470;

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(point, cameraX, cameraY, cameraZ, width, height) {
  const dz = point.z - cameraZ;
  const scale = CAMERA_DEPTH / Math.max(1, dz);
  return {
    scale,
    x: width / 2 + (scale * (point.x - cameraX) * width) / 2,
    y: height * 0.386 - (scale * (point.y - cameraY) * height) / 2,
    w: (scale * ROAD_WIDTH * width) / 2,
    cameraZ: dz,
  };
}

// Glasshouse backdrop: sky, soft clouds, arched ribs, distant tree line.
function drawBackdrop(ctx, race, width, height) {
  const course = race.course;
  const horizon = height * 0.386;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, course.sky[0]);
  sky.addColorStop(1, course.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 2);

  const drift = ((race.skyOffset || 0) * width) % width;
  ctx.fillStyle = 'rgba(255,255,250,0.5)';
  for (let i = -1; i < 5; i++) {
    const cx = i * width * 0.27 - drift * 0.35 + width * 0.12;
    const cy = height * (0.09 + (i % 2) * 0.07);
    ellipse(ctx, cx, cy, width * 0.07, height * 0.028, 'rgba(255,255,250,0.45)');
    ellipse(ctx, cx + width * 0.045, cy + 4, width * 0.05, height * 0.022, 'rgba(255,255,250,0.4)');
  }

  // Arched glass ribs converging over the course.
  ctx.strokeStyle = 'rgba(240,248,238,0.5)';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    const baseX = width / 2 + i * width * 0.34 - drift * 0.12;
    ctx.beginPath();
    ctx.moveTo(baseX - width * 0.3, horizon);
    ctx.quadraticCurveTo(baseX, -height * 0.34, baseX + width * 0.3, horizon);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(240,248,238,0.32)';
  ctx.lineWidth = 2;
  for (const t of [0.32, 0.58]) {
    ctx.beginPath();
    ctx.moveTo(0, horizon * t + height * 0.02);
    ctx.quadraticCurveTo(width / 2, horizon * t - height * 0.09, width, horizon * t + height * 0.02);
    ctx.stroke();
  }

  // Distant planting silhouettes in two soft layers.
  for (const [layer, alpha, amp, base] of [[0, 0.34, 26, 6], [1, 0.5, 40, 2]]) {
    ctx.fillStyle = layer === 0 ? 'rgba(70,120,80,0.34)' : 'rgba(46,94,58,0.5)';
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    const offset = drift * (layer === 0 ? 0.5 : 0.9) + layer * 130;
    for (let x = 0; x <= width; x += 24) {
      const bump = Math.abs(Math.sin((x + offset) * 0.011 + layer * 2)) * amp
        + Math.abs(Math.sin((x + offset) * 0.027)) * amp * 0.4;
      ctx.lineTo(x, horizon - base - bump);
    }
    ctx.lineTo(width, horizon + 2);
    ctx.closePath();
    ctx.fill();
    void alpha;
  }
}

function drawSegment(ctx, race, segment, width) {
  const course = race.course;
  const p1 = segment.p1;
  const p2 = segment.p2;
  const alt = segment.alt;
  ctx.fillStyle = alt ? course.ground[0] : course.ground[1];
  ctx.fillRect(0, p2.y, width, p1.y - p2.y + 1);

  const kerb = alt ? course.kerb[0] : course.kerb[1];
  polygon(ctx, p1.x - p1.w * 1.13, p1.y, p1.x + p1.w * 1.13, p1.y,
    p2.x + p2.w * 1.13, p2.y, p2.x - p2.w * 1.13, p2.y, kerb);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? course.road[0] : course.road[1]);

  if (segment.finish) {
    const cols = 8;
    for (let row = 0; row < 2; row++) {
      const ya = p2.y + ((p1.y - p2.y) * row) / 2;
      const yb = p2.y + ((p1.y - p2.y) * (row + 1)) / 2;
      const xa = p2.x + ((p1.x - p2.x) * row) / 2;
      const xb = p2.x + ((p1.x - p2.x) * (row + 1)) / 2;
      const wa = p2.w + ((p1.w - p2.w) * row) / 2;
      const wb = p2.w + ((p1.w - p2.w) * (row + 1)) / 2;
      for (let col = 0; col < cols; col++) {
        const t0 = col / cols;
        const t1 = (col + 1) / cols;
        polygon(ctx,
          xb - wb + 2 * wb * t0, yb, xb - wb + 2 * wb * t1, yb,
          xa - wa + 2 * wa * t1, ya, xa - wa + 2 * wa * t0, ya,
          (row + col) % 2 ? '#26302a' : '#f6f1de');
      }
    }
    return;
  }

  // Edge lines and lane dashes.
  ctx.fillStyle = 'rgba(246,241,222,0.85)';
  for (const side of [-1, 1]) {
    polygon(ctx,
      p1.x + side * p1.w * 0.94 - p1.w * 0.016, p1.y,
      p1.x + side * p1.w * 0.94 + p1.w * 0.016, p1.y,
      p2.x + side * p2.w * 0.94 + p2.w * 0.016, p2.y,
      p2.x + side * p2.w * 0.94 - p2.w * 0.016, p2.y,
      'rgba(246,241,222,0.8)');
  }
  if (alt) {
    for (const lane of [-0.34, 0.34]) {
      polygon(ctx,
        p1.x + lane * p1.w - p1.w * 0.012, p1.y,
        p1.x + lane * p1.w + p1.w * 0.012, p1.y,
        p2.x + lane * p2.w + p2.w * 0.012, p2.y,
        p2.x + lane * p2.w - p2.w * 0.012, p2.y,
        'rgba(246,241,222,0.55)');
    }
  }
}

// Screen position of anything sitting on the road at a distance and lane.
function roadPoint(race, projected, dist, x, width, height) {
  const index = segmentIndexAt(race.track, dist);
  const entry = projected.get(index);
  if (!entry) return null;
  const wrapped = ((dist % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH;
  const percent = wrapped / SEGMENT_LENGTH;
  const scale = entry.p1.scale + (entry.p2.scale - entry.p1.scale) * percent;
  const centreX = entry.p1.x + (entry.p2.x - entry.p1.x) * percent;
  const groundY = entry.p1.y + (entry.p2.y - entry.p1.y) * percent;
  return {
    x: centreX + (scale * x * ROAD_WIDTH * width) / 2,
    y: groundY,
    scale,
    clip: entry.clip,
    heightScale: (scale * height) / 2,
    widthScale: (scale * width) / 2,
  };
}

function drawParticle(ctx, race, particle, point, time) {
  const size = Math.max(1.5, particle.size * point.heightScale * 34);
  const rise = particle.age * point.heightScale * 130;
  const x = point.x;
  const y = point.y - size - rise;
  const fade = 1 - particle.age / particle.life;
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  if (particle.kind === 'spark') ellipse(ctx, x, y, size * 0.5, size * 0.5, '#7ac7e8');
  else if (particle.kind === 'gold') ellipse(ctx, x, y, size * 0.55, size * 0.55, '#f2c14e');
  else if (particle.kind === 'petal') leafShape(ctx, x, y, size * 1.3, time * 6 + particle.x * 9, '#e8a7bf');
  else if (particle.kind === 'leaf') leafShape(ctx, x, y, size * 1.2, time * 5 + particle.x * 7, '#58b368');
  else if (particle.kind === 'star') ellipse(ctx, x, y, size * 0.6, size * 0.6, '#f6d87a');
  else if (particle.kind === 'pollen') ellipse(ctx, x, y, size * 0.45, size * 0.45, '#f2d06b');
  else if (particle.kind === 'sparkle') ellipse(ctx, x, y, size * 0.5, size * 0.5, '#fdf6d8');
  else if (particle.kind === 'rain') {
    ctx.strokeStyle = '#7ab5e0';
    ctx.lineWidth = Math.max(1, size * 0.22);
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x - size * 0.3, y + size);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx, shot, point, time) {
  const size = Math.max(4, point.heightScale * 240);
  const y = point.y - size * 0.9;
  if (shot.kind === 'homing') {
    ellipse(ctx, point.x, y, size * 0.42, size * 0.32, '#e8c93d');
    ctx.fillStyle = '#33413a';
    ctx.fillRect(point.x - size * 0.16, y - size * 0.3, size * 0.13, size * 0.6);
    ctx.fillRect(point.x + size * 0.08, y - size * 0.3, size * 0.13, size * 0.6);
    const flap = Math.sin(time * 46) * size * 0.14;
    ellipse(ctx, point.x - size * 0.1, y - size * 0.42 - flap, size * 0.26, size * 0.13, 'rgba(220,238,246,0.9)');
    ellipse(ctx, point.x + size * 0.2, y - size * 0.42 + flap, size * 0.22, size * 0.12, 'rgba(220,238,246,0.8)');
  } else {
    ellipse(ctx, point.x, y, size * 0.34, size * 0.42, '#e8a33d');
    leafShape(ctx, point.x, y - size * 0.4, size * 0.4, -0.9, '#3e9e5f');
    ellipse(ctx, point.x - size * 0.11, y - size * 0.14, size * 0.09, size * 0.13, '#fbe3a1');
  }
}

function drawTrap(ctx, point) {
  const size = Math.max(4, point.heightScale * 300);
  ctx.save();
  ctx.translate(point.x, point.y - size * 0.32);
  ctx.fillStyle = '#7a4a8c';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const radius = i % 2 ? size * 0.24 : size * 0.5;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius * 0.82;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, 0, 0, size * 0.15, size * 0.13, '#e4d8f4');
  ctx.restore();
}

function nameTag(ctx, text, cx, y, color) {
  ctx.font = `bold 11px ${FONT}`;
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = 'rgba(24,44,30,0.72)';
  roundRect(ctx, cx - w / 2, y - 10, w, 17, 8);
  ctx.fill();
  ellipse(ctx, cx - w / 2 + 9, y - 1.5, 3.4, 3.4, color);
  ctx.fillStyle = '#f2f6e4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx + 5, y - 1);
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(22,42,28,0.78)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,241,222,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawHud(ctx, race, width, height, time) {
  const player = race.player;
  const course = race.course;

  // Position and lap, top left.
  hudPanel(ctx, 16, 14, 148, 78);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 40px ${FONT}`;
  const placeText = ordinal(player.place);
  ctx.fillText(placeText, 28, 58);
  const placeWidth = ctx.measureText(placeText).width;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#cfe3c2';
  ctx.fillText('/ 12', 34 + placeWidth, 58);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#f2d06b';
  ctx.fillText(`LAP ${player.lap}/${LAPS_PER_RACE}`, 28, 82);
  for (let i = 0; i < LAPS_PER_RACE; i++) {
    ellipse(ctx, 112 + i * 16, 77, 5, 5, i < player.lap ? '#f2d06b' : 'rgba(246,241,222,0.3)');
  }

  // Course name, top centre (the countdown panel carries it before GO).
  if (race.phase === 'racing') {
    ctx.font = `bold 16px ${FONT}`;
    const nameW = ctx.measureText(course.name).width + 34;
    hudPanel(ctx, width / 2 - nameW / 2, 14, nameW, 34);
    ctx.fillStyle = '#f6f1de';
    ctx.textAlign = 'center';
    ctx.fillText(course.name, width / 2, 37);
  }

  // Race time and best lap, top right.
  hudPanel(ctx, width - 164, 14, 148, 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 27px ${FONT}`;
  ctx.fillText(formatTime(race.time), width - 28, 50);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#cfe3c2';
  ctx.fillText(player.bestLap ? `BEST ${formatTime(player.bestLap)}` : 'BEST --:--.-', width - 28, 74);
  if (race.mode === 'timetrial' && player.lastLapTime) {
    ctx.fillText(`LAST ${formatTime(player.lastLapTime)}`, width - 28, 90);
  }

  // Held item, bottom left.
  const slotX = 18;
  const slotY = height - 108;
  hudPanel(ctx, slotX, slotY, 92, 92);
  ctx.strokeStyle = 'rgba(242,208,107,0.8)';
  ctx.lineWidth = 2;
  roundRect(ctx, slotX + 7, slotY + 7, 78, 58, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  if (player.rouletteTimer > 0) {
    const cycling = ITEMS[Math.floor(time * 14) % ITEMS.length];
    drawItemIcon(ctx, cycling, slotX + 46, slotY + 36, 44);
    ctx.fillStyle = '#cfe3c2';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('ROLLING…', slotX + 46, slotY + 84);
  } else if (player.item) {
    const item = itemById(player.item);
    drawItemIcon(ctx, item, slotX + 46, slotY + 36, 46);
    ctx.fillStyle = '#f6f1de';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(item.name, slotX + 46, slotY + 84);
  } else {
    ctx.fillStyle = 'rgba(246,241,222,0.4)';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('?', slotX + 46, slotY + 46);
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('ITEM', slotX + 46, slotY + 84);
  }

  // Speed and drift charge, bottom right.
  hudPanel(ctx, width - 186, height - 108, 168, 92);
  const kmh = Math.round((player.speed / MAX_SPEED) * 148);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 36px ${FONT}`;
  ctx.fillText(String(kmh), width - 66, height - 68);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#cfe3c2';
  ctx.fillText('km/h', width - 30, height - 68);
  const gaugeX = width - 170;
  const gaugeW = 136;
  ctx.fillStyle = 'rgba(246,241,222,0.22)';
  roundRect(ctx, gaugeX, height - 44, gaugeW, 12, 6);
  ctx.fill();
  const charge = player.drifting ? Math.min(1, player.driftCharge / 2.4) : player.boostTimer > 0 ? 1 : 0;
  if (charge > 0) {
    ctx.fillStyle = player.boostTimer > 0 ? '#f2a03d'
      : player.driftTier >= 3 ? '#e87aa6' : player.driftTier === 2 ? '#f2c14e' : '#7ac7e8';
    roundRect(ctx, gaugeX, height - 44, gaugeW * charge, 12, 6);
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillStyle = '#cfe3c2';
  ctx.fillText(player.boostTimer > 0 ? 'BOOST!' : player.drifting ? 'DRIFT CHARGE' : 'DRIFT: SHIFT + STEER', gaugeX, height - 52);

  // Race progress strip, bottom centre: every kart as a coloured dot.
  const stripW = 330;
  const stripX = width / 2 - stripW / 2;
  const stripY = height - 34;
  hudPanel(ctx, stripX - 14, stripY - 16, stripW + 28, 32);
  ctx.strokeStyle = 'rgba(246,241,222,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(stripX, stripY);
  ctx.lineTo(stripX + stripW, stripY);
  ctx.stroke();
  for (let lap = 1; lap < LAPS_PER_RACE; lap++) {
    const tx = stripX + (stripW * lap) / LAPS_PER_RACE;
    ctx.strokeStyle = 'rgba(246,241,222,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, stripY - 7);
    ctx.lineTo(tx, stripY + 7);
    ctx.stroke();
  }
  const total = raceDistance(race);
  for (const kart of race.karts) {
    if (race.mode === 'timetrial' && !kart.isPlayer) continue;
    const progress = Math.max(0, Math.min(1, kart.dist / total));
    const dx = stripX + progress * stripW;
    ellipse(ctx, dx, stripY, kart.isPlayer ? 6 : 4.2, kart.isPlayer ? 6 : 4.2, RACERS[kart.racerIndex].body);
    if (kart.isPlayer) {
      ctx.strokeStyle = '#f6f1de';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(dx, stripY, 8, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('FINISH', stripX + stripW + 4, stripY - 9);

  // Centre message.
  if (race.messageTimer > 0 && race.message && race.phase === 'racing') {
    ctx.font = `bold 25px ${FONT}`;
    const mw = ctx.measureText(race.message).width + 44;
    hudPanel(ctx, width / 2 - mw / 2, height * 0.2, mw, 44);
    ctx.fillStyle = '#f6f1de';
    ctx.textAlign = 'center';
    ctx.fillText(race.message, width / 2, height * 0.2 + 31);
  }
}

function drawCountdown(ctx, race, width, height) {
  const remaining = Math.ceil(race.countdown);
  hudPanel(ctx, width / 2 - 190, 56, 380, 96);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 27px ${FONT}`;
  ctx.fillText(race.course.name, width / 2, 92);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#cfe3c2';
  const modeLabel = race.mode === 'cup' ? 'Cup race' : race.mode === 'timetrial' ? 'Time trial' : 'Single race';
  ctx.fillText(`${modeLabel} · ${LAPS_PER_RACE} laps · 12 racers · 9 items`, width / 2, 118);
  for (let i = 0; i < 3; i++) {
    const lit = remaining <= 3 - i;
    ellipse(ctx, width / 2 - 44 + i * 44, 138, 13, 13, lit ? '#e8544a' : 'rgba(246,241,222,0.25)');
    ctx.strokeStyle = 'rgba(24,44,30,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(width / 2 - 44 + i * 44, 138, 13, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (remaining >= 1 && remaining <= 3) {
    ctx.font = `bold 92px ${FONT}`;
    ctx.fillStyle = 'rgba(246,241,222,0.95)';
    ctx.strokeStyle = 'rgba(24,44,30,0.65)';
    ctx.lineWidth = 8;
    ctx.strokeText(String(remaining), width - 118, height * 0.46);
    ctx.fillText(String(remaining), width - 118, height * 0.46);
  }
}

// Draw one frame of the race. time is wall-clock seconds for bobbing and
// sparkle animation; the simulation itself never reads it.
export function drawRace(ctx, race, width, height, time) {
  const player = race.player;
  const track = race.track;
  const cameraDist = player.dist - PLAYER_Z;
  // Segment world z lives within one lap, so project from the camera's
  // position inside the current lap while entity distances stay absolute.
  const cameraLapDist = ((cameraDist % track.length) + track.length) % track.length;
  const baseIndex = segmentIndexAt(track, cameraLapDist);
  const basePercent = (((cameraLapDist % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = segmentAt(track, player.dist);
  const playerPercent = (((player.dist % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSegment.y1 + (playerSegment.y2 - playerSegment.y1) * playerPercent;
  const cameraY = CAMERA_HEIGHT + playerY;
  const cameraX = player.x * ROAD_WIDTH;

  drawBackdrop(ctx, race, width, height);

  // Project the visible stretch of road.
  const projected = new Map();
  let x = 0;
  let dx = -(track.segments[baseIndex].curve * basePercent);
  let maxY = height;
  const order = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const segment = track.segments[(baseIndex + n) % track.count];
    const looped = segment.index < baseIndex;
    const z1 = segment.index * SEGMENT_LENGTH + (looped ? track.length : 0);
    const z2 = z1 + SEGMENT_LENGTH;
    const p1 = project({ x: x, y: segment.y1, z: z1 }, cameraX, cameraY, cameraLapDist, width, height);
    const p2 = project({ x: x + dx, y: segment.y2, z: z2 }, cameraX, cameraY, cameraLapDist, width, height);
    x += dx;
    dx += segment.curve;
    segment.p1 = p1;
    segment.p2 = p2;
    segment.clip = maxY;
    if (p1.cameraZ <= CAMERA_DEPTH || p2.y >= p1.y || p2.y >= maxY) {
      continue;
    }
    projected.set(segment.index, segment);
    order.push(segment);
    maxY = p1.y;
  }

  // Road surface, far to near.
  for (let i = order.length - 1; i >= 0; i--) {
    drawSegment(ctx, race, order[i], width);
  }
  // Distance haze over the far road.
  const haze = ctx.createLinearGradient(0, height * 0.36, 0, height * 0.54);
  haze.addColorStop(0, 'rgba(232,243,216,0.3)');
  haze.addColorStop(1, 'rgba(232,243,216,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, height * 0.36, width, height * 0.18);

  // Entities grouped by segment so they paint in road order.
  const entities = new Map();
  const addEntity = (dist, x, draw) => {
    if (dist < cameraDist + 110) return;
    const index = segmentIndexAt(track, dist);
    if (!projected.has(index)) return;
    if (!entities.has(index)) entities.set(index, []);
    entities.get(index).push({ dist, x, draw });
  };
  for (const kart of race.karts) {
    if (kart.isPlayer) continue;
    if (race.mode === 'timetrial') continue;
    addEntity(kart.dist, kart.x, (point) => {
      const kartW = Math.max(6, point.widthScale * KART_WORLD_WIDTH);
      if (point.y - kartW * 0.66 > point.clip + kartW) return;
      drawKart(ctx, point.x, point.y, kartW, RACERS[kart.racerIndex], {
        tilt: kart.steerVisual * 0.4,
        spin: kart.spinTimer > 0 ? kart.spinAngle : 0,
        shield: kart.shieldTimer > 0,
        boost: kart.boostTimer > 0,
        ghost: kart.ghostTimer > 0,
        time,
        number: kart.racerIndex + 1,
      });
      const gap = kart.dist - player.dist;
      if (kartW > 44 && gap > -SEGMENT_LENGTH * 2 && gap < SEGMENT_LENGTH * 26) {
        nameTag(ctx, RACERS[kart.racerIndex].name, point.x, point.y - kartW * 0.78, RACERS[kart.racerIndex].body);
      }
    });
  }
  for (const shot of race.projectiles) {
    addEntity(shot.dist, shot.x, (point) => drawProjectile(ctx, shot, point, time));
  }
  for (const trap of race.traps) {
    addEntity(trap.dist, trap.x, (point) => drawTrap(ctx, point));
  }
  for (const particle of race.particles) {
    addEntity(particle.dist, particle.x, (point) => drawParticle(ctx, race, particle, point, time));
  }

  const palette = {
    leaf: race.course.leaf, leafDark: race.course.leafDark, accent: race.course.accent,
  };
  for (let i = order.length - 1; i >= 0; i--) {
    const segment = order[i];
    // Roadside planting.
    for (const prop of segment.props) {
      const point = roadPoint(race, projected, segment.index * SEGMENT_LENGTH + SEGMENT_LENGTH / 2, prop.offset, width, height);
      if (!point) continue;
      const propH = point.heightScale * PROP_WORLD_HEIGHT * prop.scale;
      if (propH < 5 || propH > height * 1.15) continue;
      if (point.y - propH > point.clip + propH * 0.4) continue;
      drawProp(ctx, prop.type, point.x, point.y, propH, palette, prop.flip);
    }
    // Flower gate or finish arch over the road.
    if ((segment.gate || segment.finish) && segment.p1.w < width * 0.72) {
      drawGate(ctx, segment.p1.x, segment.p1.y, segment.p1.w, palette, time, segment.finish);
    }
    // Item boxes.
    if (segment.boxes) {
      segment.boxes.forEach((boxX, boxIndex) => {
        if (segment.boxTaken[boxIndex]) return;
        const point = roadPoint(race, projected,
          segment.index * SEGMENT_LENGTH + SEGMENT_LENGTH / 2, boxX, width, height);
        if (!point) return;
        const size = point.heightScale * BOX_WORLD_SIZE;
        if (size < 4) return;
        drawItemBox(ctx, point.x, point.y - size * 0.72, size, time, boxIndex * 1.3);
      });
    }
    // Karts, shots, traps and particles in this segment, far first.
    const list = entities.get(segment.index);
    if (list) {
      list.sort((a, b) => b.dist - a.dist);
      for (const entity of list) {
        const point = roadPoint(race, projected, entity.dist, entity.x, width, height);
        if (point) entity.draw(point);
      }
    }
  }

  // The player's own kart, chase view, with drift lean and camera shake.
  const shakeX = race.shake > 0 ? Math.sin(time * 70) * race.shake * 9 : 0;
  const shakeY = race.shake > 0 ? Math.cos(time * 83) * race.shake * 6 : 0;
  const playerCx = width / 2 + player.steerVisual * 42 + shakeX;
  const playerBaseY = height - 66 + shakeY;
  if (player.boostTimer > 0) {
    ctx.strokeStyle = 'rgba(246,241,222,0.5)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const side = i % 2 ? 1 : -1;
      const ly = height * (0.3 + (i / 7) * 0.55);
      const lx = width / 2 + side * width * (0.34 + ((time * 2.2 + i * 0.37) % 0.14));
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + side * 52, ly + 16);
      ctx.stroke();
    }
  }
  drawKart(ctx, playerCx, playerBaseY, 178, RACERS[player.racerIndex], {
    tilt: player.steerVisual * 0.32 + (player.drifting ? player.driftDir * 0.16 : 0),
    spin: player.spinTimer > 0 ? player.spinAngle : 0,
    shield: player.shieldTimer > 0,
    boost: player.boostTimer > 0,
    ghost: player.ghostTimer > 0,
    time,
    number: player.racerIndex + 1,
  });
  if (player.drifting) {
    const sparkColor = player.driftTier >= 3 ? '#e87aa6' : player.driftTier === 2 ? '#f2c14e' : '#7ac7e8';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const sx = playerCx + side * (66 + i * 13 + Math.sin(time * 31 + i) * 5);
        const sy = playerBaseY - 8 - i * 5;
        ellipse(ctx, sx, sy, 4.5 - i * 0.7, 3.2 - i * 0.5, sparkColor);
      }
    }
  }
  if (player.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(122,181,224,0.65)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const rx = ((i * 173 + time * 620) % width);
      const ry = ((i * 97 + time * 880) % height);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 24);
      ctx.stroke();
    }
  }

  drawHud(ctx, race, width, height, time);
  if (race.phase === 'countdown') drawCountdown(ctx, race, width, height);
}
