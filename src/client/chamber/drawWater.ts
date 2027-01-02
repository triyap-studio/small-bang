import { cloudHeight, HOLLOWS, outline, surface, SWELL_LASTS, type Water, type WaterReading } from './water.ts';
import { NARROW, scale, type Point, type Size } from './world.ts';

type Screen = CanvasRenderingContext2D;
const BONE = '#e9e4d4';
const AMBER = '#ffb347';
const FOAM = '#d8f7fd';
const SPRAY = '#9fe6f4';
const CIRCLE = Math.PI * 2;
/** Where Moles fly to: their counter. */
const COUNTER: Point = [70, 66];
/** Each round part of a cloud: where, and how large. */
const PUFFS = [[-46, 2, 17], [-26, -9, 23], [0, -17, 28], [25, -9, 24], [46, 3, 16], [10, 0, 24], [-14, 1, 22]] as const;
/** From 0 to 1, always the same for the same number. */
const scattered = (i: number): number => { const all = Math.sin(i * 127.1) * 4375.5; return all - Math.floor(all); };

function line(on: Screen, points: Point[], up = 0): void {
  points.forEach(([x, y], i) => i ? on.lineTo(x, y - up) : on.moveTo(x, y - up));
}

/** What never moves: sky, far hills and the ground. Drawn once for each size, on its own canvas. */
const drawn = new WeakMap<Screen, { key: string; ground: Point[] }>();
function drawBackdrop(on: Screen, { width, height }: Size): Point[] {
  const ground = outline({ width, height });
  const unit = scale({ width, height });
  const sky = on.createLinearGradient(0, 0, 0, height * 0.75);
  sky.addColorStop(0, '#060a11');
  sky.addColorStop(1, '#13263a');
  on.fillStyle = sky;
  on.fillRect(0, 0, width, height);
  on.fillStyle = BONE;
  for (let i = 0; i < 60; i++) {
    const high = scattered(i + 200) * 0.5;
    const size = 0.5 + scattered(i + 400) * 0.8;
    on.globalAlpha = 0.35 * (1 - high * 1.6);
    on.fillRect(scattered(i) * width, high * height, size, size);
  }
  on.globalAlpha = 1;
  for (const [top, colour, hills] of [[0.5, '#132234', 2.1], [0.56, '#101c2b', 3.4]] as const) {
    on.fillStyle = colour;
    on.beginPath();
    on.moveTo(0, height);
    for (let x = 0; x <= width + 6; x += 6) {
      const at = x / width;
      on.lineTo(x, height * (top + 0.05 * at - Math.abs(Math.sin(at * hills * 2 + top * 9)) * 0.075 - Math.sin(at * 14 + top * 60) * 0.008));
    }
    on.lineTo(width, height);
    on.fill();
  }
  const earth = on.createLinearGradient(0, height * 0.58, 0, height);
  earth.addColorStop(0, '#1a2536');
  earth.addColorStop(1, '#0a101a');
  on.save();
  on.beginPath();
  line(on, [[0, height], ...ground, [width + 4, height]]);
  on.closePath();
  on.fillStyle = earth;
  on.fill();
  on.clip();
  on.strokeStyle = BONE;
  on.lineWidth = 1;
  on.setLineDash([1.5, 5]);
  for (let deep = 1; deep < 12; deep++) {
    on.globalAlpha = 0.2 * (1 - deep / 13);
    on.beginPath();
    line(on, ground.filter((_, i) => i % 3 === 0).map(([x, y]): Point => [x, y + deep * 11 * unit + Math.sin(x / width * 18 + deep * 9) * 1.5]));
    on.stroke();
  }
  on.restore();
  on.strokeStyle = BONE;
  on.globalAlpha = 0.5;
  on.lineWidth = 1.2;
  on.beginPath();
  line(on, ground);
  on.stroke();
  on.globalAlpha = 1;
  return ground;
}

function drawCloud(on: Screen, x: number, y: number, size: number, alpha: number, own: number): void {
  on.save();
  on.translate(x, y);
  on.scale(size, size);
  on.beginPath();
  on.rect(-90, -70, 180, 80);
  on.clip();
  on.beginPath();
  PUFFS.forEach(([X, Y, r], i) => { const round = r * (1 + Math.sin(own + i * 1.7) * 0.12); on.moveTo(X + round, Y); on.arc(X, Y, round, 0, CIRCLE); });
  const light = on.createLinearGradient(0, -48, 0, 12);
  light.addColorStop(0, '#dfe5ec');
  light.addColorStop(0.55, '#8b99ad');
  light.addColorStop(1, '#33415a');
  on.fillStyle = light;
  on.globalAlpha = alpha;
  on.fill();
  on.restore();
}

function drawClouds(on: Screen, water: Water, { width, height }: Size): void {
  const narrow = width < NARROW;
  const puffed = water.calm ? 0 : Math.max(0, 1 - Math.abs(water.time - water.puffed) / 0.8) * 0.06;
  for (let i = 0; i < Math.ceil(water.clouds); i++) {
    const drift = water.calm ? 0 : water.time * (3 + i % 3);
    const x = ((i * 0.618 + 0.2) % 1 * (width + 120) + drift) % (width + 140) - 70;
    drawCloud(on, x, cloudHeight(i, narrow) * height, (0.62 + i * 0.43 % 1 * 0.45) * scale({ width, height }) * (1 + puffed), Math.min(1, water.clouds - i) * 0.93, i);
  }
}

function drawHollow(on: Screen, water: Water, i: number, ground: Point[], { width, height }: Size): void {
  const hollow = HOLLOWS[i]!;
  const full = water.levels[i]!;
  if (full < 0.03) return;
  const top = surface(hollow, full) * height;
  const bottom = ground.filter(([x, y]) => x >= hollow.from * width && x <= hollow.to * width && y > top);
  if (bottom.length < 2) return;
  const unit = scale({ width, height });
  const time = water.calm ? 0 : water.time;
  const high = water.calm ? 0 : hollow.made > 2 ? 1.1 : 0.45;
  const waves = bottom.map(([x]): Point => [x, top + (Math.sin(x * 0.09 / unit + time * 1.8 + hollow.from * 20) + Math.sin(x * 0.05 / unit - time * 1.1)) * high * unit]);
  const light = on.createLinearGradient(0, top, 0, top + Math.max(12, hollow.depth * height));
  light.addColorStop(0, '#5cc3da');
  light.addColorStop(0.25, '#2b86a8');
  light.addColorStop(1, '#0f3252');
  on.save();
  on.beginPath();
  line(on, [...waves, ...bottom.toReversed()]);
  on.closePath();
  on.fillStyle = light;
  on.fill();
  if (hollow.made > 1) {
    on.clip();
    on.globalAlpha = 0.16;
    on.strokeStyle = '#c9f3fb';
    on.lineWidth = 1.2;
    on.beginPath();
    const [left, wide] = [bottom[0]![0], bottom.at(-1)![0] - bottom[0]![0]];
    for (let row = 0; row < hollow.depth * height / 16; row++) {
      for (let j = 0; j < 4; j++) {
        const at = (j * 0.31 + row * 0.17 + time * 0.012 * (row % 2 ? 1 : -1)) % 1;
        const x = left + (at + 1) % 1 * wide;
        on.moveTo(x, top + 9 + row * 13 * unit);
        on.lineTo(x + (14 + j * 6) * unit, top + 9 + row * 13 * unit);
      }
    }
    on.stroke();
  }
  on.restore();
  on.strokeStyle = FOAM;
  on.lineWidth = 1.6;
  on.beginPath();
  line(on, waves);
  on.stroke();
  const age = water.time - (water.swelled.get(i) ?? -Infinity);
  if (age >= SWELL_LASTS) return;
  on.strokeStyle = AMBER;
  on.globalAlpha = (1 - age / SWELL_LASTS) * 0.9;
  on.lineWidth = 2.5;
  on.beginPath();
  line(on, waves, water.calm ? 3 : age * 16 * unit);
  on.stroke();
  on.globalAlpha = 1;
}

/** Oceans: a sea beyond the valley, behind its ground. */
function drawOcean(on: Screen, water: Water, ground: Point[], { width, height }: Size): void {
  if (water.ocean < 0.02) return;
  const top = (0.66 - 0.17 * water.ocean) * height;
  const time = water.calm ? 0 : water.time;
  const unit = scale({ width, height });
  const light = on.createLinearGradient(0, top, 0, height * 0.72);
  light.addColorStop(0, '#22607c');
  light.addColorStop(0.2, '#153f5b');
  light.addColorStop(1, '#0a1c2e');
  on.save();
  on.globalAlpha = Math.min(1, water.ocean * 5);
  on.beginPath();
  line(on, [[0, top], [width, top], ...ground.toReversed()]);
  on.closePath();
  on.fillStyle = light;
  on.fill();
  on.clip();
  on.strokeStyle = '#c9f3fb';
  // Waves, longer as they come closer.
  for (let row = 0; row < 7; row++) {
    const y = top + (3 + row * row * 2.2 + row * 3) * unit;
    on.globalAlpha = 0.26 - row * 0.025;
    on.lineWidth = (0.8 + row * 0.18) * unit;
    on.beginPath();
    for (let j = 0; j < 9; j++) {
      const x = ((j * 0.1237 + row * 0.29 + time * (0.004 + row * 0.002) * (row % 2 ? 1 : -1)) % 1 + 1) % 1 * (width + 80) - 60;
      const bob = Math.sin(time * 1.2 + j * 2 + row) * unit;
      on.moveTo(x, y + bob);
      on.lineTo(x + (16 + row * 7 + j % 3 * 9) * unit, y + bob);
    }
    on.stroke();
  }
  on.restore();
  const age = water.time - water.rolled;
  on.strokeStyle = age < SWELL_LASTS ? AMBER : FOAM;
  on.globalAlpha = age < SWELL_LASTS ? 1 - age / SWELL_LASTS * 0.5 : 0.5;
  on.lineWidth = age < SWELL_LASTS ? 2.2 : 1;
  on.beginPath();
  on.moveTo(0, top);
  on.lineTo(width, top);
  on.stroke();
  on.globalAlpha = 1;
}

/** Water running along the ground, where it is dry. */
function drawStreams(on: Screen, water: Water, { stream, river }: WaterReading, ground: Point[], { width, height }: Size): void {
  if (!stream && !river) return;
  const [from, to] = [stream ? 0.03 : 0.525, river ? 0.79 : 0.43];
  on.beginPath();
  let drawing = false;
  for (const [x, y] of ground) {
    const at = x / width;
    const wet = HOLLOWS.some((hollow, i) => water.levels[i]! >= 0.03 && at >= hollow.from && at <= hollow.to && y > surface(hollow, water.levels[i]!) * height);
    if (at < from || at > to || wet) { drawing = false; continue; }
    if (drawing) on.lineTo(x, y - 1);
    else on.moveTo(x, y - 1);
    drawing = true;
  }
  on.lineCap = 'round';
  for (const [colour, wide, alpha, dashes] of [['#2b86a8', 3.4, 0.35, []], ['#c9f3fb', 1.8, 0.95, [7, 9]]] as const) {
    on.strokeStyle = colour;
    on.lineWidth = wide * Math.max(0.8, scale({ width, height }));
    on.globalAlpha = alpha;
    on.setLineDash([...dashes]);
    on.lineDashOffset = water.calm ? 0 : -water.time * 26;
    on.stroke();
  }
  on.setLineDash([]);
  on.globalAlpha = 1;
}

function drawRain(on: Screen, water: Water, size: Size): void {
  const unit = scale(size);
  on.lineCap = 'round';
  for (const { x, y, thick } of water.drops) {
    on.strokeStyle = SPRAY;
    on.globalAlpha = 0.45;
    on.lineWidth = thick * unit * 0.8;
    on.beginPath();
    on.moveTo(x, y - thick * 7);
    on.lineTo(x, y);
    on.stroke();
    on.globalAlpha = 1;
    on.fillStyle = FOAM;
    on.beginPath();
    on.arc(x, y, thick * Math.max(0.8, unit), 0, CIRCLE);
    on.fill();
  }
  on.lineWidth = 1.2;
  on.strokeStyle = FOAM;
  on.fillStyle = SPRAY;
  for (const { x, y, wet, done } of water.ripples) {
    on.globalAlpha = (1 - done) * 0.8;
    on.beginPath();
    if (wet) {
      const grown = water.calm ? 0.5 : done;
      on.ellipse(x, y, (3 + grown * 13) * unit, (1 + grown * 2.4) * unit, 0, 0, CIRCLE);
      on.stroke();
      continue;
    }
    for (const side of [-1, 0, 1]) {
      const [X, Y] = [x + side * done * 12 * unit, y - Math.sin(Math.min(1, done * 1.2) * Math.PI) * (9 - Math.abs(side) * 3) * unit];
      on.moveTo(X + 0.9, Y);
      on.arc(X, Y, 0.9, 0, CIRCLE);
    }
    on.fill();
  }
  on.globalAlpha = 1;
}

function drawMoles(on: Screen, water: Water, size: Size): void {
  const unit = scale(size);
  const r = 2.9 * Math.max(0.85, unit);
  for (const { x, y, angle, done } of water.moles) {
    const gone = done ** 2;
    const from = y - 26 * Math.min(1, done * 3) * unit;
    const [X, Y] = [x + (COUNTER[0] - x) * gone + Math.sin(done * 5 + angle) * 8 * (1 - gone), from + (COUNTER[1] - from) * gone];
    on.globalAlpha = (1 - gone) * 0.95;
    on.fillStyle = AMBER;
    on.beginPath();
    on.arc(X, Y, r, 0, CIRCLE);
    on.fill();
    on.fillStyle = BONE;
    for (const side of [-0.9, 0.9]) {
      on.beginPath();
      on.arc(X + Math.cos(angle + done * 2 + side) * r * 1.35, Y + Math.sin(angle + done * 2 + side) * r * 1.35, r * 0.55, 0, CIRCLE);
      on.fill();
    }
  }
  on.globalAlpha = 1;
}

function drawVapour(on: Screen, water: Water, size: Size): void {
  const unit = scale(size);
  const clouds = cloudHeight(0, size.width < NARROW) * size.height;
  on.fillStyle = '#dfe9f2';
  for (const { x, y, to, sway, done } of water.vapour) {
    if (done <= 0) continue;
    const up = done * done * (3 - 2 * done);
    on.globalAlpha = Math.sin(done * Math.PI) * 0.55;
    on.beginPath();
    on.arc(x + Math.sin(done * 6 + sway) * 10 * unit + (to - x) * up * 0.35, y + (clouds - y) * up, (1.2 + done * 4.5) * unit, 0, CIRCLE);
    on.fill();
  }
  on.globalAlpha = 1;
}

export function drawWater(screen: Screen, backdrop: Screen, water: Water, now: WaterReading, size: Size): void {
  const key = `${size.width} ${size.height} ${backdrop.canvas.width}`;
  let still = drawn.get(backdrop);
  if (still?.key !== key) {
    still = { key, ground: drawBackdrop(backdrop, size) };
    drawn.set(backdrop, still);
  }
  const { ground } = still;
  screen.globalAlpha = 1;
  screen.drawImage(backdrop.canvas, 0, 0, size.width, size.height);
  drawOcean(screen, water, ground, size);
  drawClouds(screen, water, size);
  HOLLOWS.forEach((_, i) => drawHollow(screen, water, i, ground, size));
  drawStreams(screen, water, now, ground, size);
  drawRain(screen, water, size);
  drawMoles(screen, water, size);
  drawVapour(screen, water, size);
}
