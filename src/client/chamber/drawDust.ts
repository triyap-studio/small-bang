import { disc, type Body, type Dust, type DustReading, type Grain, place, RING_LASTS } from './dust.ts';
import { scale, type Size } from './world.ts';

type Screen = CanvasRenderingContext2D;
/** Lit, in between, and in the dark. */
type Colours = readonly [string, string, string];
const WARM: Colours = ['#dcb48a', '#9a6547', '#2a1a1c'];
const COOL: Colours = ['#b9cdd6', '#5f7f92', '#141f2c'];
const BONE = '#e9e4d4';
const AMBER = '#ffb347';
const COLD = '#9fe6f4';
const DUST = '#cdbb9c';
const PROTOSTAR = 6;
const PROTOGALAXY = 7;
const CIRCLE = Math.PI * 2;
/** From 0 to 1, always the same for the same number. */
const scattered = (i: number): number => { const all = Math.sin(i * 127.1) * 4375.5; return all - Math.floor(all); };

/** What never moves: the night. Drawn once for each size, on its own canvas. */
const drawn = new WeakMap<Screen, string>();
function drawSpace(on: Screen, { width, height }: Size): void {
  const night = on.createLinearGradient(0, 0, 0, height);
  night.addColorStop(0, '#060911');
  night.addColorStop(1, '#0c1420');
  on.globalAlpha = 1;
  on.fillStyle = night;
  on.fillRect(0, 0, width, height);
  on.fillStyle = BONE;
  for (let i = 0; i < 110; i++) {
    const size = 0.5 + scattered(i + 400) * 0.9;
    on.globalAlpha = 0.1 + scattered(i + 90) * 0.35;
    on.fillRect(scattered(i) * width, scattered(i + 200) * height, size, size);
  }
  on.globalAlpha = 1;
}

/** Light of the disc itself, flat as it is. */
function drawGlow(on: Screen, size: Size, strong: number): void {
  if (strong < 0.01) return;
  const { x, y, wide, high } = disc(size);
  on.save();
  on.translate(x, y);
  on.scale(wide * 1.12, high * 1.12);
  const light = on.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, '#a8744855');
  light.addColorStop(0.45, '#6d574538');
  light.addColorStop(0.85, '#3f465426');
  light.addColorStop(1, '#3f465400');
  on.globalAlpha = Math.min(1, strong);
  on.fillStyle = light;
  on.beginPath();
  on.arc(0, 0, 1, 0, CIRCLE);
  on.fill();
  on.restore();
}

function drawGrains(on: Screen, grains: Grain[], size: Size, near: boolean): void {
  const unit = scale(size);
  for (const { r, angle, high, size: wide, seen, hot } of grains) {
    const { at: [x, y], near: depth } = place(size, r, angle);
    if (depth >= 0 !== near) continue;
    const w = wide * 1.25 * (1 + depth * 0.25) * (1 + hot * 0.9) * Math.max(0.8, unit);
    on.globalAlpha = Math.min(1, seen * (0.68 + 0.3 * depth + 0.3 * hot));
    on.fillStyle = hot > 0.05 ? AMBER : high > 0.8 ? COLD : DUST;
    on.fillRect(x - w / 2, y + high * 7 * r * unit - w / 2, w, w);
  }
  on.globalAlpha = 1;
}

/** An uneven stone. `own` always gives the same one. */
function stone(on: Screen, r: number, own: number, corners: number, long: number, turn: number): void {
  on.beginPath();
  for (let i = 0; i < corners; i++) {
    const angle = i / corners * CIRCLE;
    const far = r * (0.8 + 0.28 * scattered(own * 13 + i));
    const [x, y] = [Math.cos(angle) * far * long, Math.sin(angle) * far];
    on.lineTo(x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn));
  }
  on.closePath();
}
/** Lit from the top left. */
function lit(on: Screen, r: number, ...[light, middle, dark]: Colours): CanvasGradient {
  const shade = on.createRadialGradient(-r * 0.45, -r * 0.5, r * 0.1, -r * 0.1, -r * 0.1, r * 1.35);
  shade.addColorStop(0, light);
  shade.addColorStop(0.45, middle);
  shade.addColorStop(1, dark);
  return shade;
}
/** Hollows that turn with the stone. */
function pits(on: Screen, r: number, own: number, many: number, turn: number, long: number): void {
  for (let i = 0; i < many; i++) {
    const angle = scattered(own + i * 3) * CIRCLE + turn;
    const far = (0.15 + scattered(own + i * 7) * 0.5) * r;
    const wide = r * (0.08 + scattered(own + i * 5) * 0.13);
    const [x, y] = [Math.cos(angle) * far * (long + 1) / 2, Math.sin(angle) * far];
    on.fillStyle = '#00000050';
    on.beginPath();
    on.ellipse(x, y, wide, wide * 0.8, turn, 0, CIRCLE);
    on.fill();
    on.fillStyle = '#ffffff1c';
    on.beginPath();
    on.ellipse(x + wide * 0.18, y + wide * 0.22, wide * 0.8, wide * 0.6, turn, 0, CIRCLE);
    on.fill();
  }
}

function glow(on: Screen, hot: number, r: number): void {
  if (hot <= 0) return;
  on.globalAlpha = hot * 0.9;
  on.strokeStyle = AMBER;
  on.lineWidth = 1.6;
  on.beginPath();
  on.arc(0, 0, r, 0, CIRCLE);
  on.stroke();
}

function drawBodies(on: Screen, dust: Dust, size: Size, near: boolean): void {
  const unit = Math.max(0.75, scale(size));
  const worlds = dust.bodies.filter(({ kind }) => kind === 2);
  const satellites = dust.bodies.filter(({ kind }) => kind === 3);
  // While the last ones fade away, what turns around them stays there.
  const moons = satellites.filter(({ leaves }) => !leaves).length || satellites.length;
  const draw = (body: Body, x: number, y: number, depth: number): void => {
    const { kind, index, seen, hot } = body;
    on.save();
    on.translate(x, y);
    on.globalAlpha = seen;
    const r = (kind === 1 ? 3.2 + scattered(index + 5) * 3.2 : kind === 2 ? 9 + scattered(index + 2) * 4 : kind === 3 ? 2.4 : 1.3) * unit * (1 + depth * 0.18);
    if (kind === 1) {
      const turn = dust.calm ? index : dust.time * (0.4 + scattered(index) * 0.6) + index;
      stone(on, r, index, 8, 1.2, turn);
      on.fillStyle = lit(on, r, '#cfc4b0', '#857b6e', '#2c2a2e');
      on.fill();
    } else {
      on.beginPath();
      on.arc(0, 0, r, 0, CIRCLE);
      on.fillStyle = kind === 4 ? COLD : kind === 3 ? '#dfe9f2' : lit(on, r, ...(index % 2 ? WARM : COOL));
      on.fill();
    }
    glow(on, hot, r + 4 + (dust.calm ? 0 : (1 - hot) * 7) * unit);
    on.restore();
    if (kind !== 3) return;
    // What turns around a moon, closer still.
    for (const small of dust.bodies) {
      if (small.kind !== 4 || small.index % moons !== index) continue;
      const far = (5.2 + Math.floor(small.index / moons) * 2) * unit;
      draw(small, x + Math.cos(small.angle) * far, y + Math.sin(small.angle) * far * 0.6, depth);
    }
  };
  for (const body of dust.bodies) {
    if (body.kind >= 3) continue;
    const { at: [x, y], near: depth } = place(size, body.r, body.angle);
    if (depth >= 0 === near) draw(body, x, y, depth);
    if (body.kind !== 2 || depth >= 0 !== near) continue;
    // Its moons, on their own small orbits.
    for (const moon of dust.bodies) {
      if (moon.kind !== 3 || worlds[moon.index % worlds.length] !== body) continue;
      const far = (19 + Math.floor(moon.index / worlds.length) * 6) * unit;
      draw(moon, x + Math.cos(moon.angle) * far, y + Math.sin(moon.angle) * far * 0.42, depth);
    }
  }
  // Nothing to turn around yet: they turn around the body in the middle.
  const { x, y } = disc(size);
  if (!moons) for (const small of dust.bodies) {
    const depth = Math.sin(small.angle);
    const far = dust.size * scale(size) + (8 + small.index * 3) * unit;
    if (small.kind === 4 && depth >= 0 === near) draw(small, x + Math.cos(small.angle) * far, y + depth * far * 0.35, depth);
  }
  if (worlds.length) return;
  for (const moon of dust.bodies) {
    const depth = Math.sin(moon.angle);
    const far = dust.size * scale(size) + (14 + moon.index * 6) * unit;
    if (moon.kind === 3 && depth >= 0 === near) draw(moon, x + Math.cos(moon.angle) * far, y + depth * far * 0.35, depth);
  }
}

/** Clips to a globe and shades its far side after `inside` has drawn what is on it. */
function globe(on: Screen, r: number, colours: Colours, inside: () => void): void {
  on.save();
  on.beginPath();
  on.arc(0, 0, r, 0, CIRCLE);
  on.fillStyle = lit(on, r, ...colours);
  on.fill();
  on.clip();
  inside();
  const shade = on.createRadialGradient(-r * 0.5, -r * 0.5, r * 0.5, -r * 0.3, -r * 0.3, r * 1.5);
  shade.addColorStop(0, '#04070c00');
  shade.addColorStop(1, '#04070ce0');
  on.fillStyle = shade;
  on.fillRect(-r, -r, r * 2, r * 2);
  on.restore();
}
/** Patches that go round a globe, seen from the side. */
function patches(on: Screen, r: number, own: number, many: number, turn: number, colour: string, flat: number): void {
  on.fillStyle = colour;
  for (let i = 0; i < many; i++) {
    const around = ((scattered(own + i) * CIRCLE + turn) % CIRCLE + CIRCLE) % CIRCLE;
    if (around > Math.PI) continue;
    const high = (scattered(own + i * 3) - 0.5) * 1.6;
    const across = Math.sqrt(Math.max(0, 1 - high * high));
    const wide = r * (0.16 + scattered(own + i * 5) * 0.24);
    on.beginPath();
    on.ellipse(-Math.cos(around) * across * r, high * r, Math.max(0.5, wide * Math.sin(around)), wide * flat, 0, 0, CIRCLE);
    on.fill();
  }
}
/** Air around a globe: soft, from its edge outwards. */
function halo(on: Screen, r: number, colour: string, far: number): void {
  const air = on.createRadialGradient(0, 0, r * 0.9, 0, 0, r * far);
  air.addColorStop(0, `${colour}00`);
  air.addColorStop(0.35, `${colour}70`);
  air.addColorStop(1, `${colour}00`);
  on.fillStyle = air;
  on.beginPath();
  on.arc(0, 0, r * far, 0, CIRCLE);
  on.fill();
}
/** One half of them: the far one is behind the body. */
function drawRings(on: Screen, r: number, near: boolean): void {
  on.save();
  on.rotate(-0.14);
  on.scale(1, 0.26);
  for (const [far, wide, colour, alpha] of [[1.5, 0.16, '#d9c19a', 0.75], [1.72, 0.1, '#a98d6c', 0.6], [1.9, 0.08, '#e9e4d4', 0.4]] as const) {
    on.strokeStyle = colour;
    on.globalAlpha = alpha;
    on.lineWidth = r * wide;
    on.beginPath();
    on.arc(0, 0, r * far, near ? 0 : Math.PI, near ? Math.PI : CIRCLE);
    on.stroke();
  }
  on.restore();
}

/** A star that is still falling together: bands of hot gas, and a jet from each pole. */
function drawProtostar(on: Screen, r: number, time: number): void {
  const strong = on.globalAlpha;
  for (const side of [-1, 1]) {
    const jet = on.createLinearGradient(0, side * r * 0.8, 0, side * r * 2.1);
    jet.addColorStop(0, '#9fe6f480');
    jet.addColorStop(1, '#9fe6f400');
    on.fillStyle = jet;
    on.beginPath();
    on.moveTo(-r * 0.1, side * r * 0.8);
    on.lineTo(-r * 0.24, side * r * 2.1);
    on.lineTo(r * 0.24, side * r * 2.1);
    on.lineTo(r * 0.1, side * r * 0.8);
    on.fill();
  }
  halo(on, r, '#ff9a4a', 1.5);
  const heat = on.createRadialGradient(0, 0, 0, 0, 0, r);
  heat.addColorStop(0, '#fff3d2');
  heat.addColorStop(0.45, '#ffc163');
  heat.addColorStop(0.85, '#e2703a');
  heat.addColorStop(1, '#9c3b26');
  on.save();
  on.beginPath();
  on.arc(0, 0, r, 0, CIRCLE);
  on.fillStyle = heat;
  on.fill();
  on.clip();
  patches(on, r, 31, 14, time * 0.18, '#8f3a2855', 0.22);
  patches(on, r, 77, 12, time * 0.26, '#fff0c855', 0.16);
  on.restore();
  on.globalAlpha = strong;
}
/** Two arms of young stars around a bright middle, seen from above its edge. */
function drawProtogalaxy(on: Screen, r: number, time: number): void {
  const strong = on.globalAlpha;
  on.save();
  on.rotate(-0.16);
  on.scale(1, 0.62);
  const light = on.createRadialGradient(0, 0, 0, 0, 0, r * 1.35);
  light.addColorStop(0, '#8fb4e866');
  light.addColorStop(0.6, '#6f8fd038');
  light.addColorStop(1, '#6f8fd000');
  on.fillStyle = light;
  on.beginPath();
  on.arc(0, 0, r * 1.35, 0, CIRCLE);
  on.fill();
  for (let i = 0; i < 240; i++) {
    const out = Math.sqrt(scattered(i + 500));
    const angle = (i % 2) * Math.PI + out * 4.2 + (scattered(i + 800) - 0.5) * 0.9 * (1.2 - out) + time * 0.1;
    const wide = (0.9 + scattered(i + 900) * 1.5) * r / 60;
    on.globalAlpha = strong * (1 - out * 0.55);
    on.fillStyle = i % 7 === 0 ? '#ff9fb0' : i % 3 ? '#cfe0ff' : BONE;
    on.fillRect(Math.cos(angle) * out * r * 1.15 - wide / 2, Math.sin(angle) * out * r * 1.15 - wide / 2, wide, wide * 1.4);
  }
  const middle = on.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
  middle.addColorStop(0, '#fff6df');
  middle.addColorStop(0.35, '#ffdba0c0');
  middle.addColorStop(1, '#ffb34700');
  on.globalAlpha = strong;
  on.fillStyle = middle;
  on.beginPath();
  on.arc(0, 0, r * 0.45, 0, CIRCLE);
  on.fill();
  on.restore();
}

/** What the body is at a Rank, in the middle of the picture. */
function drawLook(on: Screen, look: number, r: number, time: number, { magma, atmosphere }: DustReading): void {
  if (look === 0) {
    globe(on, r, ['#7fd6e8', '#2b76a8', '#0b2748'], () => {
      patches(on, r, 3, 5, time * 0.12, '#1b5c8a70', 0.6);
      patches(on, r, 40, 16, time * 0.16, '#eef6fa70', 0.28);
    });
    halo(on, r, '#9fe6f4', 1.2);
  } else if (look === 1) {
    for (let i = 0; i < 34; i++) {
      const far = Math.sqrt(scattered(i + 7)) * r * 1.15;
      const angle = scattered(i + 60) * CIRCLE + time * 0.5;
      const size = r * (0.16 + scattered(i + 30) * 0.16);
      on.fillStyle = i % 4 ? DUST : '#8a7a66';
      on.beginPath();
      on.arc(Math.cos(angle) * far, Math.sin(angle) * far * 0.8, size, 0, CIRCLE);
      on.fill();
    }
  } else if (look < 4) {
    const long = look === 3 ? 1.35 : 1.15;
    const turn = time * (look === 3 ? 0.14 : 0.3);
    stone(on, r, look * 11, look === 3 ? 17 : 11, long, turn);
    on.save();
    on.fillStyle = lit(on, r * 1.1, '#d8cbb4', '#8a7d6d', '#241f22');
    on.fill();
    on.clip();
    pits(on, r, look * 17, look === 3 ? 12 : 5, turn, long);
    on.restore();
  } else if (look === 4) {
    globe(on, r, magma ? ['#e0a070', '#8a4a34', '#2a1216'] : ['#d8c4a4', '#8d7357', '#2b2220'], () => {
      patches(on, r, 11, 12, time * 0.14, magma ? '#3d1c1a90' : '#5a463690', 0.7);
      if (magma) patches(on, r, 70, 16, time * 0.14, '#ffb347b0', 0.14);
      if (atmosphere) patches(on, r, 90, 12, time * 0.2, '#e8f4f870', 0.2);
    });
    if (atmosphere) halo(on, r, '#9fe6f4', 1.24);
  } else if (look === PROTOSTAR) drawProtostar(on, r, time);
  else if (look === PROTOGALAXY) drawProtogalaxy(on, r, time);
  else {
    globe(on, r, ['#f0d5a8', '#c08a5c', '#4a2a22'], () => {
      for (let i = 0; i < 9; i++) {
        on.fillStyle = i % 2 ? '#8a4f3855' : '#fbe8c444';
        const y = (i / 9 * 2 - 1) * r;
        on.fillRect(-r, y + Math.sin(time * 0.2 + i) * r * 0.01, r * 2, r * (0.1 + scattered(i + 3) * 0.1));
      }
      patches(on, r, 21, 9, time * 0.22, '#fbe8c440', 0.14);
      patches(on, r, 5, 1, time * 0.22, '#a8452fb0', 0.5);
    });
    if (atmosphere) halo(on, r, '#f3dcb4', 1.16);
  }
}

function drawMiddle(on: Screen, dust: Dust, now: DustReading, size: Size): void {
  const { x, y } = disc(size);
  const r = Math.max(1, dust.size * scale(size));
  const time = dust.calm ? 0 : dust.time;
  on.save();
  on.translate(x, y);
  const rings = now.rings && (dust.look === 5 || dust.look === PROTOSTAR);
  if (rings) drawRings(on, r, false);
  if (dust.changed < 1) { on.globalAlpha = 1 - dust.changed; drawLook(on, dust.was, r, time, now); }
  on.globalAlpha = dust.changed;
  drawLook(on, dust.look, r, time, now);
  if (rings) drawRings(on, r, true);
  on.fillStyle = BONE;
  for (const { angle, done } of dust.hits) {
    on.globalAlpha = (1 - done) * 0.8;
    on.beginPath();
    on.arc(Math.cos(angle) * r * 0.94, Math.sin(angle) * r * 0.5, (0.8 + done * 2.2) * scale(size), 0, CIRCLE);
    on.fill();
  }
  const age = (dust.time - dust.rang) / RING_LASTS;
  if (age < 1) {
    const far = dust.calm ? 1.25 : 1.1 + age * 1.8;
    on.strokeStyle = AMBER;
    on.globalAlpha = (1 - age) * 0.9;
    on.lineWidth = 2.5;
    on.beginPath();
    on.ellipse(0, 0, r * far + 8, (r * far + 8) * 0.62, 0, 0, CIRCLE);
    on.stroke();
  }
  on.restore();
}

export function drawDust(screen: Screen, space: Screen, dust: Dust, now: DustReading, size: Size): void {
  const key = `${size.width} ${size.height} ${space.canvas.width}`;
  if (drawn.get(space) !== key) {
    drawSpace(space, size);
    drawn.set(space, key);
  }
  screen.globalAlpha = 1;
  screen.drawImage(space.canvas, 0, 0, size.width, size.height);
  drawGlow(screen, size, Math.min(1, dust.grains.reduce((sum, { seen }) => sum + seen, 0) / 120));
  for (const near of [false, true]) {
    drawGrains(screen, dust.grains, size, near);
    drawBodies(screen, dust, size, near);
    if (!near) drawMiddle(screen, dust, now, size);
  }
  screen.globalAlpha = 1;
}
