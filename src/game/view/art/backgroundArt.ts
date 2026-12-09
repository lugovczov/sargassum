import { Rng } from '../../../core/rng';

const CAUSTIC_COUNT = 40;
const KELP_COUNT = 3;
const LIGHT_SHAFT_COUNT = 5;

function alpha(hex: string, a: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) {
    return `rgba(0,0,0,${a})`;
  }
  return `rgba(${parseInt(m[1] ?? '00', 16)},${parseInt(m[2] ?? '00', 16)},${parseInt(m[3] ?? '00', 16)},${a})`;
}

export function paintBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0) {
    return;
  }

  const rng = new Rng('bg-caustics');

  // 1. Vertical gradient #04101a -> #07293a -> #041018.
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#04101a');
  grad.addColorStop(0.5, '#07293a');
  grad.addColorStop(1, '#041018');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Light shafts: translucent white polygons from the top, rotated.
  for (let i = 0; i < LIGHT_SHAFT_COUNT; i++) {
    const x = rng.nextFloat() * width;
    const topW = 40 + rng.nextFloat() * 120;
    const bottomW = topW * (0.15 + rng.nextFloat() * 0.35);
    const rot = (rng.nextFloat() - 0.5) * 0.6;
    const a = 0.03 + rng.nextFloat() * 0.03;

    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-topW / 2, 0);
    ctx.lineTo(topW / 2, 0);
    ctx.lineTo(bottomW / 2, height);
    ctx.lineTo(-bottomW / 2, height);
    ctx.closePath();
    ctx.fillStyle = alpha('#ffffff', a);
    ctx.fill();
    ctx.restore();
  }

  // 3. Kelp silhouettes: wavy quadratic stems + leaf ellipses.
  for (let i = 0; i < KELP_COUNT; i++) {
    const cx = rng.nextFloat() * width;
    const baseY = height;
    const topY = baseY - (0.45 + rng.nextFloat() * 0.35) * height;
    const wave = 0.12 + rng.nextFloat() * 0.12;

    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx - wave * width, baseY * 0.7, cx, topY);
    ctx.quadraticCurveTo(cx + wave * width, baseY * 0.4, cx, baseY * 0.15);
    ctx.closePath();
    ctx.fillStyle = alpha('#04202a', 0.5);
    ctx.fill();

    // leaf ellipses along the stem
    for (let j = 0; j < 3; j++) {
      const ly = topY + (baseY - topY) * (0.25 + j * 0.35);
      const lx = cx + (j % 2 === 0 ? -1 : 1) * (0.06 + rng.nextFloat() * 0.06) * width;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 0.04 * width, 0.09 * height, 0, 0, 2 * Math.PI);
      ctx.fillStyle = alpha('#04202a', 0.5);
      ctx.fill();
    }
  }

  // 4. Caustic circles: deterministic positions from Rng, alpha 0.02-0.05.
  for (let i = 0; i < CAUSTIC_COUNT; i++) {
    const cx = rng.nextFloat() * width;
    const cy = rng.nextFloat() * height;
    const rad = (1 + rng.nextFloat() * 3) * 2;
    const a = 0.02 + rng.nextFloat() * 0.03;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, 2 * Math.PI);
    ctx.fillStyle = alpha('#ffffff', a);
    ctx.fill();
  }

  // 5. Vignette: radial gradient dark at edges.
  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    0,
    width / 2,
    height / 2,
    Math.max(width, height) / 1.5,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.55, 'rgba(0,0,0,0.15)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}
