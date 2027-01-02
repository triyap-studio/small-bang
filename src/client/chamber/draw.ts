import { along, beneath, bodies, NARROW, scale, SWEEP_LASTS, SWELL_LASTS, type Point, type Reading, type Size, type Track, type World } from './world.ts';

type Screen = CanvasRenderingContext2D;
const INK = '#070b12';
const BONE = '#e9e4d4';
const AMBER = '#ffb347';
const PALE = '#7fd6e8';
const PREON = '#b9a2ff';
const QUARKS = ['#ff8272', '#8fd694', '#5fa8ff'];
const CIRCLE = Math.PI * 2;
/** Where quarks fly to: the counter. */
const COUNTER: Point = [60, 36];
const MOST_SPIRALS = 12;

/** Three atoms, a ring, two rings: where they are, and which are joined. */
const ring = Array.from({ length: 6 }, (_, i): Point => [Math.cos(i * 1.047) * 46, Math.sin(i * 1.047) * 46]);
const ringBonds: Point[] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]];
const SHAPES: { atoms: Point[]; bonds: Point[] }[] = [
  { atoms: [[-42, 20], [0, -16], [44, 18]], bonds: [[0, 1], [1, 2]] },
  { atoms: ring, bonds: ringBonds },
  { atoms: [...ring, [84, -80], [126, -56], [126, 0]].map(([x, y]): Point => [x! - 30, y! + 20]), bonds: [...ringBonds, [5, 6], [6, 7], [7, 8], [8, 0]] },
];

/** Grain of the tracks. Never `Math.random`: the game draws from it. */
let seed = 20270101;
const grain = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

function dot(on: Screen, x: number, y: number, r: number, colour: string): void {
  on.fillStyle = colour;
  on.beginPath();
  on.arc(x, y, r, 0, CIRCLE);
  on.fill();
}
function glow(on: Screen, x: number, y: number, r: number, colour: string, alpha: number): void {
  const light = on.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, colour);
  light.addColorStop(1, `${colour}00`);
  on.globalAlpha = alpha;
  on.fillStyle = light;
  on.fillRect(x - r, y - r, r * 2, r * 2);
  on.globalAlpha = 1;
}
function line(on: Screen, points: Point[]): void {
  points.forEach(([x, y], i) => i ? on.lineTo(x, y) : on.moveTo(x, y));
}

function drawAtom(on: Screen, x: number, y: number, size: number, time: number, orbits: number, alpha: number): void {
  glow(on, x, y, 46 * size, AMBER, 0.38 * alpha);
  for (let i = 0; i < orbits; i++) {
    const [wide, high] = [(30 + i * 7) * size, (11 + i * 2.5) * size];
    on.save();
    on.translate(x, y);
    on.rotate(0.5 + i * (Math.PI / Math.max(2, orbits)) + time * 0.05);
    on.strokeStyle = PALE;
    on.globalAlpha = alpha * 0.5;
    on.lineWidth = 1.2;
    on.beginPath();
    on.ellipse(0, 0, wide, high, 0, 0, CIRCLE);
    on.stroke();
    const turn = time * (1.7 + i * 0.35) + i * 2;
    for (let behind = 3; behind >= 0; behind--) {
      on.globalAlpha = alpha * (1 - behind * 0.28);
      dot(on, Math.cos(turn - behind * 0.13) * wide, Math.sin(turn - behind * 0.13) * high, (3 - behind * 0.55) * size, '#c9f3fb');
    }
    on.restore();
  }
  on.globalAlpha = alpha;
  for (let i = orbits * 2; i >= 0; i--) {
    const angle = i * 2.4 + time * 0.12;
    const away = 4.4 * size * Math.sqrt(i);
    dot(on, x + Math.cos(angle) * away, y + Math.sin(angle) * away, 4.6 * size, i % 2 ? '#ffd79a' : AMBER);
  }
  on.globalAlpha = 1;
}

function drawMolecule(on: Screen, x: number, y: number, size: number, time: number, shape: number, calm: boolean, alpha: number): void {
  const { atoms, bonds } = SHAPES[shape]!;
  const lean = calm ? 0 : Math.sin(time * 0.07) * 0.5;
  const shake = calm ? 0 : 1.8;
  const places = atoms.map(([X, Y], i): Point => [
    x + (X * Math.cos(lean) - Y * Math.sin(lean)) * size + Math.sin(time * 1.4 + i * 2) * shake,
    y + (X * Math.sin(lean) + Y * Math.cos(lean)) * size + Math.cos(time * 1.2 + i) * shake,
  ]);
  on.strokeStyle = AMBER;
  on.lineCap = 'round';
  for (const [width, strength] of [[9, 0.16], [3.2, 0.85]] as const) {
    on.globalAlpha = strength * alpha;
    on.lineWidth = width * size;
    on.beginPath();
    for (const [from, to] of bonds) line(on, [places[from]!, places[to]!]);
    on.stroke();
  }
  on.globalAlpha = 1;
  places.forEach(([X, Y], i) => drawAtom(on, X, Y, size * (i % 2 ? 0.62 : 0.5), time + i * 3, 1, alpha));
}

function drawBodies(on: Screen, world: World, made: number[], size: Size, alpha: number): void {
  const { atoms, molecules, orbits, shape } = bodies(made, size.width < NARROW);
  const unit = scale(size);
  const body = (kind: 'atom' | 'molecule', index: number, show: (x: number, y: number, grown: number, time: number) => void): void => {
    const [x, y] = world.place(kind, index, size);
    const age = world.time - (world.swelled.get(`${kind}${index}`) ?? -Infinity);
    show(x, y, world.calm || age > 0.7 ? 1 : 1 + Math.sin(age / 0.7 * Math.PI) * 0.28, world.calm ? index : world.time + index * 9);
    if (age >= SWELL_LASTS) return;
    on.strokeStyle = AMBER;
    on.globalAlpha = (1 - age / SWELL_LASTS) * 0.8;
    on.lineWidth = 2;
    on.beginPath();
    on.arc(x, y, (world.calm ? 44 : 16 + age * 80) * unit, 0, CIRCLE);
    on.stroke();
    on.globalAlpha = 1;
  };
  for (let i = 0; i < atoms; i++) body('atom', i, (x, y, grown, time) => drawAtom(on, x, y, (0.78 + i % 3 * 0.12) * unit * grown, time, orbits, alpha));
  for (let i = 0; i < molecules; i++) body('molecule', i, (x, y, grown, time) => drawMolecule(on, x, y, (shape ? 0.82 : 1.05) * unit * grown, time, shape, world.calm, alpha));
}

/** Where Quarks are by three, away from atoms and molecules. */
const TRIOS: Point[] = [[0.15, 0.66], [0.37, 0.74], [0.6, 0.53], [0.8, 0.63], [0.47, 0.94], [0.92, 0.9], [0.2, 0.94], [0.7, 0.93], [0.95, 0.68], [0.05, 0.5]];
/** True vacuum: a mist of Preons, some on their way to the counter, and Quarks that nothing holds yet. */
function drawBeneath(on: Screen, world: World, under: number[], held: boolean, { width, height }: Size, alpha: number): void {
  const { preons, trios } = beneath(under, width < NARROW);
  const time = world.calm ? 0 : world.time;
  const unit = scale({ width, height });
  for (let i = world.slow ? 1 : 0; i < preons; i += world.slow ? 2 : 1) {
    const x = ((i * 0.618 + 0.13) % 1) * width + Math.sin(time * 0.23 + i * 1.7) * 14;
    const y = (0.2 + 0.78 * (i * 0.7549 % 1)) * height + Math.cos(time * 0.19 + i * 2.3) * 11;
    on.globalAlpha = alpha * (0.5 + 0.28 * Math.sin(time * 1.1 + i * 2.9));
    dot(on, x, y, (1.3 + i % 3 * 0.5) * (0.5 + unit / 2), PREON);
    // One in five goes up to the Mass they make, and comes back from where it was.
    if (world.calm || i % 5 || under[0] === 0) continue;
    const way = (time * 0.28 + i * 0.382) % 1;
    on.globalAlpha = alpha * Math.sin(way * Math.PI) * 0.85;
    dot(on, x + (COUNTER[0] - x) * way ** 2, y + (COUNTER[1] - y) * way ** 2, 1.9 * unit + 0.3, held ? AMBER : PREON);
  }
  for (let i = 0; i < trios; i++) {
    const age = world.time - (world.swelled.get(`quark${i}`) ?? -Infinity);
    const grown = world.calm || age > 0.7 ? 1 : 1 + Math.sin(age / 0.7 * Math.PI) * 0.6;
    const [x, y] = [TRIOS[i]![0] * width + Math.sin(time * 0.27 + i * 2.1) * 9, TRIOS[i]![1] * height + Math.cos(time * 0.33 + i * 1.3) * 7];
    const places = QUARKS.map((_, j): Point => {
      const angle = time * (i % 2 ? 0.9 : -0.9) + i + j * 2.09;
      return [x + Math.cos(angle) * 9 * unit * grown, y + Math.sin(angle) * 9 * unit * grown];
    });
    on.globalAlpha = alpha * 0.3;
    on.strokeStyle = BONE;
    on.lineWidth = 1;
    on.beginPath();
    line(on, [...places, places[0]!]);
    on.stroke();
    on.globalAlpha = alpha * 0.9;
    places.forEach(([X, Y], j) => dot(on, X, Y, 2.7 * unit * grown, QUARKS[j]!));
  }
  on.globalAlpha = 1;
}

/** What the game starts with: three quarks, and an empty chamber. */
function drawStart(on: Screen, world: World, { width, height }: Size): void {
  const time = world.calm ? 0 : world.time * 0.5;
  QUARKS.forEach((colour, i) => {
    const [x, y] = [width / 2 + Math.cos(time + i * 2.09) * 20, height * 0.58 + Math.sin(time + i * 2.09) * 20 + Math.sin(time * 1.3) * 4];
    glow(on, x, y, 16, colour, 0.5);
    dot(on, x, y, 4, colour);
  });
}

/** One faint golden track for each goal reached. */
function drawSpirals(on: Screen, world: World, goals: number, size: Size): void {
  on.strokeStyle = AMBER;
  on.globalAlpha = 0.2;
  on.lineWidth = 1.6;
  const shown = Math.min(goals, MOST_SPIRALS);
  for (let i = 0; i < shown; i++) {
    const spiral = {
      x: size.width * (0.5 + 0.3 * Math.sin(i * 2.4)), y: size.height * (0.58 + 0.16 * Math.cos(i * 3.1)),
      r: (150 + i * 20) * scale(size), angle: i * 1.3, turn: i % 2 ? 13 : -13,
    };
    const drawn = world.bolt && !world.calm && i === shown - 1 ? Math.min(1, world.bolt.age / 1.4) : 1;
    on.beginPath();
    line(on, Array.from({ length: Math.ceil(150 * drawn) + 1 }, (_, j) => along(spiral, j / 150)));
    on.stroke();
  }
  on.globalAlpha = 1;
}

/** It glows in from both sides. */
function drawCharge(on: Screen, world: World, { width, height }: Size): void {
  const { charge } = world;
  if (charge < 0.005) return;
  const time = world.calm ? 0 : world.time;
  for (const side of [0, 1]) {
    const colour = side ? PALE : AMBER;
    const edge = side ? width : 0;
    const inward = side ? -1 : 1;
    const light = on.createLinearGradient(edge, 0, edge + inward * width * 0.42, 0);
    for (let i = 0; i <= 8; i++) light.addColorStop(i / 8, colour + Math.round(255 * (1 - i / 8) ** 2.6).toString(16).padStart(2, '0'));
    on.globalAlpha = charge * 0.34;
    on.fillStyle = light;
    on.fillRect(0, 0, width, height);
    on.strokeStyle = colour;
    on.lineCap = 'round';
    for (let i = 0; i < Math.floor(charge * 9); i++) {
      const y = height * (0.2 + 0.78 * ((i * 0.618 + side * 0.3) % 1));
      const long = (30 + 75 * charge) * scale({ width, height }) * (0.55 + 0.45 * (i * 0.37 % 1)) * (0.8 + 0.2 * Math.sin(time * 1.1 + i * 2));
      const at = (j: number): Point => [edge + inward * long * j / 9, y + (Math.sin(i * 7 + j * 1.9 + time * 1.3) * 3 + Math.sin(i * 3 + j * 0.7) * 6) * j / 7];
      for (let j = 1; j <= 9; j++) {
        on.globalAlpha = (0.15 + 0.6 * charge) * (1 - j / 10);
        on.lineWidth = 2.2 * (1 - j / 12);
        on.beginPath();
        line(on, [at(j - 1), at(j)]);
        on.stroke();
      }
    }
  }
  on.globalAlpha = 1;
}

/** How far each track is already drawn. */
const drawn = new WeakMap<Track, number>();
function stamp(on: Screen, track: Track, from: number, to: number, alpha: number): void {
  const dots = Math.max(1, Math.ceil((to - from) * track.r * Math.abs(track.turn) * 0.62 / 2.7));
  for (let i = 1; i <= dots; i++) {
    const done = from + (to - from) * i / dots;
    const [x, y] = along(track, done);
    on.globalAlpha = alpha * (0.45 + 0.55 * done);
    dot(on, x + (grain() - 0.5) * 0.8, y + (grain() - 0.5) * 0.8, track.thick * (0.55 + grain() * 0.5), track.cold ? PALE : BONE);
  }
  on.globalAlpha = 1;
}

/** Tracks stay on their own canvas, where they fade slowly. */
function drawTrails(on: Screen, world: World, { width, height }: Size, seconds: number): void {
  if (world.missed) on.clearRect(0, 0, width, height);
  const cleared = world.bolt?.age ?? world.sweep;
  on.globalCompositeOperation = 'destination-out';
  on.fillStyle = '#000';
  on.globalAlpha = world.fading.now(seconds, cleared !== null && world.calm ? 3 : 0.2 + Math.min(0.5, world.tracks.length * 0.018));
  on.fillRect(0, 0, width, height);
  on.globalAlpha = 1;
  if (cleared !== null && !world.calm) on.fillRect(0, 0, width * Math.min(1, cleared / 0.55), height);
  on.globalCompositeOperation = 'source-over';
  for (const track of world.tracks) {
    if (world.calm) stamp(on, track, 0, 1, Math.min(1, seconds * 3));
    else stamp(on, track, drawn.get(track) ?? 0, track.done, 0.95);
    drawn.set(track, track.done);
  }
}

function drawBolt(on: Screen, world: World): void {
  const { bolt, calm } = world;
  if (!bolt) return;
  const reached = calm ? 1 : Math.min(1, bolt.age / 0.32);
  const fading = Math.max(0, 1 - Math.max(0, bolt.age - (calm ? 0.5 : 0.25)) / 0.9);
  on.lineJoin = 'round';
  for (const [width, colour, strength] of [[16, AMBER, 0.14], [6, AMBER, 0.4], [2, '#fff3dc', 1]] as const) {
    on.strokeStyle = colour;
    on.lineWidth = width;
    on.globalAlpha = strength * fading * (calm ? 0.5 * Math.min(1, bolt.age / 0.5) : 1);
    on.beginPath();
    line(on, bolt.path.slice(0, Math.ceil(reached * bolt.path.length)));
    for (const { from, path } of bolt.branches) if (from <= reached * (bolt.path.length - 1)) line(on, path);
    on.stroke();
  }
  on.globalAlpha = 1;
}

/** `seconds` since the last picture. `held`: Preons make as much as they can. */
export function draw(screen: Screen, trails: Screen, world: World, now: Reading, size: Size, seconds: number, held = false): void {
  const unit = scale(size);
  screen.globalAlpha = 1;
  screen.fillStyle = INK;
  screen.fillRect(0, 0, size.width, size.height);
  drawSpirals(screen, world, now.goals, size);
  drawCharge(screen, world, size);
  drawTrails(trails, world, size, seconds);
  screen.drawImage(trails.canvas, 0, 0, size.width, size.height);
  if (!world.calm) {
    for (const track of world.tracks) {
      const [x, y] = along(track, track.done);
      glow(screen, x, y, 11 * unit, track.cold ? PALE : '#ffffff', 0.75);
      dot(screen, x, y, 1.9, '#fff');
    }
  }
  for (const quark of world.quarks) {
    const opened = 14 * Math.min(1, quark.done * 3);
    const [x, y] = [quark.x + Math.cos(quark.angle) * opened, quark.y + Math.sin(quark.angle) * opened];
    // In true vacuum the counter is Mass, and only Preons make it.
    const [toX, toY] = now.under ? [x + Math.cos(quark.angle) * 70 * unit, y + Math.sin(quark.angle) * 70 * unit] : COUNTER;
    screen.globalAlpha = (1 - quark.done ** 3) * 0.9;
    dot(screen, x + (toX - x) * quark.done ** 2, y + (toY - y) * quark.done ** 2, 2 * unit + 0.4, QUARKS[quark.kind]!);
  }
  screen.globalAlpha = 1;
  if (!now.under && now.made[0] === 0 && now.have[0] === 0 && !world.bolt) drawStart(screen, world, size);
  if (world.gone) {
    const left = Math.max(0, 1 - world.gone.age / (SWEEP_LASTS * 0.8));
    if (world.gone.under) drawBeneath(screen, world, world.gone.under, held, size, left);
    drawBodies(screen, world, world.gone.made, size, left);
  } else if (now.under && !world.bolt) drawBeneath(screen, world, now.under, held, size, 1);
  if (!world.bolt) drawBodies(screen, world, now.made, size, 1);
  drawBolt(screen, world);
}
