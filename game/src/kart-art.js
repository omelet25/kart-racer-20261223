// All sprite art is drawn with canvas paths at render time: karts seen from
// behind, roadside planting, item boxes, flower gates and item icons. Flat
// shapes with a dark outline keep every kart readable at screenshot size.

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leafShape(ctx, x, y, length, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.5, -length * 0.34, length, 0);
  ctx.quadraticCurveTo(length * 0.5, length * 0.34, 0, 0);
  ctx.fill();
  ctx.restore();
}

// One kart from behind. width is the full kart width in pixels; baseY is the
// ground line under the wheels. Options carry the race state that must read
// in a still frame: drift tilt, spin angle, shield ring, boost flames.
export function drawKart(ctx, cx, baseY, width, racer, options = {}) {
  const w = width;
  const h = w * 0.66;
  const tilt = options.tilt || 0;
  const spin = options.spin || 0;
  ctx.save();
  if (options.ghost) ctx.globalAlpha = 0.55;
  ellipse(ctx, cx, baseY - h * 0.02, w * 0.52, h * 0.1, 'rgba(20,40,24,0.35)');
  ctx.translate(cx, baseY - h * 0.42);
  ctx.rotate(tilt + spin);
  const squash = 1 - Math.abs(Math.sin(spin)) * 0.45;
  ctx.scale(squash, 1);

  // Boost flames behind the exhausts.
  if (options.boost) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.22;
      const flicker = 0.85 + 0.3 * Math.sin((options.time || 0) * 40 + side);
      ctx.fillStyle = '#f2a03d';
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.07, h * 0.34);
      ctx.lineTo(fx, h * (0.34 + 0.34 * flicker));
      ctx.lineTo(fx + w * 0.07, h * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fbe3a1';
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.035, h * 0.34);
      ctx.lineTo(fx, h * (0.34 + 0.2 * flicker));
      ctx.lineTo(fx + w * 0.035, h * 0.34);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear wheels with pale hubs.
  for (const side of [-1, 1]) {
    const wx = side * w * 0.4;
    ctx.fillStyle = '#26302a';
    roundRect(ctx, wx - w * 0.11, h * 0.08, w * 0.22, h * 0.36, w * 0.07);
    ctx.fill();
    ellipse(ctx, wx, h * 0.27, w * 0.055, h * 0.085, '#e8e2cc');
    ellipse(ctx, wx, h * 0.27, w * 0.025, h * 0.04, racer.dark);
  }

  // Body shell: a rounded trapezoid, wider at the back.
  ctx.fillStyle = racer.body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, h * 0.36);
  ctx.lineTo(-w * 0.34, -h * 0.08);
  ctx.quadraticCurveTo(-w * 0.3, -h * 0.2, -w * 0.16, -h * 0.22);
  ctx.lineTo(w * 0.16, -h * 0.22);
  ctx.quadraticCurveTo(w * 0.3, -h * 0.2, w * 0.34, -h * 0.08);
  ctx.lineTo(w * 0.42, h * 0.36);
  ctx.quadraticCurveTo(0, h * 0.46, -w * 0.42, h * 0.36);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,38,28,0.55)';
  ctx.lineWidth = Math.max(1, w * 0.016);
  ctx.stroke();

  // Racing stripe and number plate.
  ctx.fillStyle = racer.accent;
  ctx.fillRect(-w * 0.07, -h * 0.2, w * 0.14, h * 0.52);
  ctx.fillStyle = '#f6f1de';
  roundRect(ctx, -w * 0.13, h * 0.1, w * 0.26, h * 0.2, w * 0.04);
  ctx.fill();
  ctx.fillStyle = racer.dark;
  ctx.font = `bold ${Math.max(7, h * 0.17)}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String((options.number || 1)), 0, h * 0.205);

  // Spoiler on two struts.
  ctx.fillStyle = racer.dark;
  ctx.fillRect(-w * 0.3, -h * 0.34, w * 0.06, h * 0.16);
  ctx.fillRect(w * 0.24, -h * 0.34, w * 0.06, h * 0.16);
  roundRect(ctx, -w * 0.46, -h * 0.44, w * 0.92, h * 0.13, w * 0.05);
  ctx.fill();
  ctx.fillStyle = racer.accent;
  ctx.fillRect(-w * 0.46, -h * 0.44, w * 0.92, h * 0.045);

  // Seat, driver torso and helmet with a sprout on top.
  ctx.fillStyle = '#33413a';
  roundRect(ctx, -w * 0.17, -h * 0.3, w * 0.34, h * 0.24, w * 0.07);
  ctx.fill();
  ctx.fillStyle = racer.dark;
  roundRect(ctx, -w * 0.14, -h * 0.42, w * 0.28, h * 0.2, w * 0.08);
  ctx.fill();
  ellipse(ctx, 0, -h * 0.56, w * 0.155, h * 0.19, racer.body);
  ctx.fillStyle = racer.accent;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.62, w * 0.155, h * 0.1, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,38,28,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.014);
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.56, w * 0.155, h * 0.19, 0, 0, Math.PI * 2);
  ctx.stroke();
  leafShape(ctx, 0, -h * 0.74, w * 0.16, -0.7, '#58b368');
  leafShape(ctx, 0, -h * 0.74, w * 0.13, -2.2, '#3e9e5f');

  // Exhaust pipes.
  ctx.fillStyle = '#9aa39c';
  for (const side of [-1, 1]) {
    ellipse(ctx, side * w * 0.22, h * 0.36, w * 0.045, h * 0.045, '#9aa39c');
    ellipse(ctx, side * w * 0.22, h * 0.36, w * 0.025, h * 0.025, '#3a443e');
  }
  ctx.restore();

  // Shield: a ring of leaves circling the kart.
  if (options.shield) {
    const ringY = baseY - h * 0.42;
    ctx.save();
    ctx.strokeStyle = 'rgba(88,179,104,0.85)';
    ctx.lineWidth = Math.max(1.5, w * 0.03);
    ctx.beginPath();
    ctx.ellipse(cx, ringY, w * 0.58, h * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const angle = (options.time || 0) * 2.4 + (i / 6) * Math.PI * 2;
      leafShape(ctx, cx + Math.cos(angle) * w * 0.58, ringY + Math.sin(angle) * h * 0.52,
        w * 0.16, angle + 0.6, '#58b368');
    }
    ctx.restore();
  }
}

// Roadside planting, one flat silhouette per prop kind. height is the full
// prop height in pixels; the palette comes from the course.
export function drawProp(ctx, type, cx, baseY, height, palette, flip) {
  const h = height;
  const dir = flip ? -1 : 1;
  ctx.save();
  ellipse(ctx, cx, baseY, h * 0.3, h * 0.055, 'rgba(20,40,24,0.28)');
  if (type === 'fern') {
    for (let i = -3; i <= 3; i++) {
      leafShape(ctx, cx, baseY - h * 0.06, h * (0.95 - Math.abs(i) * 0.13),
        -Math.PI / 2 + i * 0.34 * dir, i % 2 ? palette.leaf : palette.leafDark);
    }
  } else if (type === 'pot' || type === 'orchid' || type === 'citrus') {
    ctx.fillStyle = '#b85c38';
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.24, baseY - h * 0.34);
    ctx.lineTo(cx + h * 0.24, baseY - h * 0.34);
    ctx.lineTo(cx + h * 0.17, baseY);
    ctx.lineTo(cx - h * 0.17, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9a4a2c';
    ctx.fillRect(cx - h * 0.27, baseY - h * 0.42, h * 0.54, h * 0.09);
    if (type === 'pot') {
      ellipse(ctx, cx, baseY - h * 0.62, h * 0.3, h * 0.26, palette.leaf);
      ellipse(ctx, cx - h * 0.18, baseY - h * 0.5, h * 0.2, h * 0.17, palette.leafDark);
      ellipse(ctx, cx + h * 0.18, baseY - h * 0.52, h * 0.19, h * 0.16, palette.leaf);
      for (const [dx, dy] of [[-0.14, -0.68], [0.1, -0.76], [0.2, -0.56]]) {
        ellipse(ctx, cx + dx * h, baseY + dy * h, h * 0.055, h * 0.055, palette.accent);
      }
    } else if (type === 'orchid') {
      ctx.strokeStyle = palette.leafDark;
      ctx.lineWidth = Math.max(1, h * 0.03);
      ctx.beginPath();
      ctx.moveTo(cx, baseY - h * 0.4);
      ctx.quadraticCurveTo(cx + dir * h * 0.2, baseY - h * 0.75, cx + dir * h * 0.08, baseY - h * 0.98);
      ctx.stroke();
      leafShape(ctx, cx, baseY - h * 0.42, h * 0.42, -0.5 * dir, palette.leaf);
      leafShape(ctx, cx, baseY - h * 0.42, h * 0.36, Math.PI + 0.6 * dir, palette.leafDark);
      for (let i = 0; i < 4; i++) {
        const fx = cx + dir * h * (0.16 - i * 0.03);
        const fy = baseY - h * (0.72 + i * 0.09);
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ellipse(ctx, fx + Math.cos(a) * h * 0.05, fy + Math.sin(a) * h * 0.05, h * 0.045, h * 0.045, palette.accent);
        }
        ellipse(ctx, fx, fy, h * 0.03, h * 0.03, '#f6e3ee');
      }
    } else {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(cx - h * 0.035, baseY - h * 0.62, h * 0.07, h * 0.24);
      ellipse(ctx, cx, baseY - h * 0.78, h * 0.3, h * 0.27, palette.leaf);
      ellipse(ctx, cx - h * 0.2, baseY - h * 0.64, h * 0.2, h * 0.17, palette.leafDark);
      ellipse(ctx, cx + h * 0.2, baseY - h * 0.66, h * 0.19, h * 0.16, palette.leaf);
      for (const [dx, dy] of [[-0.18, -0.82], [0.05, -0.92], [0.2, -0.72], [-0.05, -0.68], [0.14, -0.86]]) {
        ellipse(ctx, cx + dx * h, baseY + dy * h, h * 0.05, h * 0.05, '#f09a3e');
      }
    }
  } else if (type === 'shrub') {
    ellipse(ctx, cx, baseY - h * 0.34, h * 0.36, h * 0.34, palette.leaf);
    ellipse(ctx, cx - h * 0.24, baseY - h * 0.22, h * 0.24, h * 0.22, palette.leafDark);
    ellipse(ctx, cx + h * 0.24, baseY - h * 0.24, h * 0.23, h * 0.21, palette.leaf);
    for (const [dx, dy] of [[-0.16, -0.44], [0.12, -0.52], [0.26, -0.3]]) {
      ellipse(ctx, cx + dx * h, baseY + dy * h, h * 0.045, h * 0.045, palette.accent);
    }
  } else if (type === 'mushroom') {
    ctx.fillStyle = '#efe6d0';
    roundRect(ctx, cx - h * 0.09, baseY - h * 0.42, h * 0.18, h * 0.42, h * 0.06);
    ctx.fill();
    ctx.fillStyle = '#c95a4a';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - h * 0.44, h * 0.34, h * 0.24, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy] of [[-0.16, -0.56], [0.08, -0.62], [0.2, -0.5]]) {
      ellipse(ctx, cx + dx * h, baseY + dy * h, h * 0.05, h * 0.04, '#f6ecd8');
    }
    ellipse(ctx, cx + dir * h * 0.3, baseY - h * 0.16, h * 0.16, h * 0.11, '#d97b5a');
  } else if (type === 'bamboo') {
    for (let i = -2; i <= 2; i++) {
      const bx = cx + i * h * 0.13;
      const bh = h * (0.92 - Math.abs(i) * 0.1);
      ctx.fillStyle = i % 2 ? '#5da864' : '#4a9455';
      ctx.fillRect(bx - h * 0.035, baseY - bh, h * 0.07, bh);
      ctx.fillStyle = 'rgba(30,60,36,0.5)';
      for (let j = 1; j < 4; j++) ctx.fillRect(bx - h * 0.035, baseY - bh * (j / 4), h * 0.07, Math.max(1, h * 0.016));
      leafShape(ctx, bx, baseY - bh, h * 0.3, -0.6 * dir, palette.leaf);
      leafShape(ctx, bx, baseY - bh * 0.82, h * 0.24, Math.PI + 0.7 * dir, palette.leafDark);
    }
  } else if (type === 'lily' || type === 'reed') {
    if (type === 'lily') {
      ellipse(ctx, cx, baseY - h * 0.1, h * 0.42, h * 0.13, '#3e8a5f');
      ellipse(ctx, cx + dir * h * 0.3, baseY - h * 0.04, h * 0.26, h * 0.09, '#357a52');
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        ellipse(ctx, cx + Math.cos(a) * h * 0.09, baseY - h * 0.3 + Math.sin(a) * h * 0.05,
          h * 0.07, h * 0.05, palette.accent);
      }
      ellipse(ctx, cx, baseY - h * 0.3, h * 0.05, h * 0.05, '#f6d87a');
      ctx.strokeStyle = palette.leafDark;
      ctx.lineWidth = Math.max(1, h * 0.025);
      ctx.beginPath(); ctx.moveTo(cx, baseY - h * 0.12); ctx.lineTo(cx, baseY - h * 0.28); ctx.stroke();
    } else {
      for (let i = -3; i <= 3; i++) {
        const bx = cx + i * h * 0.09;
        ctx.strokeStyle = i % 2 ? palette.leaf : palette.leafDark;
        ctx.lineWidth = Math.max(1, h * 0.03);
        ctx.beginPath();
        ctx.moveTo(bx, baseY);
        ctx.quadraticCurveTo(bx + dir * h * 0.06, baseY - h * 0.55, bx + dir * h * (0.1 + i * 0.02), baseY - h * (0.85 - Math.abs(i) * 0.07));
        ctx.stroke();
        if (i % 2 === 0) ellipse(ctx, bx + dir * h * 0.1, baseY - h * 0.82, h * 0.04, h * 0.1, '#8a6a42');
      }
    }
  } else if (type === 'cactus') {
    ctx.fillStyle = '#4a8a52';
    roundRect(ctx, cx - h * 0.11, baseY - h * 0.92, h * 0.22, h * 0.92, h * 0.1);
    ctx.fill();
    roundRect(ctx, cx - h * 0.34, baseY - h * 0.68, h * 0.14, h * 0.34, h * 0.06);
    ctx.fill();
    ctx.fillRect(cx - h * 0.34, baseY - h * 0.44, h * 0.24, h * 0.12);
    roundRect(ctx, cx + h * 0.2, baseY - h * 0.8, h * 0.14, h * 0.4, h * 0.06);
    ctx.fill();
    ctx.fillRect(cx + h * 0.1, baseY - h * 0.52, h * 0.24, h * 0.12);
    ellipse(ctx, cx, baseY - h * 0.96, h * 0.07, h * 0.06, '#e87a9a');
    ctx.strokeStyle = 'rgba(240,248,220,0.65)';
    ctx.lineWidth = Math.max(1, h * 0.014);
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.moveTo(cx - h * 0.05, baseY - h * (0.2 + j * 0.2));
      ctx.lineTo(cx + h * 0.05, baseY - h * (0.2 + j * 0.2));
      ctx.stroke();
    }
  } else if (type === 'pine') {
    ctx.fillStyle = '#5c4230';
    ctx.fillRect(cx - h * 0.04, baseY - h * 0.22, h * 0.08, h * 0.22);
    for (let tier = 0; tier < 3; tier++) {
      const tw = h * (0.62 - tier * 0.15);
      const ty = baseY - h * (0.18 + tier * 0.26);
      ctx.fillStyle = tier % 2 ? palette.leaf : palette.leafDark;
      ctx.beginPath();
      ctx.moveTo(cx - tw / 2, ty);
      ctx.lineTo(cx, ty - h * 0.42);
      ctx.lineTo(cx + tw / 2, ty);
      ctx.closePath();
      ctx.fill();
    }
  } else { // rock
    ctx.fillStyle = '#8b918c';
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.38, baseY);
    ctx.lineTo(cx - h * 0.24, baseY - h * 0.42);
    ctx.lineTo(cx + h * 0.05, baseY - h * 0.58);
    ctx.lineTo(cx + h * 0.34, baseY - h * 0.3);
    ctx.lineTo(cx + h * 0.4, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a7ada6';
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.24, baseY - h * 0.42);
    ctx.lineTo(cx + h * 0.05, baseY - h * 0.58);
    ctx.lineTo(cx + h * 0.12, baseY - h * 0.2);
    ctx.lineTo(cx - h * 0.08, baseY - h * 0.14);
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, cx - h * 0.1, baseY - h * 0.5, h * 0.14, h * 0.06, palette.leaf);
  }
  ctx.restore();
}

// A floating item box: a pale glass cube with a leaf mark, bobbing gently.
export function drawItemBox(ctx, cx, cy, size, time, phase) {
  const bob = Math.sin(time * 2.6 + (phase || 0)) * size * 0.07;
  const y = cy + bob;
  const s = size;
  ctx.save();
  ellipse(ctx, cx, cy + s * 0.62, s * 0.42, s * 0.1, 'rgba(20,40,24,0.3)');
  ctx.fillStyle = 'rgba(246,241,222,0.92)';
  roundRect(ctx, cx - s / 2, y - s / 2, s, s, s * 0.18);
  ctx.fill();
  ctx.strokeStyle = '#c96f3f';
  ctx.lineWidth = Math.max(1.5, s * 0.07);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201,111,63,0.55)';
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(cx - s / 2, y);
  ctx.lineTo(cx + s / 2, y);
  ctx.stroke();
  leafShape(ctx, cx - s * 0.05, y + s * 0.14, s * 0.42, -0.85, '#3e9e5f');
  leafShape(ctx, cx - s * 0.05, y + s * 0.14, s * 0.32, -2.25, '#58b368');
  ctx.restore();
}

// The flower gate arch spanning the road. halfWidth is the road half width in
// pixels at the gate, baseY the road surface line there.
export function drawGate(ctx, cx, baseY, halfWidth, palette, time, finish) {
  const topY = baseY - halfWidth * 0.92;
  ctx.save();
  ctx.strokeStyle = finish ? '#33413a' : '#5c6e52';
  ctx.lineWidth = Math.max(2, halfWidth * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth * 1.12, baseY);
  ctx.quadraticCurveTo(cx - halfWidth * 1.08, topY, cx, topY - halfWidth * 0.1);
  ctx.quadraticCurveTo(cx + halfWidth * 1.08, topY, cx + halfWidth * 1.12, baseY);
  ctx.stroke();
  // Vine leaves and blooms along the arch.
  const blooms = Math.max(5, Math.floor(halfWidth / 26));
  for (let i = 0; i <= blooms; i++) {
    const t = i / blooms;
    const angle = Math.PI * (1 - t);
    const bx = cx + Math.cos(angle) * halfWidth * 1.1;
    const by = baseY - Math.sin(angle) * halfWidth * 0.98 - halfWidth * 0.04;
    leafShape(ctx, bx, by, halfWidth * 0.14, angle + 0.8, i % 2 ? palette.leaf : palette.leafDark);
    if (i % 2 === 0) {
      ellipse(ctx, bx, by - halfWidth * 0.03, halfWidth * 0.045, halfWidth * 0.045,
        finish ? '#f6f1de' : palette.accent);
    }
  }
  if (finish) {
    const bannerW = halfWidth * 1.15;
    const bannerH = halfWidth * 0.24;
    const bx = cx - bannerW / 2;
    const by = topY - bannerH * 0.4;
    const cells = 10;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < cells; col++) {
        ctx.fillStyle = (row + col) % 2 ? '#26302a' : '#f6f1de';
        ctx.fillRect(bx + (col * bannerW) / cells, by + (row * bannerH) / 2, bannerW / cells, bannerH / 2);
      }
    }
    ctx.fillStyle = 'rgba(246,241,222,0.94)';
    const labelW = bannerW * 0.52;
    roundRect(ctx, cx - labelW / 2, by + bannerH * 0.14, labelW, bannerH * 0.72, bannerH * 0.2);
    ctx.fill();
    ctx.fillStyle = '#26302a';
    ctx.font = `bold ${Math.max(8, bannerH * 0.52)}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', cx, by + bannerH * 0.52);
  } else if (halfWidth > 90) {
    ctx.fillStyle = 'rgba(246,241,222,0.9)';
    const labelW = halfWidth * 0.86;
    const labelH = halfWidth * 0.17;
    roundRect(ctx, cx - labelW / 2, topY - labelH * 0.5, labelW, labelH, labelH * 0.4);
    ctx.fill();
    ctx.fillStyle = '#33582a';
    ctx.font = `bold ${Math.max(8, labelH * 0.58)}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BLOOM GATE', cx, topY + 1);
  }
  ctx.restore();
}

// Item icons for the HUD slot and the select screen.
export function drawItemIcon(ctx, item, cx, cy, size) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  if (item.icon === 'leaf') {
    leafShape(ctx, -s * 0.3, s * 0.3, s * 0.85, -0.8, item.color);
    ctx.strokeStyle = '#2f6b3a';
    ctx.lineWidth = Math.max(1.5, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.3);
    ctx.lineTo(s * 0.28, -s * 0.28);
    ctx.stroke();
  } else if (item.icon === 'pod') {
    ellipse(ctx, 0, 0, s * 0.3, s * 0.38, item.color);
    leafShape(ctx, 0, -s * 0.36, s * 0.34, -0.9, '#3e9e5f');
    ellipse(ctx, -s * 0.1, -s * 0.12, s * 0.08, s * 0.12, '#fbe3a1');
  } else if (item.icon === 'thorn') {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const radius = i % 2 ? s * 0.2 : s * 0.44;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, 0, 0, s * 0.13, s * 0.13, '#e4d8f4');
  } else if (item.icon === 'shield') {
    leafShape(ctx, -s * 0.34, s * 0.34, s * 0.95, -0.78, item.color);
    ctx.strokeStyle = 'rgba(246,241,222,0.9)';
    ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.46, s * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (item.icon === 'bee') {
    ellipse(ctx, 0, s * 0.05, s * 0.34, s * 0.26, item.color);
    ctx.fillStyle = '#33413a';
    ctx.fillRect(-s * 0.14, -s * 0.2, s * 0.11, s * 0.5);
    ctx.fillRect(s * 0.08, -s * 0.2, s * 0.11, s * 0.5);
    ellipse(ctx, -s * 0.08, -s * 0.3, s * 0.2, s * 0.11, 'rgba(220,238,246,0.9)');
    ellipse(ctx, s * 0.16, -s * 0.32, s * 0.17, s * 0.1, 'rgba(220,238,246,0.75)');
  } else if (item.icon === 'rain') {
    ellipse(ctx, 0, -s * 0.18, s * 0.36, s * 0.24, '#dfeaf2');
    ellipse(ctx, -s * 0.24, -s * 0.08, s * 0.22, s * 0.16, '#c9dcea');
    ctx.strokeStyle = item.color;
    ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.lineCap = 'round';
    for (const dx of [-0.24, 0, 0.24]) {
      ctx.beginPath();
      ctx.moveTo(dx * s, s * 0.08);
      ctx.lineTo(dx * s - s * 0.08, s * 0.38);
      ctx.stroke();
    }
  } else if (item.icon === 'mist') {
    for (const [dy, w] of [[-0.2, 0.72], [0.02, 0.9], [0.24, 0.62]]) {
      ctx.fillStyle = 'rgba(200,220,222,0.9)';
      roundRect(ctx, -s * w / 2, dy * s - s * 0.09, s * w, s * 0.18, s * 0.09);
      ctx.fill();
    }
  } else if (item.icon === 'gust') {
    ctx.strokeStyle = item.color;
    ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.lineCap = 'round';
    for (const [dy, len] of [[-0.24, 0.62], [0, 0.85], [0.24, 0.55]]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, dy * s);
      ctx.lineTo(s * (len - 0.42), dy * s);
      ctx.stroke();
    }
    leafShape(ctx, s * 0.18, -s * 0.34, s * 0.36, -0.4, '#58b368');
  } else { // golden seed
    ellipse(ctx, 0, s * 0.08, s * 0.26, s * 0.36, item.color);
    leafShape(ctx, 0, -s * 0.26, s * 0.4, -1.1, '#58b368');
    leafShape(ctx, 0, -s * 0.26, s * 0.32, -2.0, '#3e9e5f');
    ellipse(ctx, -s * 0.09, -s * 0.04, s * 0.07, s * 0.13, '#fdf0c0');
  }
  ctx.restore();
}

export { roundRect, ellipse, leafShape };
