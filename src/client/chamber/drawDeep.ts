import { type Body, type Deep } from './deep.ts';
import { scale, type Point, type Size } from './world.ts';

type Screen = CanvasRenderingContext2D;
const BONE = '#e9e4d4';
const AMBER = '#ffb347';
const CIRCLE = Math.PI * 2;
/** From 0 to 1, always the same for the same number. */
const scattered = (i: number): number => { const all = Math.sin(i * 127.1) * 4375.5; return all - Math.floor(all); };

/** What never moves: a faint web and Galaxies too far to tell. Drawn once for each size, on its own canvas. */
const drawn = new WeakMap<Screen, string>();
function drawSpace(on: Screen, { width, height }: Size): void {
  on.globalAlpha = 1;
  on.fillStyle = '#05070f';
  on.fillRect(0, 0, width, height);
  for (let i = 0; i < 26; i++) {
    const along = i / 25;
    const [x, y] = [along * width, (0.72 - 0.22 * Math.sin(along * 5) + (scattered(i) - 0.5) * 0.2) * height];
    const r = width * (0.07 + scattered(i + 60) * 0.1);
    const light = on.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, i % 3 ? '#24305a' : '#3c2850');
    light.addColorStop(1, '#24305a00');
    on.globalAlpha = 0.34;
    on.fillStyle = light;
    on.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 70; i++) {
    on.save();
    on.translate(scattered(i + 7) * width, scattered(i + 300) * height);
    on.rotate(scattered(i + 11) * CIRCLE);
    on.globalAlpha = 0.08 + scattered(i + 90) * 0.18;
    on.fillStyle = ['#ffd9b0', '#b8c8ff', BONE, '#e0a0a8'][i % 4]!;
    const r = 0.7 + scattered(i + 40) * 1.5;
    on.beginPath();
    on.ellipse(0, 0, r * 1.7, r * (0.35 + scattered(i) * 0.6), 0, 0, CIRCLE);
    on.fill();
    on.restore();
  }
  on.globalAlpha = 1;
}

/** Each body once, as a picture of this many pixels: drawing it again for each would be slow. */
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
function glow(on: Screen, x: number, y: number, r: number, colour: string, alpha: number): void {
  const light = on.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, colour);
  light.addColorStop(1, `${colour}00`);
  on.globalAlpha = alpha;
  on.fillStyle = light;
  on.fillRect(x - r, y - r, r * 2, r * 2);
}

const CLOUDS = [['#c8506e', '#e59a62', '#6b6fd0'], ['#3f9db0', '#5a7be0', '#d06a8c'], ['#d98a4a', '#b8506a', '#4f8fc0']] as const;
const cloud = (kind: number): HTMLCanvasElement => picture(`cloud${kind}`, (on) => {
  const colours = CLOUDS[kind]!;
  on.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) glow(on, (scattered(kind * 40 + i) - 0.5) * 120, (scattered(kind * 40 + i + 19) - 0.5) * 84, 46 + scattered(i) * 26, colours[i % 3]!, 0.16);
  // Threads that wander from the middle: it is gas, not a ball.
  for (let thread = 0; thread < 13; thread++) {
    const own = kind * 1000 + thread * 50;
    let [x, y] = [(scattered(own) - 0.5) * 60, (scattered(own + 1) - 0.5) * 44];
    let angle = scattered(own + 2) * CIRCLE;
    for (let i = 0; i < 22; i++) {
      angle += (scattered(own + i * 3) - 0.5) * 1.1;
      x += Math.cos(angle) * 6.5;
      y += Math.sin(angle) * 5;
      const fades = (1 - i / 22) * Math.max(0, 1 - Math.hypot(x / 125, y / 105));
      glow(on, x, y, 7 + scattered(own + i) * 13, colours[thread % 3]!, 0.3 * fades);
    }
  }
  on.globalAlpha = 0.9;
  on.fillStyle = '#fff2dc';
  for (let i = 0; i < 12; i++) {
    on.beginPath();
    on.arc((scattered(kind + i * 3) - 0.5) * 130, (scattered(kind + i * 5 + 1) - 0.5) * 90, 0.8 + scattered(i) * 1.2, 0, CIRCLE);
    on.fill();
  }
});
const swarm = (): HTMLCanvasElement => picture('swarm', (on) => {
  glow(on, 0, 0, 120, '#ffdf9e', 0.5);
  for (let i = 0; i < 330; i++) {
    const [angle, far] = [scattered(i) * CIRCLE, scattered(i + 777) ** 2.1 * 140];
    on.globalAlpha = 0.45 + scattered(i + 5) * 0.5;
    on.fillStyle = ['#fff4d8', '#ffd78a', '#ffb98a', '#cfe2ff'][i % 4]!;
    on.beginPath();
    on.arc(Math.cos(angle) * far, Math.sin(angle) * far, 1.6 + scattered(i + 8) * 2.2, 0, CIRCLE);
    on.fill();
  }
});
const SPIRALS = [[2, 3.4, '#a9c4ff', '#ff9fb0'], [2, 2.5, '#cdd6ff', '#ffc48a'], [3, 3, '#9fd8ee', '#e0a0e0']] as const;
const spiral = (kind: number): HTMLCanvasElement => picture(`spiral${kind}`, (on) => {
  const [arms, turns, cold, warm] = SPIRALS[kind]!;
  glow(on, 0, 0, 150, cold, 0.3);
  for (let i = 0; i < 1150; i++) {
    const own = kind * 2000 + i;
    const along = scattered(own) ** 0.8;
    const far = 14 + along * 136;
    const wide = (scattered(own + 3) + scattered(own + 8) - 1) * (0.22 + along * 0.4);
    const angle = (i % arms) * CIRCLE / arms + along * turns * 1.5 + wide;
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
    on.globalAlpha = (0.25 + scattered(own + 2) * 0.6) * (1.1 - along * 0.75);
    on.fillStyle = i % 11 === 0 ? warm : i % 3 ? cold : '#fff6e0';
    on.beginPath();
    on.arc(x, y, 1 + scattered(own + 6) * (i % 11 === 0 ? 3.4 : 2), 0, CIRCLE);
    on.fill();
  }
  glow(on, 0, 0, 52, '#ffdca0', 0.95);
  glow(on, 0, 0, 24, '#fffaf0', 1);
});

/** Everything that falls spirals in, faster and faster. */
function drawnIn([x, y]: Point, [X, Y]: Point, done: number): Point {
  const left = 1 - done ** 2;
  const angle = done ** 1.6 * 1.7;
  const [dx, dy] = [(x - X) * left, (y - Y) * left];
  return [X + dx * Math.cos(angle) - dy * Math.sin(angle), Y + dx * Math.sin(angle) + dy * Math.cos(angle)];
}

function drawBody(on: Screen, body: Body, deep: Deep, centre: Point, size: Size): void {
  const { kind, index, seen, hot, falls } = body;
  const unit = Math.max(0.62, scale(size));
  const time = deep.calm ? 0 : deep.time;
  let at: Point = [body.x * size.width, body.y * size.height];
  if (falls) at = drawnIn(at, centre, falls);
  else if (kind === 2) {
    const near = deep.leaning * 0.3;
    at = [at[0] + (size.width / 2 - at[0]) * near, at[1] + (size.height * 0.62 - at[1]) * near];
  }
  const r = body.r * unit * (falls ? 1 - falls ** 2 : deep.calm ? 1 : 0.5 + 0.5 * seen);
  if (r <= 0.3) return;
  on.save();
  on.translate(...at);
  on.save();
  if (kind === 0) {
    on.globalAlpha = seen * 0.85;
    on.rotate(index * 1.3 + Math.sin(time * 0.05 + index) * 0.06 + falls * 2);
    on.drawImage(cloud(index % 3), -r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
  } else if (kind === 1) {
    on.globalAlpha = seen;
    on.rotate(time * 0.04 + index);
    on.drawImage(swarm(), -r, -r, r * 2, r * 2);
  } else {
    on.globalAlpha = seen;
    on.rotate(index * 2.4);
    on.scale(1, 0.42 + scattered(index + 20) * 0.45);
    // It comes up turning fast, then slowly.
    on.rotate(-time * 0.07 - (deep.calm ? 0 : (1 - seen) ** 2 * 4) - index);
    on.drawImage(spiral(index % 3), -r, -r, r * 2, r * 2);
  }
  on.restore();
  if (hot > 0 && !falls) {
    on.globalAlpha = hot * 0.8 * seen;
    on.strokeStyle = AMBER;
    on.lineWidth = 1.5;
    on.beginPath();
    on.arc(0, 0, r * (kind === 0 ? 0.8 : 1.05) + (time ? (1 - hot) * 8 : 0) * unit, 0, CIRCLE);
    on.stroke();
  }
  on.restore();
}

/** Every star of Interstellar, or nearly. */
function drawPoints(on: Screen, deep: Deep, centre: Point, { width, height }: Size): void {
  const falls = deep.falling;
  const time = deep.calm ? 0 : deep.time;
  const count = Math.ceil(deep.points);
  for (let i = 0; i < count; i++) {
    let at: Point = [(i * 0.7549 + 0.31) % 1 * width, (0.3 + (i * 0.5698 + 0.17) % 1 * 0.68) * height];
    if (falls) at = drawnIn(at, centre, falls);
    on.globalAlpha = (0.35 + scattered(i) * 0.5) * (time ? 0.88 + 0.12 * Math.sin(time * 1.1 + i) : 1) * (1 - falls ** 4) * Math.min(1, deep.points - i);
    on.fillStyle = ['#ffd98a', '#ff9a78', '#fff6e0', '#9fc6ff'][i % 4]!;
    on.beginPath();
    on.arc(at[0], at[1], 0.6 + scattered(i + 50) ** 3 * 1.1, 0, CIRCLE);
    on.fill();
  }
}

export function drawDeep(screen: Screen, space: Screen, deep: Deep, size: Size): void {
  const key = `${size.width} ${size.height} ${space.canvas.width}`;
  if (drawn.get(space) !== key) {
    drawSpace(space, size);
    drawn.set(space, key);
  }
  screen.globalAlpha = 1;
  screen.drawImage(space.canvas, 0, 0, size.width, size.height);
  const centre: Point = [deep.centre[0] * size.width, deep.centre[1] * size.height];
  const clouds = deep.bodies.filter(({ kind }) => kind === 0);
  for (const body of clouds) drawBody(screen, body, deep, centre, size);
  drawPoints(screen, deep, centre, size);
  for (const { x, y, angle, done } of deep.sparks) {
    const far = (18 + 60 * done) * Math.max(0.62, scale(size));
    screen.globalAlpha = Math.sin(done * Math.PI) * 0.9;
    screen.fillStyle = '#ffe6b8';
    screen.beginPath();
    screen.arc(x * size.width + Math.cos(angle + done) * far, y * size.height + Math.sin(angle + done) * far * 0.7, 1.5, 0, CIRCLE);
    screen.fill();
  }
  for (const body of deep.bodies) if (body.kind !== 0) drawBody(screen, body, deep, centre, size);
  // Where all of it gathers, brighter as it comes: never a flash.
  const falls = deep.falling;
  if (falls) glow(screen, ...centre, 46 * Math.max(0.62, scale(size)) * falls, '#ffdca0', falls * 0.45);
  screen.globalAlpha = 1;
}
