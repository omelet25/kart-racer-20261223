// Track building and road geometry. A course recipe becomes a loop of short
// segments, each with a curve, a height, roadside props, item boxes and the
// occasional flower gate. Rendering projects these segments; the race logic
// only ever asks which segment a distance falls in.

import { seededRandom } from './items.js';

export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 1750;
export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 150;
// Top speed in world units per second: about 24 segments a second, so a
// roughly 600-segment circuit laps in half a minute and a race runs ~90s.
export const MAX_SPEED = SEGMENT_LENGTH * 24;

function easeInOut(a, b, t) {
  return a + (b - a) * (0.5 - 0.5 * Math.cos(t * Math.PI));
}

// Expand the recipe: ease into each section's curve and hill, hold, then ease
// back out, so bends and crests feel driven rather than stepped.
function expandSections(course) {
  const raw = [];
  let curve = 0;
  let height = 0;
  for (const [recipeLength, targetCurve, hill] of course.sections) {
    const length = recipeLength * 3;
    const enter = Math.max(4, Math.floor(length * 0.3));
    const leave = Math.max(4, Math.floor(length * 0.3));
    const hold = Math.max(2, length - enter - leave);
    const startHeight = height;
    const peak = startHeight + hill * SEGMENT_LENGTH * 0.16;
    for (let i = 0; i < enter; i++) {
      raw.push({ curve: easeInOut(curve, targetCurve, i / enter), y: easeInOut(startHeight, peak, (i / length) * 0.9) });
    }
    for (let i = 0; i < hold; i++) {
      raw.push({ curve: targetCurve, y: easeInOut(startHeight, peak, (enter + i) / length) });
    }
    for (let i = 0; i < leave; i++) {
      raw.push({ curve: easeInOut(targetCurve, 0, i / leave), y: easeInOut(startHeight, peak, (enter + hold + i) / length) });
    }
    curve = 0;
    height = peak;
  }
  // Close the loop: drift the height back to the start over the final stretch
  // so the finish line joins the first segment without a step.
  const drift = height / Math.max(1, raw.length);
  raw.forEach((seg, i) => { seg.y -= drift * i; });
  return raw;
}

export function buildTrack(course) {
  const raw = expandSections(course);
  const count = raw.length;
  const random = seededRandom([...course.id].reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 7));
  const segments = raw.map((seg, index) => ({
    index,
    curve: seg.curve,
    y1: seg.y,
    y2: raw[(index + 1) % count].y,
    alt: Math.floor(index / 3) % 2 === 0,
    props: [],
    boxes: null,
    boxTaken: null,
    boxTimer: 0,
    gate: false,
    finish: index === 0,
    clip: 0,
    p1: null,
    p2: null,
  }));

  // Roadside planting: alternating sides, denser on straights, kept clear of
  // the grid and the finish so the start reads cleanly.
  for (let i = 6; i < count - 4; i++) {
    if (i % 4 !== 0) continue;
    const side = (i / 4) % 2 === 0 ? -1 : 1;
    const type = random() < 0.62 ? course.prop : course.propAlt;
    segments[i].props.push({
      type,
      offset: side * (1.5 + random() * 1.15),
      scale: 0.85 + random() * 0.55,
      flip: random() < 0.5,
    });
    if (random() < 0.2) {
      segments[i].props.push({
        type: course.propAlt,
        offset: -side * (1.7 + random() * 1.2),
        scale: 0.7 + random() * 0.4,
        flip: random() < 0.5,
      });
    }
  }

  // Item rows: five boxes across the road, roughly eight times a lap, never
  // on the sharpest bends where a pickup would be a coin flip.
  const rowEvery = Math.max(24, Math.floor(count / 8));
  for (let i = 18; i < count - 8; i += rowEvery) {
    let at = i;
    while (Math.abs(segments[at].curve) > 4.2 && at < count - 10) at++;
    segments[at].boxes = [-0.8, -0.4, 0, 0.4, 0.8];
    segments[at].boxTaken = [false, false, false, false, false];
  }

  // Flower gates: the bloom-drift arches, about five a lap on gentle bends.
  const gateEvery = Math.max(36, Math.floor(count / 5));
  for (let i = 30; i < count - 6; i += gateEvery) {
    let at = i;
    while (Math.abs(segments[at].curve) > 3.6 && at < count - 8) at++;
    if (!segments[at].boxes) segments[at].gate = true;
  }

  return {
    course,
    segments,
    length: count * SEGMENT_LENGTH,
    count,
  };
}

export function segmentAt(track, distance) {
  const wrapped = ((distance % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEGMENT_LENGTH) % track.count];
}

export function segmentIndexAt(track, distance) {
  const wrapped = ((distance % track.length) + track.length) % track.length;
  return Math.floor(wrapped / SEGMENT_LENGTH) % track.count;
}

// Signed distance from a to b along the loop, in (-length/2, length/2].
export function loopDelta(track, from, to) {
  let delta = (to - from) % track.length;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  return delta;
}

// A small top-down outline of the course for the select screen, traced by
// integrating the curve of every segment into a heading.
export function courseOutline(course) {
  const raw = expandSections(course);
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const seg of raw) {
    heading += seg.curve * 0.00125;
    x += Math.cos(heading);
    y += Math.sin(heading);
    points.push([x, y]);
  }
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const spanX = (maxX - minX) || 1;
  const spanY = (maxY - minY) || 1;
  return points.map(([px, py]) => [
    (px - minX) / spanX,
    (py - minY) / spanY,
  ]);
}
