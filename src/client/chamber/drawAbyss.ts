import { type Abyss, type Body } from './abyss.ts';
import { scale, type Point, type Size } from './world.ts';

type Screen = CanvasRenderingContext2D;
const AMBER = '#ffb347';
const CIRCLE = Math.PI * 2;
/** From 0 to 1, always the same for the same number. */
const scattered = (i: number): number => { const all = Math.sin(i * 127.1) * 4375.5; return all - Math.floor(all); };
const unitOf = (size: Size): number => Math.max(0.62, scale(size));

function glow(on: Screen, x: number, y: number, r: number, colour: string, alpha: number): void {
  const light = on.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, colour);
  light.addColorStop(1, `${colour}00`);
  on.globalAlpha = alpha;
  on.fillStyle = light;
  on.fillRect(x - r, y - r, r * 2, r * 2);
}

/** What never moves. Drawn once for each size, on its own canvas. */
const drawn = new WeakMap<Screen, string>();
function drawSpace(on: Screen, { width, height }: Size): void {
  on.globalAlpha = 1;
  on.fillStyle = '#04050b';
  on.fillRect(0, 0, width, height);
  for (let i = 0; i < 7; i++) glow(on, scattered(i + 3) * width, (0.35 + scattered(i + 21) * 0.6) * height, width * (0.16 + scattered(i) * 0.14), i % 2 ? '#1d1838' : '#0f2436', 0.55);
  on.globalAlpha = 1;
}

/** Each body once, as a picture of this many pixels. */
const WIDE = 320;
const pictures = new Map<string, HTMLCanvasElement>();
function picture(name: string, draw: (on: Screen) => void): HTMLCanvasElement {
  const known = pictures.get(name);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = WIDE;
  const on = canvas.getContext('2d')!;
  on.translate(WIDE / 2, WIDE / 2);
  draw(on);
  pictures.set(name, canvas);
  return canvas;
}

/** The sky inside each Universe, and its edge. */
const SKIES = [['#274a86', '#ffcf94', '#8fd6ea'], ['#5b2c62', '#ffb6a0', '#d9a6ee'], ['#1f5a5c', '#ffe6a8', '#8fe0c4'], ['#5a3a24', '#ffd28c', '#f0b890']] as const;
const universe = (kind: number): HTMLCanvasElement => picture(`universe${kind}`, (on) => {
  const [deep, warm, edge] = SKIES[kind]!;
  const R = 140;
  on.save();
  on.beginPath();
  on.arc(0, 0, R, 0, CIRCLE);
  on.clip();
  on.fillStyle = '#060814';
  on.fillRect(-R, -R, R * 2, R * 2);
  for (let i = 0; i < 5; i++) glow(on, (scattered(kind * 30 + i) - 0.5) * 190, (scattered(kind * 30 + i + 9) - 0.5) * 190, 60 + scattered(i) * 55, deep, 0.6);
  // Small spirals and stars, as in the field of the stage before.
  for (let i = 0; i < 7; i++) {
    const own = kind * 90 + i * 11;
    const [angle, far] = [i * 2.4 + kind, 22 + Math.sqrt(i / 7) * 98];
    on.save();
    on.translate(Math.cos(angle) * far, Math.sin(angle) * far);
    on.rotate(scattered(own) * CIRCLE);
    on.scale(1, 0.4 + scattered(own + 2) * 0.5);
    const r = 13 + scattered(own + 4) * 14;
    for (let dot = 0; dot < 64; dot++) {
      const along = dot / 64;
      const turn = (dot % 2) * Math.PI + along * 4.6;
      on.globalAlpha = 0.9 - along * 0.65;
      on.fillStyle = dot % 5 ? edge : warm;
      on.beginPath();
      on.arc(Math.cos(turn) * along * r, Math.sin(turn) * along * r, 1.5, 0, CIRCLE);
      on.fill();
    }
    glow(on, 0, 0, r * 0.45, warm, 0.95);
    on.restore();
  }
  on.fillStyle = '#fff6e0';
  for (let i = 0; i < 46; i++) {
    on.globalAlpha = 0.25 + scattered(i + kind) * 0.6;
    on.beginPath();
    on.arc((scattered(i * 2 + kind) - 0.5) * 270, (scattered(i * 2 + 51 + kind) - 0.5) * 270, 0.8 + scattered(i) * 1.1, 0, CIRCLE);
    on.fill();
  }
  // Glass: darker inside, lit at its edge.
  const glass = on.createRadialGradient(0, 0, R * 0.62, 0, 0, R);
  glass.addColorStop(0, `${edge}00`);
  glass.addColorStop(0.82, `${edge}30`);
  glass.addColorStop(1, `${edge}b0`);
  on.globalAlpha = 1;
  on.fillStyle = glass;
  on.fillRect(-R, -R, R * 2, R * 2);
  on.restore();
  on.globalAlpha = 0.75;
  on.strokeStyle = '#f4f7ff';
  on.lineCap = 'round';
  on.lineWidth = 4;
  on.beginPath();
  on.arc(0, 0, R * 0.9, Math.PI * 1.1, Math.PI * 1.42);
  on.stroke();
});
const planet = (kind: number): HTMLCanvasElement => picture(`planet${kind}`, (on) => {
  const edge = ['#a99cf0', '#7fc6e0', '#c79ad8'][kind]!;
  const R = 84;
  // The light it bends around itself.
  glow(on, 0, 0, 156, edge, 0.34);
  on.globalAlpha = 1;
  on.fillStyle = '#020207';
  on.beginPath();
  on.arc(0, 0, R, 0, CIRCLE);
  on.fill();
  const rim = on.createLinearGradient(-R, -R, R, R);
  rim.addColorStop(0, '#f2eeff');
  rim.addColorStop(0.4, edge);
  rim.addColorStop(0.75, `${edge}28`);
  on.strokeStyle = rim;
  on.lineWidth = 7;
  on.stroke();
});

/** Knots of the web, in parts of the picture, then what joins close ones: the first threads are spread over the whole picture. */
const KNOTS = Array.from({ length: 30 }, (_, i): Point => [-0.06 + (i * 0.7549 + 0.4) % 1 * 1.12, 0.3 + (i * 0.5698 + 0.2) % 1 * 0.66]);
const WEB = KNOTS.flatMap((knot, i) => KNOTS
  .map((other, j) => ({ i, j, far: Math.hypot((knot[0] - other[0]) * 1.77, knot[1] - other[1]) }))
  .filter(({ j }) => j !== i).sort((a, b) => a.far - b.far).slice(0, 3))
  .filter(({ i, j }, at, all) => !all.slice(0, at).some((one) => one.i === j && one.j === i))
  .map((thread, at) => ({ ...thread, order: scattered(at + 400) })).sort((a, b) => a.order - b.order);

/** Threads of Dark matter, between knots that hardly move. */
function drawThreads(on: Screen, abyss: Abyss, { width, height }: Size): void {
  const time = abyss.calm ? 0 : abyss.time;
  const knot = (i: number): Point => [KNOTS[i]![0] * width + Math.sin(time * 0.09 + i) * 7, KNOTS[i]![1] * height + Math.cos(time * 0.07 + i * 2) * 6];
  on.lineCap = 'round';
  for (const [i, { i: start, j: end }] of WEB.slice(0, Math.ceil(abyss.threads)).entries()) {
    const strength = Math.min(1, abyss.threads - i);
    const [from, to] = [knot(start), knot(end)];
    const bend = (scattered(i + 70) - 0.5) * 0.5;
    const middle: Point = [(from[0] + to[0]) / 2 + (to[1] - from[1]) * bend, (from[1] + to[1]) / 2 - (to[0] - from[0]) * bend];
    const colour = ['#8474d6', '#5490b4', '#9a68ac'][i % 3]!;
    on.strokeStyle = colour;
    for (const [wide, alpha] of [[9, 0.06], [4, 0.1], [1.1, 0.34]] as const) {
      on.globalAlpha = alpha * strength;
      on.lineWidth = wide;
      on.beginPath();
      on.moveTo(...from);
      on.quadraticCurveTo(...middle, ...to);
      on.stroke();
    }
    // It gathers at its knot.
    on.fillStyle = colour;
    for (const [r, alpha] of [[9, 0.1], [4, 0.2], [1.7, 0.8]] as const) {
      on.globalAlpha = alpha * strength;
      on.beginPath();
      on.arc(...from, r, 0, CIRCLE);
      on.fill();
    }
    // A bead that slides along it.
    const along = (scattered(i + 9) + time * 0.05) % 1;
    const rest = 1 - along;
    const [x, y] = [0, 1].map((axis) => rest * rest * from[axis]! + 2 * rest * along * middle[axis]! + along * along * to[axis]!) as Point;
    on.globalAlpha = Math.sin(along * Math.PI) * 0.8 * strength;
    on.fillStyle = '#d8d0ff';
    on.beginPath();
    on.arc(x, y, 1.3, 0, CIRCLE);
    on.fill();
  }
}

/** Dark energy pushes everything apart. */
function drawSpecks(on: Screen, abyss: Abyss, { width, height }: Size): void {
  const time = abyss.calm ? 0 : abyss.time;
  const count = Math.ceil(abyss.specks);
  on.strokeStyle = '#9fe4f2';
  on.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const far = (scattered(i + 3) + time * (0.025 + scattered(i) * 0.03)) % 1;
    const angle = i * 2.39996;
    const [x, y] = [Math.cos(angle), Math.sin(angle) * 0.62];
    const [near, end] = [far ** 1.3 * width * 0.56, (far ** 1.3 + 0.006 + far * 0.02) * width * 0.56];
    on.globalAlpha = Math.sin(far * Math.PI) * 0.55 * Math.min(1, abyss.specks - i);
    on.lineWidth = 1.3;
    on.beginPath();
    on.moveTo(width / 2 + x * near, height * 0.6 + y * near);
    on.lineTo(width / 2 + x * end, height * 0.6 + y * end);
    on.stroke();
  }
}

function drawTide(on: Screen, abyss: Abyss, { width, height }: Size): void {
  if (abyss.tide <= 0) return;
  const time = abyss.calm ? 0 : abyss.time;
  const top = height * (0.97 - abyss.tide * 0.3);
  for (const [deep, alpha, colour] of [[0, 0.5, '#4a3a9a'], [9, 0.55, '#2c2a78']] as const) {
    const water = on.createLinearGradient(0, top - 10, 0, height);
    water.addColorStop(0, colour);
    water.addColorStop(1, `${colour}20`);
    on.globalAlpha = alpha * Math.min(1, abyss.tide * 6);
    on.fillStyle = water;
    on.beginPath();
    on.moveTo(0, height);
    for (let x = 0; x <= 24; x++) on.lineTo(x / 24 * width, top + deep + Math.sin(x * 0.7 + time * 0.5 + deep) * 3.5 + Math.sin(x * 0.31 - time * 0.3) * 4);
    on.lineTo(width, height);
    on.fill();
  }
}

function drawBody(on: Screen, body: Body, abyss: Abyss, centre: Point, size: Size): void {
  const { kind, index, seen, hot, sinks } = body;
  const unit = unitOf(size);
  const time = abyss.calm ? 0 : abyss.time;
  let [x, y] = [body.x * size.width, body.y * size.height + (kind === 0 ? Math.sin(time * 0.3 + index * 2) * 4 : 0)];
  if (kind === 1) {
    x += Math.cos(time * 0.16 + index * 1.7) * 9 * unit;
    y += Math.sin(time * 0.16 + index * 1.7) * 5 * unit;
  }
  if (sinks) { x += (centre[0] - x) * sinks ** 2; y += (centre[1] - y) * sinks ** 2; }
  const r = body.r * unit * (sinks ? 1 - 0.8 * sinks ** 2 : abyss.calm ? 1 : 0.5 + 0.5 * seen);
  on.globalAlpha = seen * (sinks ? 1 - sinks ** 4 : 1);
  // Each picture leaves some room around its body.
  const half = r * (kind === 0 ? 160 / 140 : 160 / 84);
  on.drawImage(kind === 0 ? universe(index % 4) : planet(index % 3), x - half, y - half, half * 2, half * 2);
  if (hot > 0 && !sinks) {
    on.globalAlpha = hot * 0.8 * seen;
    on.strokeStyle = AMBER;
    on.lineWidth = 1.5;
    on.beginPath();
    on.arc(x, y, r * 1.1 + (time ? (1 - hot) * 9 : 0) * unit, 0, CIRCLE);
    on.stroke();
  }
}

export function drawAbyss(screen: Screen, space: Screen, abyss: Abyss, size: Size): void {
  const { width, height } = size;
  const key = `${width} ${height} ${space.canvas.width}`;
  if (drawn.get(space) !== key) {
    drawSpace(space, size);
    drawn.set(space, key);
  }
  screen.globalAlpha = 1;
  screen.drawImage(space.canvas, 0, 0, width, height);
  // Multiverses: bubbles too wide for the picture.
  for (let i = 0; i < Math.ceil(abyss.far); i++) {
    screen.globalAlpha = 0.16 * Math.min(1, abyss.far - i);
    screen.strokeStyle = ['#b6a6ff', '#8fd6ea', '#e6a6c8', '#ffd9a0'][i]!;
    screen.lineWidth = 2;
    screen.beginPath();
    screen.arc([0.2, 0.86, 0.55, 0.05][i]! * width, [1.05, 0.9, 1.3, 0.3][i]! * height, [0.42, 0.36, 0.5, 0.3][i]! * width, 0, CIRCLE);
    screen.stroke();
  }
  drawThreads(screen, abyss, size);
  drawSpecks(screen, abyss, size);
  const centre: Point = [width / 2, height * 0.64];
  for (const body of abyss.bodies) if (body.kind === 0) drawBody(screen, body, abyss, centre, size);
  drawTide(screen, abyss, size);
  for (const body of abyss.bodies) if (body.kind === 1) drawBody(screen, body, abyss, centre, size);
  const { sinking, wall } = abyss;
  if (sinking) glow(screen, ...centre, 40 * unitOf(size) * sinking, '#a99cf0', sinking * 0.5);
  if (wall) {
    // The wall slows down and fades as it goes: never a flash.
    const r = (1 - (1 - wall) ** 2) * width * 0.62;
    for (const [wide, alpha] of [[16, 0.1], [2, 0.6]] as const) {
      screen.globalAlpha = alpha * (1 - wall);
      screen.strokeStyle = '#c8bcff';
      screen.lineWidth = wide;
      screen.beginPath();
      screen.arc(...centre, r, 0, CIRCLE);
      screen.stroke();
    }
  }
  screen.globalAlpha = 1;
}
