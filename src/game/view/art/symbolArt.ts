import type { SymbolId } from '../../math/types';

export type SymbolIcon =
  | 'coin'
  | 'chest'
  | 'pearl'
  | 'starfish'
  | 'shell'
  | 'coral'
  | 'rank';

export interface SymbolArtSpec {
  readonly id: SymbolId;
  readonly base: string;
  readonly deep: string;
  readonly accent: string;
  readonly glow: string;
  readonly icon: SymbolIcon;
  readonly glyph?: string;
}

const COLOR = /^#[0-9a-f]{6}$/i;

function assertHex(value: unknown, name: string): string {
  if (typeof value !== 'string' || !COLOR.test(value)) {
    throw new Error(`symbolArt: ${name} must be a hex color, got ${String(value)}`);
  }
  return value;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) {
    throw new Error(`symbolArt: invalid hex ${hex}`);
  }
  return {
    r: parseInt(m[1] ?? '00', 16),
    g: parseInt(m[2] ?? '00', 16),
    b: parseInt(m[3] ?? '00', 16),
  };
}

function alpha(hex: string, a: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rotation: number,
): void {
  const spikes = 5;
  const step = Math.PI / spikes;
  let rot = rotation - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
  for (let i = 0; i < spikes; i++) {
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
  }
  ctx.closePath();
}

const SYMBOL_ART: Readonly<Record<SymbolId, SymbolArtSpec>> = {
  WILD: {
    id: 'WILD',
    base: '#1b3b2f',
    deep: '#0a1a16',
    accent: '#ffd76a',
    glow: '#ffe9a8',
    icon: 'coin',
  },
  SCATTER: {
    id: 'SCATTER',
    base: '#3a1e2c',
    deep: '#160a12',
    accent: '#ff9a5c',
    glow: '#ffd0a8',
    icon: 'chest',
  },
  PEARL: {
    id: 'PEARL',
    base: '#152b45',
    deep: '#08111f',
    accent: '#dff3ff',
    glow: '#9fdcff',
    icon: 'pearl',
  },
  STARFISH: {
    id: 'STARFISH',
    base: '#3b2417',
    deep: '#170d08',
    accent: '#ff9a4d',
    glow: '#ffc99b',
    icon: 'starfish',
  },
  SHELL: {
    id: 'SHELL',
    base: '#2a1f3f',
    deep: '#100b1a',
    accent: '#e3b8ff',
    glow: '#cfa8ff',
    icon: 'shell',
  },
  CORAL: {
    id: 'CORAL',
    base: '#3a1620',
    deep: '#16080d',
    accent: '#ff6f8a',
    glow: '#ffb3c2',
    icon: 'coral',
  },
  A: {
    id: 'A',
    base: '#132f38',
    deep: '#071418',
    accent: '#7ef0e2',
    glow: '#b8fff6',
    icon: 'rank',
    glyph: 'A',
  },
  K: {
    id: 'K',
    base: '#132f38',
    deep: '#071418',
    accent: '#8fd0ff',
    glow: '#c4e8ff',
    icon: 'rank',
    glyph: 'K',
  },
  Q: {
    id: 'Q',
    base: '#132f38',
    deep: '#071418',
    accent: '#ffd76a',
    glow: '#ffe9a8',
    icon: 'rank',
    glyph: 'Q',
  },
  J: {
    id: 'J',
    base: '#132f38',
    deep: '#071418',
    accent: '#c9d6df',
    glow: '#eef6ff',
    icon: 'rank',
    glyph: 'J',
  },
} as const;

function paintTile(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;
  const pad = 0.03 * s;
  const w = 0.94 * s;
  const r = 0.18 * s;

  // 1. Tile: vertical gradient base -> deep, rounded rect.
  const tileGrad = ctx.createLinearGradient(pad, pad, pad, pad + w);
  tileGrad.addColorStop(0, spec.base);
  tileGrad.addColorStop(1, spec.deep);
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, w, r);
  ctx.fillStyle = tileGrad;
  ctx.fill();

  // 2. Rim: same rounded rect, stroke glow at 0.35 alpha.
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, w, r);
  ctx.strokeStyle = alpha(spec.glow, 0.35);
  ctx.lineWidth = 0.012 * s;
  ctx.stroke();

  // 3. Top gloss: inset rounded rect, white gradient fading out.
  const inset = 0.08 * s;
  const glossW = 0.94 * s - 2 * inset;
  const glossH = 0.28 * s;
  const glossR = 0.14 * s;
  const glossGrad = ctx.createLinearGradient(
    pad + inset,
    pad + inset,
    pad + inset,
    pad + inset + glossH,
  );
  glossGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
  glossGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.roundRect(pad + inset, pad + inset, glossW, glossH, glossR);
  ctx.fillStyle = glossGrad;
  ctx.fill();
}

function paintCoin(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;
  const cx = 0.5 * s;
  const cy = 0.5 * s;

  // outer circle accent
  ctx.beginPath();
  ctx.arc(cx, cy, 0.26 * s, 0, 2 * Math.PI);
  ctx.fillStyle = spec.accent;
  ctx.fill();

  // inner circle gradient glow -> accent
  const innerGrad = ctx.createRadialGradient(
    cx - 0.035 * s,
    cy - 0.035 * s,
    0.02 * s,
    cx,
    cy,
    0.20 * s,
  );
  innerGrad.addColorStop(0, spec.glow);
  innerGrad.addColorStop(1, spec.accent);
  ctx.beginPath();
  ctx.arc(cx, cy, 0.20 * s, 0, 2 * Math.PI);
  ctx.fillStyle = innerGrad;
  ctx.fill();

  // ring stroke deep at r 0.145
  ctx.beginPath();
  ctx.arc(cx, cy, 0.145 * s, 0, 2 * Math.PI);
  ctx.strokeStyle = spec.deep;
  ctx.lineWidth = 0.02 * s;
  ctx.stroke();

  // five-point star deep rotated -90
  ctx.fillStyle = spec.deep;
  starPath(ctx, cx, cy, 0.10 * s, 0.045 * s, -Math.PI / 2);
  ctx.fill();

  // two rivets
  for (const dx of [-0.19, 0.19]) {
    ctx.beginPath();
    ctx.arc(cx + dx * s, cy, 0.018 * s, 0, 2 * Math.PI);
    ctx.fillStyle = spec.deep;
    ctx.fill();
  }
}

function paintChest(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;

  // body roundRect
  ctx.beginPath();
  ctx.roundRect(0.30 * s, 0.46 * s, 0.40 * s, 0.24 * s, 0.04 * s);
  ctx.fillStyle = spec.accent;
  ctx.fill();

  // lid ellipse glow
  ctx.beginPath();
  ctx.ellipse(0.50 * s, 0.46 * s, 0.20 * s, 0.10 * s, 0, 0, 2 * Math.PI);
  ctx.fillStyle = spec.glow;
  ctx.fill();

  // band rects x 0.38 / 0.58 width 0.04
  ctx.fillStyle = spec.deep;
  ctx.fillRect(0.38 * s, 0.46 * s, 0.04 * s, 0.24 * s);
  ctx.fillRect(0.58 * s, 0.46 * s, 0.04 * s, 0.24 * s);

  // lock roundRect deep
  ctx.beginPath();
  ctx.roundRect(0.46 * s, 0.52 * s, 0.08 * s, 0.09 * s, 0.02 * s);
  ctx.fillStyle = spec.deep;
  ctx.fill();

  // keyhole circle glow
  ctx.beginPath();
  ctx.arc(0.50 * s, 0.565 * s, 0.014 * s, 0, 2 * Math.PI);
  ctx.fillStyle = spec.glow;
  ctx.fill();
}

function paintPearl(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;
  const cx = 0.5 * s;
  const cy = 0.5 * s;

  // shadow ellipse deep alpha 0.6
  ctx.beginPath();
  ctx.ellipse(cx, 0.71 * s, 0.20 * s, 0.05 * s, 0, 0, 2 * Math.PI);
  ctx.fillStyle = alpha(spec.deep, 0.6);
  ctx.fill();

  // sphere circle radial gradient #ffffff -> accent -> deep
  const sphereGrad = ctx.createRadialGradient(
    cx - 0.07 * s,
    cy - 0.105 * s,
    0.02 * s,
    cx,
    cy,
    0.21 * s,
  );
  sphereGrad.addColorStop(0, '#ffffff');
  sphereGrad.addColorStop(0.55, spec.accent);
  sphereGrad.addColorStop(1, spec.deep);
  ctx.beginPath();
  ctx.arc(cx, cy, 0.21 * s, 0, 2 * Math.PI);
  ctx.fillStyle = sphereGrad;
  ctx.fill();

  // highlight circle white alpha 0.8 at (0.42, 0.40)
  ctx.beginPath();
  ctx.arc(0.42 * s, 0.40 * s, 0.05 * s, 0, 2 * Math.PI);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fill();
}

function paintStarfish(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;
  const cx = 0.5 * s;
  const cy = 0.5 * s;

  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.03 * s;

  // fill accent
  ctx.fillStyle = spec.accent;
  starPath(ctx, cx, cy, 0.26 * s, 0.11 * s, -Math.PI / 2);
  ctx.fill();

  // stroke glow alpha 0.6
  ctx.strokeStyle = alpha(spec.glow, 0.6);
  starPath(ctx, cx, cy, 0.26 * s, 0.11 * s, -Math.PI / 2);
  ctx.stroke();

  // five dots r 0.022 at 0.13 radius, 72 deg apart, offset -90
  ctx.fillStyle = spec.glow;
  for (let i = 0; i < 5; i++) {
    const angle = (-Math.PI / 2) + (i * (2 * Math.PI) / 5);
    const dx = cx + Math.cos(angle) * (0.13 * s);
    const dy = cy + Math.sin(angle) * (0.13 * s);
    ctx.beginPath();
    ctx.arc(dx, dy, 0.022 * s, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function paintShell(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;
  const pivotX = 0.5 * s;
  const pivotY = 0.74 * s;
  const r = 0.30 * s;
  const wedgeArc = (18 * Math.PI) / 180;
  const gap = (4 * Math.PI) / 180;
  let angle = Math.PI * 1.1;

  // fan of 7 wedges, alternating accent / glow at 0.85
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.arc(pivotX, pivotY, r, angle, angle + wedgeArc);
    ctx.lineTo(pivotX, pivotY);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? alpha(spec.accent, 0.85) : alpha(spec.glow, 0.85);
    ctx.fill();
    angle += wedgeArc + gap;
  }

  // baseline arc stroke deep
  ctx.beginPath();
  ctx.arc(
    pivotX,
    pivotY,
    r,
    Math.PI * 1.1,
    Math.PI * 1.1 + 7 * wedgeArc + 6 * gap,
  );
  ctx.strokeStyle = spec.deep;
  ctx.lineWidth = 0.02 * s;
  ctx.stroke();

  // centre rib line to (0.5, 0.40)
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(pivotX, 0.40 * s);
  ctx.strokeStyle = spec.deep;
  ctx.lineWidth = 0.02 * s;
  ctx.stroke();
}

function paintCoral(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;
  const baseX = 0.5 * s;
  const baseY = 0.72 * s;

  const branches: [number, number][] = [
    [0.34 * s, 0.40 * s],
    [0.5 * s, 0.32 * s],
    [0.66 * s, 0.42 * s],
  ];

  ctx.lineCap = 'round';
  ctx.lineWidth = 0.055 * s;
  ctx.strokeStyle = spec.accent;

  for (const [tipX, tipY] of branches) {
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(baseX - 0.16 * s, 0.56 * s, tipX, tipY);
    ctx.stroke();
  }

  // tip circles glow
  ctx.fillStyle = spec.glow;
  for (const [tipX, tipY] of branches) {
    ctx.beginPath();
    ctx.arc(tipX, tipY, 0.035 * s, 0, 2 * Math.PI);
    ctx.fill();
  }

  // base ellipse deep
  ctx.beginPath();
  ctx.ellipse(0.5 * s, 0.74 * s, 0.12 * s, 0.04 * s, 0, 0, 2 * Math.PI);
  ctx.fillStyle = spec.deep;
  ctx.fill();
}

function paintRank(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  const s = size;
  const cx = 0.5 * s;
  const cy = 0.5 * s;
  const glyph = spec.glyph ?? '';

  // vertical gradient #fff6d8 -> accent
  const grad = ctx.createLinearGradient(cx, cy - 0.26 * s, cx, cy + 0.26 * s);
  grad.addColorStop(0, '#fff6d8');
  grad.addColorStop(1, spec.accent);

  ctx.font = `bold ${0.46 * s}px "Georgia, serif"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // dark stroke
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 0.02 * s;
  ctx.strokeText(glyph, cx, cy);

  // gradient fill
  ctx.fillStyle = grad;
  ctx.fillText(glyph, cx, cy);

  // small star under the glyph (5 points, radius 0.05)
  ctx.fillStyle = spec.glow;
  starPath(ctx, cx, cy + 0.20 * s, 0.05 * s, 0.022 * s, -Math.PI / 2);
  ctx.fill();
}

export function paintSymbol(
  ctx: CanvasRenderingContext2D,
  spec: SymbolArtSpec,
  size: number,
): void {
  assertHex(spec.base, 'base');
  assertHex(spec.deep, 'deep');
  assertHex(spec.accent, 'accent');
  assertHex(spec.glow, 'glow');

  paintTile(ctx, spec, size);

  // save icon shadow state
  const prevShadowColor = ctx.shadowColor;
  const prevShadowBlur = ctx.shadowBlur;
  const prevShadowOffsetY = ctx.shadowOffsetY;

  ctx.shadowColor = spec.glow;
  ctx.shadowBlur = 0.10 * size;
  ctx.shadowOffsetY = 0.02 * size;

  const iconBox = 0.58 * size;
  const iconX = (size - iconBox) / 2;
  const iconY = (size - iconBox) / 2;

  ctx.save();
  ctx.translate(iconX, iconY);
  ctx.scale(iconBox / size, iconBox / size);

  switch (spec.icon) {
    case 'coin':
      paintCoin(ctx, spec, size);
      break;
    case 'chest':
      paintChest(ctx, spec, size);
      break;
    case 'pearl':
      paintPearl(ctx, spec, size);
      break;
    case 'starfish':
      paintStarfish(ctx, spec, size);
      break;
    case 'shell':
      paintShell(ctx, spec, size);
      break;
    case 'coral':
      paintCoral(ctx, spec, size);
      break;
    case 'rank':
      paintRank(ctx, spec, size);
      break;
    default:
      throw new Error(`symbolArt: unknown icon ${spec.icon}`);
  }

  ctx.restore();

  // 6. Reset shadow state so it does not leak between symbols.
  ctx.shadowColor = prevShadowColor;
  ctx.shadowBlur = prevShadowBlur;
  ctx.shadowOffsetY = prevShadowOffsetY;
}

export function renderSymbolCanvas(
  spec: SymbolArtSpec,
  logicalSize: number,
  pixelRatio: number,
): HTMLCanvasElement {
  const dpr = Math.max(1, Math.min(pixelRatio, 2));
  const canvas = document.createElement('canvas');
  canvas.width = logicalSize * dpr;
  canvas.height = logicalSize * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('symbolArt: could not obtain 2d context');
  }

  ctx.scale(dpr, dpr);
  paintSymbol(ctx, spec, logicalSize);
  return canvas;
}

export { SYMBOL_ART };
