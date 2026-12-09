import { Texture } from 'pixi.js';
import type { SymbolId } from '../math/types';
import { renderSymbolCanvas, SYMBOL_ART } from './art/symbolArt';

export const SYMBOL_LOGICAL_SIZE = 132;

const GLOW_SIZE = 256;

function buildGlowCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = GLOW_SIZE;
  canvas.height = GLOW_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('SymbolTextures: could not obtain 2d context');
  }
  const cx = GLOW_SIZE / 2;
  const cy = GLOW_SIZE / 2;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, GLOW_SIZE / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
  return canvas;
}

function textureFromCanvas(canvas: HTMLCanvasElement, resolution: number): Texture {
  // Texture.from uploads canvas resources reliably; manual TextureSource
  // instances stayed blank on GPU in Pixi 8.23 (verified via Playwright).
  // Canvas is painted at logical size, so resolution is 1 here.
  void resolution;
  return Texture.from(canvas);
}

export class SymbolTextures {
  private readonly textures: Map<SymbolId, Texture>;
  private readonly glowTexture: Texture;

  private constructor(textures: Map<SymbolId, Texture>, glowTexture: Texture) {
    this.textures = textures;
    this.glowTexture = glowTexture;
  }

  /** Generates all textures once (10 symbols + glow). Call after the renderer exists. */
  static build(): SymbolTextures {
    const pixelRatio = 1; // logical-size canvases: Texture.from uses pixel size as logical size
    const textures = new Map<SymbolId, Texture>();

    for (const [id, spec] of Object.entries(SYMBOL_ART)) {
      const canvas = renderSymbolCanvas(spec, SYMBOL_LOGICAL_SIZE, pixelRatio);
      textures.set(id as SymbolId, textureFromCanvas(canvas, pixelRatio));
    }

    const glowCanvas = buildGlowCanvas();
    const glow = textureFromCanvas(glowCanvas, pixelRatio);

    return new SymbolTextures(textures, glow);
  }

  get(id: SymbolId): Texture {
    const texture = this.textures.get(id);
    if (!texture) {
      throw new Error(`SymbolTextures: missing texture for ${id}`);
    }
    return texture;
  }

  /** All symbol textures, for views that take a ReadonlyMap. */
  get symbols(): ReadonlyMap<SymbolId, Texture> {
    return this.textures;
  }

  /** Soft radial white glow, 256x256, used with blendMode 'add'. */
  get glow(): Texture {
    return this.glowTexture;
  }

  destroy(): void {
    for (const texture of this.textures.values()) {
      texture.destroy(true);
    }
    this.textures.clear();
    this.glowTexture.destroy(true);
  }
}
