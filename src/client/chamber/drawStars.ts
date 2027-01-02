import { type Kind, type Star, type StarReading, type Stars } from './stars.ts';
import { scale, type Point, type Size } from './world.ts';

type Screen = CanvasRenderingContext2D;
const BONE = '#e9e4d4';
const AMBER = '#ffb347';
const CIRCLE = Math.PI * 2;
/** Where Stardust flies to: its counter. */
const COUNTER: Point = [70, 40];
/** From 0 to 1, always the same for the same number. */
const scattered = (i: number): number => { const all = Math.sin(i * 127.1) * 4375.5; return all - Math.floor(all); };

/** What never moves: far stars and the nebula. Drawn once for each size, on its own canvas. */
const drawn = new WeakMap<Screen, string>();
const CLOUDS = [
  [0.3, 0.7, 0.42, '#7a3b52', 0.3], [0.62, 0.55, 0.4, '#2c5f78', 0.3], [0.85, 0.8, 0.34, '#8a5a34', 0.24], [0.12, 0.45, 0.3, '#2f4a7c', 0.26],
  [0.5, 0.85, 0.36, '#9a5340', 0.2], [0.72, 0.35, 0.26, '#56407a', 0.24], [0.42, 0.5, 0.2, '#3d8090', 0.2],
] as const;
function drawNebula(on: Screen, { width, height }: Size): void {
  on.globalAlpha = 1;
  on.fillStyle = '#070a13';
  on.fillRect(0, 0, width, height);
  for (const [x, y, wide, colour, alpha] of CLOUDS) {
    // Each cloud is made of smaller ones, or it would look like a lamp.
    for (let i = 0; i < 9; i++) {
      const own = x * 90 + i * 7;
      const r = wide * width * (0.25 + scattered(own) * 0.4);
      const [X, Y] = [(x + (scattered(own + 1) - 0.5) * wide) * width, (y + (scattered(own + 2) - 0.5) * wide * 0.9) * height];
      const light = on.createRadialGradient(X, Y, 0, X, Y, r);
      light.addColorStop(0, colour);
      light.addColorStop(1, `${colour}00`);
      on.globalAlpha = alpha * 0.55;
      on.fillStyle = light;
      on.fillRect(X - r, Y - r, r * 2, r * 2);
    }
  }
  // Darker at the top, where the numbers are.
  const shade = on.createLinearGradient(0, 0, 0, height * 0.5);
  shade.addColorStop(0, '#070a13e0');
  shade.addColorStop(1, '#070a1300');
  on.globalAlpha = 1;
  on.fillStyle = shade;
  on.fillRect(0, 0, width, height * 0.5);
  on.fillStyle = BONE;
  for (let i = 0; i < 150; i++) {
    const size = 0.5 + scattered(i + 400) * 0.8;
    on.globalAlpha = 0.12 + scattered(i + 90) * 0.35;
    on.fillRect(scattered(i) * width, scattered(i + 200) * height, size, size);
  }
  on.globalAlpha = 1;
}

/** Each kind once, as a picture: `BOX` radii wide. Drawing its light again for each star would be slow. */
const BOX = 8;
const COLOURS: Record<0 | 1 | 2 | 3 | 4 | 7 | 8, readonly [core: string, edge: string, light: string, glow: number]> = {
  0: ['#e0906a', '#8f4430', '#b4553a', 0.35],
  1: ['#fff8dc', '#ffd873', '#ffc24d', 0.6],
  2: ['#ffb58a', '#c8432c', '#d9492f', 0.45],
  3: ['#ffffff', '#9fd0ff', '#5fa4ff', 0.75],
  4: ['#f0a080', '#a83a2c', '#b8402f', 0.3],
  // A Quasi-star: so large that its light is a thin veil.
  7: ['#ffb07a', '#b5402c', '#e0603a', 0.5],
  // A White dwarf.
  8: ['#ffffff', '#dff3ff', '#bfe4ff', 0.6],
};
const pictures = new Map<number, HTMLCanvasElement>();
function picture(kind: keyof typeof COLOURS): HTMLCanvasElement {
  const known = pictures.get(kind);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320;
  const on = canvas.getContext('2d')!;
  const r = 320 / BOX;
  const [core, edge, light, glow] = COLOURS[kind];
  on.translate(160, 160);
  const around = on.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 4);
  around.addColorStop(0, light);
  around.addColorStop(0.25, `${light}55`);
  around.addColorStop(1, `${light}00`);
  on.globalAlpha = glow;
  on.fillStyle = around;
  on.fillRect(-160, -160, 320, 320);
  on.globalAlpha = 1;
  const body = on.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r);
  body.addColorStop(0, core);
  body.addColorStop(0.55, core);
  body.addColorStop(1, edge);
  on.fillStyle = body;
  on.beginPath();
  on.arc(0, 0, r, 0, CIRCLE);
  on.fill();
  // Spots that make the large ones a globe and not a dot.
  if (kind === 2 || kind === 4) {
    on.clip();
    for (let i = 0; i < 9; i++) {
      on.fillStyle = i % 2 ? '#7d1f1633' : '#ffd0a033';
      on.beginPath();
      on.arc((scattered(i + 3) - 0.5) * r * 1.7, (scattered(i + 40) - 0.5) * r * 1.7, r * (0.15 + scattered(i + 9) * 0.25), 0, CIRCLE);
      on.fill();
    }
  }
  // What holds a Quasi-star up is the hole inside it, seen through the gas.
  if (kind === 7) {
    const heart = on.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.8);
    for (const [at, colour] of [[0, '#fffbe8'], [0.3, '#ffe9b0'], [0.6, '#ffc07a88'], [1, '#ffc07a00']] as const) heart.addColorStop(at, colour);
    on.fillStyle = heart;
    on.fillRect(-r, -r, r * 2, r * 2);
    on.fillStyle = '#0a0406';
    on.beginPath();
    on.arc(0, 0, r * 0.17, 0, CIRCLE);
    on.fill();
  }
  pictures.set(kind, canvas);
  return canvas;
}

function spikes(on: Screen, r: number, far: number, colour: string, turn: number): void {
  on.strokeStyle = colour;
  on.lineWidth = Math.max(0.7, r * 0.12);
  on.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = turn + i * Math.PI / 2;
    on.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    on.lineTo(Math.cos(angle) * r * far, Math.sin(angle) * r * far);
  }
  on.stroke();
}

function drawPulsar(on: Screen, r: number, time: number, own: number, seen: number): void {
  const turn = time * 1.1 + own * 2;
  for (const side of [0, Math.PI]) {
    const [x, y] = [Math.cos(turn + side) * r * 9, Math.sin(turn + side) * r * 9 * 0.7];
    const beam = on.createLinearGradient(0, 0, x, y);
    beam.addColorStop(0, '#bfeaffcc');
    beam.addColorStop(1, '#bfeaff00');
    on.fillStyle = beam;
    on.beginPath();
    on.moveTo(0, 0);
    on.lineTo(x - y * 0.14, y + x * 0.14);
    on.lineTo(x + y * 0.14, y - x * 0.14);
    on.fill();
  }
  on.globalAlpha = seen;
  on.fillStyle = '#eafaff';
  on.beginPath();
  on.arc(0, 0, r, 0, CIRCLE);
  on.fill();
}

/** What falls in shines: in front of it, and bent over it from behind. */
function drawHole(on: Screen, r: number, time: number): void {
  const glow = on.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 3.4);
  glow.addColorStop(0, '#ff9a4a88');
  glow.addColorStop(1, '#ff9a4a00');
  on.fillStyle = glow;
  on.fillRect(-r * 3.4, -r * 3.4, r * 6.8, r * 6.8);
  on.rotate(-0.25);
  on.fillStyle = '#020306';
  on.beginPath();
  on.arc(0, 0, r, 0, CIRCLE);
  on.fill();
  for (const [far, wide, colour] of [[1.3, 0.34, '#ff8a3a88'], [1.12, 0.2, '#ffe2b0']] as const) {
    on.strokeStyle = colour;
    on.lineWidth = r * wide;
    on.beginPath();
    on.arc(0, 0, r * far, 0, CIRCLE);
    on.stroke();
  }
  // A thin blade of light, brighter on the side that comes closer.
  const blade = on.createLinearGradient(-r * 3, 0, r * 3, 0);
  for (const [at, colour] of [[0, '#ff8a3a00'], [0.25, '#fff4dc'], [0.5, '#ffd08a'], [0.8, '#e0703a'], [1, '#ff8a3a00']] as const) blade.addColorStop(at, colour);
  on.fillStyle = blade;
  on.beginPath();
  on.ellipse(0, r * 0.12, r * 3, r * (0.26 + 0.03 * Math.sin(time * 1.6)), 0, 0, CIRCLE);
  on.fill();
}

/** How large something that falls in on itself still is: it swells a little first. */
const falling = (done: number): number => done <= 0 ? 1 : Math.max(0, done < 0.3 ? 1 + done * 0.6 : 1.18 * (1 - ((done - 0.3) / 0.7) ** 2));

function drawStar(on: Screen, star: Star, { white }: StarReading, time: number, size: Size): void {
  const { kind, index, seen, hot, falls } = star;
  const unit = Math.max(0.7, scale(size));
  const own = kind * 5 + index;
  const sway = time ? 2.5 * unit : 0;
  const r = star.r * unit * falling(falls) * (time ? 0.6 + 0.4 * seen : 1);
  if (r <= 0.05) return;
  on.save();
  on.translate(star.x * size.width + Math.sin(time * 0.23 + own) * sway, star.y * size.height + Math.cos(time * 0.19 + own * 2) * sway);
  // Never a blink: the light only breathes.
  const light = time ? 0.9 + 0.1 * Math.sin(time * (0.9 + scattered(own)) + own) : 1;
  on.globalAlpha = seen * light;
  if (kind === 5) drawPulsar(on, r, time, index, seen);
  else if (kind === 6) drawHole(on, r, time + index);
  else {
    const dwarf = kind === 4 && white;
    const round = dwarf ? r * 0.35 : r;
    if (dwarf) {
      on.lineWidth = r * 0.22;
      for (const [far, colour] of [[1.15, '#7fd6e866'], [1.45, '#d9727255']] as const) {
        on.strokeStyle = colour;
        on.beginPath();
        on.ellipse(0, 0, r * far, r * far * 0.8, own, 0, CIRCLE);
        on.stroke();
      }
    }
    on.drawImage(picture(dwarf ? 8 : kind as Exclude<Kind, 5 | 6>), -round * BOX / 2, -round * BOX / 2, round * BOX, round * BOX);
    if (kind === 3) spikes(on, r, 2.9, '#cfe6ffaa', 0);
    if (kind === 1 && index % 4 === 0) spikes(on, r, 2.6, '#ffe9b088', Math.PI / 4);
  }
  if (hot > 0 && !falls) {
    on.globalAlpha = hot * 0.9 * seen;
    on.strokeStyle = AMBER;
    on.lineWidth = 1.6;
    on.beginPath();
    on.arc(0, 0, r + (4 + (time ? (1 - hot) * 9 : 0)) * unit, 0, CIRCLE);
    on.stroke();
  }
  on.restore();
}

/** What a star throws off: a thin cloud with a bright edge, not a hoop. */
function drawRings(on: Screen, stars: Stars, size: Size): void {
  for (const { x, y, r, done } of stars.rings) {
    const far = r + (1 - (1 - done) ** 2) * (r + 26 * scale(size));
    const shell = on.createRadialGradient(x, y, 0, x, y, far);
    for (const [at, colour] of [[0, '#ffcf9422'], [0.55, '#d9727a18'], [0.82, '#d9727a70'], [0.93, '#ffcf94c0'], [1, '#ffcf9400']] as const) shell.addColorStop(at, colour);
    on.globalAlpha = (1 - done) * 0.7;
    on.fillStyle = shell;
    on.beginPath();
    on.arc(x, y, far, 0, CIRCLE);
    on.fill();
  }
  on.globalAlpha = 1;
}

function drawMotes(on: Screen, stars: Stars, size: Size): void {
  on.fillStyle = '#ffdf9e';
  const r = 1.4 * Math.max(0.8, scale(size));
  for (const { from: [x, y], bend, done } of stars.motes) {
    const gone = done * done * (3 - 2 * done);
    const aside = Math.sin(done * Math.PI) * bend * 90;
    on.globalAlpha = Math.sin(done * Math.PI) * 0.85;
    on.beginPath();
    on.arc(x + (COUNTER[0] - x) * gone + aside, y + (COUNTER[1] - y) * gone - aside * 0.5, r, 0, CIRCLE);
    on.fill();
  }
  on.globalAlpha = 1;
}

export function drawStars(screen: Screen, nebula: Screen, stars: Stars, now: StarReading, size: Size): void {
  const key = `${size.width} ${size.height} ${nebula.canvas.width}`;
  if (drawn.get(nebula) !== key) {
    drawNebula(nebula, size);
    drawn.set(nebula, key);
  }
  screen.globalAlpha = 1;
  screen.drawImage(nebula.canvas, 0, 0, size.width, size.height);
  const time = stars.calm ? 0 : stars.time + 1;
  for (const star of stars.stars) drawStar(screen, star, now, time, size);
  drawRings(screen, stars, size);
  drawMotes(screen, stars, size);
  screen.globalAlpha = 1;
}
