// Menu, course select, results and pause screens, drawn on the same canvas
// as the race. Layout helpers return the button rectangles so mouse clicks
// and keyboard focus share one geometry with the drawing.

import { COURSES, CUPS, LAPS_PER_RACE, cupOf } from './courses.js';
import { RACERS, CUP_POINTS, ordinal } from './racers.js';
import { ITEMS } from './items.js';
import { courseOutline } from './track.js';
import { drawKart, drawProp, drawItemIcon, roundRect, ellipse, leafShape } from './kart-art.js';
import { formatTime } from './race.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const outlineCache = new Map();

function outlineFor(course) {
  if (!outlineCache.has(course.id)) outlineCache.set(course.id, courseOutline(course));
  return outlineCache.get(course.id);
}

function backdrop(ctx, width, height, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#a8d8b9');
  sky.addColorStop(0.55, '#e8f3d8');
  sky.addColorStop(1, '#4d8f57');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(240,248,238,0.55)';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    const baseX = width / 2 + i * width * 0.34;
    ctx.beginPath();
    ctx.moveTo(baseX - width * 0.32, height * 0.72);
    ctx.quadraticCurveTo(baseX, -height * 0.3, baseX + width * 0.32, height * 0.72);
    ctx.stroke();
  }
  // Ground and a road sweeping to the horizon.
  ctx.fillStyle = '#47854f';
  ctx.fillRect(0, height * 0.72, width, height * 0.28);
  ctx.fillStyle = '#8a7f72';
  ctx.beginPath();
  ctx.moveTo(width * 0.16, height);
  ctx.quadraticCurveTo(width * 0.44, height * 0.8, width * 0.485, height * 0.72);
  ctx.lineTo(width * 0.545, height * 0.72);
  ctx.quadraticCurveTo(width * 0.6, height * 0.82, width * 0.88, height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,241,222,0.8)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 20]);
  ctx.beginPath();
  ctx.moveTo(width * 0.52, height);
  ctx.quadraticCurveTo(width * 0.515, height * 0.84, width * 0.515, height * 0.72);
  ctx.stroke();
  ctx.setLineDash([]);
  const palette = { leaf: '#2f6b3a', leafDark: '#1f4d2a', accent: '#e9b44c' };
  drawProp(ctx, 'fern', width * 0.07, height * 0.98, 150, palette, false);
  drawProp(ctx, 'pot', width * 0.16, height * 0.99, 118, palette, true);
  drawProp(ctx, 'citrus', width * 0.93, height * 0.99, 164, palette, false);
  drawProp(ctx, 'fern', width * 0.84, height * 0.98, 124, palette, true);
  void time;
}

function button(ctx, rect, label, sub, active, hover) {
  ctx.fillStyle = active ? '#2f6b3a' : hover ? 'rgba(47,107,58,0.88)' : 'rgba(24,44,30,0.82)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = active ? '#f2d06b' : 'rgba(246,241,222,0.45)';
  ctx.lineWidth = active ? 3 : 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold ${sub ? 21 : 19}px ${FONT}`;
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + (sub ? 30 : rect.h / 2 + 7));
  if (sub) {
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#cfe3c2';
    ctx.fillText(sub, rect.x + rect.w / 2, rect.y + 52);
  }
}

export function menuButtons(width, height) {
  const w = 300;
  const x = width / 2 - w / 2;
  return [
    { id: 'mode-cup', x, y: height * 0.355, w, h: 60, label: 'Cup Race', sub: '3 cups · 3 races each · points table' },
    { id: 'mode-single', x, y: height * 0.355 + 70, w, h: 60, label: 'Single Race', sub: 'Pick any of 9 circuits, 12 racers' },
    { id: 'mode-timetrial', x, y: height * 0.355 + 140, w, h: 60, label: 'Time Trial', sub: 'Solo laps against the clock' },
  ];
}

export function drawMenu(ctx, state, width, height, time) {
  backdrop(ctx, width, height, time);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f4d2a';
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText('Verdant Glasshouse', width / 2, 74);
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillStyle = '#b85c38';
  ctx.fillText('K A R T I N G', width / 2, 118);
  leafShape(ctx, width / 2 - 252, 58, 44, -0.7, '#3e9e5f');
  leafShape(ctx, width / 2 + 252, 58, 44, Math.PI + 0.7, '#3e9e5f');
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillStyle = '#33582a';
  ctx.fillText('9 botanical circuits · 12 racers · 9 garden items · 3 cups · 3 laps', width / 2, 152);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#476b4a';
  ctx.fillText('Drift to charge your boost — bloom through the flower gates for more.', width / 2, 176);

  for (const rect of menuButtons(width, height)) {
    button(ctx, rect, rect.label, rect.sub, false, state.hoverId === rect.id);
  }

  // Racer picker: the whole twelve-kart field, click or use Left/Right.
  const stripY = height - 86;
  ctx.fillStyle = 'rgba(22,42,28,0.82)';
  roundRect(ctx, width / 2 - 372, stripY - 34, 744, 108, 16);
  ctx.fill();
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`Your racer: ${RACERS[state.playerIndex].name}  (click a kart, or Left / Right)`, width / 2, stripY - 12);
  RACERS.forEach((racer, i) => {
    const cx = width / 2 - 330 + i * 60;
    if (i === state.playerIndex) {
      ctx.strokeStyle = '#f2d06b';
      ctx.lineWidth = 3;
      roundRect(ctx, cx - 28, stripY - 2, 56, 62, 10);
      ctx.stroke();
    }
    drawKart(ctx, cx, stripY + 52, 46, racer, { number: i + 1, time });
  });
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(246,241,222,0.85)';
  ctx.fillText('Drive: Arrows / WASD or hold mouse · Drift: Shift + steer · Item: Space / right-click · Pause: P · Mute: M',
    width / 2, height - 8);
}

export function selectLayout(width, height) {
  const cards = COURSES.map((course, i) => ({
    id: 'course-' + course.id,
    course,
    x: 28 + (i % 3) * 196,
    y: 118 + Math.floor(i / 3) * 118,
    w: 184,
    h: 108,
  }));
  return {
    cards,
    cups: CUPS.map((cup, i) => ({ id: 'cup-' + cup.id, cup, x: 28 + i * 196, y: 66, w: 184, h: 40 })),
    start: { id: 'start', x: width - 286, y: height - 76, w: 170, h: 54 },
    back: { id: 'back', x: width - 104, y: height - 76, w: 88, h: 54 },
  };
}

function drawCourseCard(ctx, rect, selected, inCup, hover) {
  const course = rect.course;
  ctx.fillStyle = selected ? '#f6f1de' : 'rgba(246,241,222,0.88)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = selected ? '#b85c38' : inCup ? '#3e9e5f' : 'rgba(51,88,42,0.4)';
  ctx.lineWidth = selected ? 3.5 : inCup ? 2.5 : 1.5;
  if (hover && !selected) ctx.strokeStyle = '#2f6b3a';
  ctx.stroke();
  // Miniature circuit outline in the course colours.
  const points = outlineFor(course);
  const mapX = rect.x + 10;
  const mapY = rect.y + 8;
  const mapW = 78;
  const mapH = 62;
  ctx.fillStyle = course.ground[0];
  roundRect(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.fill();
  ctx.strokeStyle = course.road[0];
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([px, py], i) => {
    const sx = mapX + 8 + px * (mapW - 16);
    const sy = mapY + 6 + py * (mapH - 12);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,241,222,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ellipse(ctx, mapX + 8 + points[0][0] * (mapW - 16), mapY + 6 + points[0][1] * (mapH - 12), 3.4, 3.4, '#26302a');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#26452e';
  ctx.font = `bold 13px ${FONT}`;
  const words = course.name.split(' ');
  words.forEach((word, i) => ctx.fillText(word, rect.x + 96, rect.y + 26 + i * 16));
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = '#5a7a5c';
  ctx.fillText(cupOf(course).name, rect.x + 96, rect.y + 26 + words.length * 16 + 2);
  ctx.fillText(`${LAPS_PER_RACE} laps`, rect.x + 14, rect.y + rect.h - 12);
  if (inCup) {
    ctx.fillStyle = '#3e9e5f';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('IN CUP', rect.x + 96, rect.y + rect.h - 12);
  }
}

export function drawSelect(ctx, state, width, height, time) {
  backdrop(ctx, width, height, time);
  ctx.fillStyle = 'rgba(232,243,216,0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1f4d2a';
  ctx.font = `bold 30px ${FONT}`;
  const modeLabel = state.mode === 'cup' ? 'Choose your cup' : state.mode === 'timetrial' ? 'Choose a circuit' : 'Choose a circuit';
  ctx.fillText(modeLabel, 28, 44);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#476b4a';
  ctx.fillText('9 circuits · 3 cups · 12 racers · 9 items · 3 laps', 330, 42);

  const layout = selectLayout(width, height);
  for (const rect of layout.cups) {
    const active = state.mode === 'cup' && CUPS[state.cupIndex].id === rect.cup.id;
    button(ctx, rect, rect.cup.name, null, active, state.hoverId === rect.id);
  }
  const cupCourseIds = new Set(COURSES.filter((c) => c.cup === CUPS[state.cupIndex].id).map((c) => c.id));
  for (const rect of layout.cards) {
    drawCourseCard(ctx, rect,
      COURSES[state.courseIndex].id === rect.course.id,
      state.mode === 'cup' && cupCourseIds.has(rect.course.id),
      state.hoverId === rect.id);
  }

  // Detail panel: selected course, your racer, and the nine items.
  const panelX = width - 300;
  const panelY = 66;
  ctx.fillStyle = 'rgba(22,42,28,0.88)';
  roundRect(ctx, panelX, panelY, 284, 392, 16);
  ctx.fill();
  const course = COURSES[state.courseIndex];
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(course.name, panelX + 18, panelY + 34);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#cfe3c2';
  ctx.fillText(cupOf(course).name + ' · ' + LAPS_PER_RACE + ' laps · 12 racers', panelX + 18, panelY + 56);
  const blurbWords = course.blurb.split(' ');
  let line = '';
  let lineY = panelY + 80;
  for (const word of blurbWords) {
    if ((line + word).length > 34) {
      ctx.fillText(line.trim(), panelX + 18, lineY);
      line = '';
      lineY += 18;
    }
    line += word + ' ';
  }
  if (line.trim()) ctx.fillText(line.trim(), panelX + 18, lineY);

  drawKart(ctx, panelX + 52, panelY + 196, 76, RACERS[state.playerIndex], { number: state.playerIndex + 1, time });
  ctx.fillStyle = '#f6f1de';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('You: ' + RACERS[state.playerIndex].name, panelX + 104, panelY + 160);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#cfe3c2';
  ctx.fillText('Starts 8th of 12 on the grid', panelX + 104, panelY + 180);
  ctx.fillText('Drift through Bloom Gates', panelX + 104, panelY + 198);

  ctx.fillStyle = '#f2d06b';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('THE 9 GARDEN ITEMS', panelX + 18, panelY + 232);
  ITEMS.forEach((item, i) => {
    const ix = panelX + 34 + (i % 3) * 88;
    const iy = panelY + 262 + Math.floor(i / 3) * 46;
    drawItemIcon(ctx, item, ix, iy, 30);
    ctx.fillStyle = '#eaf3dc';
    ctx.font = `bold 10.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(item.name, ix, iy + 26);
    ctx.textAlign = 'left';
  });

  button(ctx, layout.start, state.mode === 'cup' ? 'Start Cup' : 'Start Race', null, true, state.hoverId === 'start');
  button(ctx, layout.back, 'Back', null, false, state.hoverId === 'back');
  ctx.fillStyle = '#33582a';
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Click a circuit · Enter to start · Esc for menu', 28, height - 18);
}

export function resultsButtons(width, height, hasNext) {
  const buttons = [];
  if (hasNext) buttons.push({ id: 'next', x: width / 2 - 260, y: height - 72, w: 240, h: 52 });
  buttons.push({ id: 'retry', x: width / 2 - (hasNext ? 4 : 250), y: height - 72, w: 240, h: 52 });
  buttons.push({ id: 'menu', x: width / 2 + (hasNext ? 252 : 6), y: height - 72, w: 240, h: 52 });
  return buttons;
}

export function drawResults(ctx, state, width, height, time) {
  backdrop(ctx, width, height, time);
  ctx.fillStyle = 'rgba(22,42,28,0.45)';
  ctx.fillRect(0, 0, width, height);
  const panelW = 620;
  const panelX = width / 2 - panelW / 2;
  ctx.fillStyle = 'rgba(246,241,222,0.97)';
  roundRect(ctx, panelX, 30, panelW, height - 118, 18);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f4d2a';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(state.resultsTitle, width / 2, 72);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#476b4a';
  ctx.fillText(state.resultsSub, width / 2, 96);

  const rowY = 122;
  const rowH = 26;
  state.resultsRows.forEach((row, i) => {
    const y = rowY + i * rowH;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(242,208,107,0.5)';
      roundRect(ctx, panelX + 18, y - 18, panelW - 36, rowH, 8);
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#26452e';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(ordinal(row.place), panelX + 74, y);
    ellipse(ctx, panelX + 96, y - 5, 8, 8, RACERS[row.racerIndex].body);
    ctx.textAlign = 'left';
    ctx.fillText(RACERS[row.racerIndex].name + (row.isPlayer ? ' (you)' : ''), panelX + 114, y);
    ctx.textAlign = 'right';
    ctx.font = `15px ${FONT}`;
    ctx.fillText((row.estimated ? '~' : '') + formatTime(row.time), panelX + panelW - 150, y);
    if (row.points !== null && row.points !== undefined) {
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`+${row.points} pts`, panelX + panelW - 74, y);
      ctx.fillStyle = '#476b4a';
      ctx.fillText(String(row.total), panelX + panelW - 28, y);
    }
  });
  if (state.cupComplete) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b85c38';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(state.cupComplete, width / 2, rowY + 12 * rowH + 22);
  }
  const labels = { next: 'Next Race', retry: state.mode === 'cup' ? 'Restart Cup' : 'Race Again', menu: 'Main Menu' };
  for (const rect of resultsButtons(width, height, state.hasNext)) {
    button(ctx, rect, labels[rect.id], null, rect.id === 'next', state.hoverId === rect.id);
  }
  void CUP_POINTS;
}

export function drawPause(ctx, width, height) {
  ctx.fillStyle = 'rgba(18,34,22,0.62)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(246,241,222,0.97)';
  roundRect(ctx, width / 2 - 230, height / 2 - 130, 460, 260, 18);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f4d2a';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('Paused', width / 2, height / 2 - 72);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#33582a';
  const lines = [
    'Drive: Arrow keys / WASD, or hold the mouse',
    'Drift: hold Shift while steering, release for boost',
    'Item: Space or right-click · Bloom Gates charge drift',
    '',
    'P / Esc resume · R restart race · Q quit to menu',
  ];
  lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 - 30 + i * 28));
}
