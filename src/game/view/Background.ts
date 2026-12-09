import type { Application } from 'pixi.js';
import { Assets, Container, Sprite, Texture, TextureSource } from 'pixi.js';
import { paintBackground } from './art/backgroundArt';

export const BACKGROUND_URL = 'assets/bg.svg';

export interface BackgroundView {
  readonly container: Container;
  destroy(): void;
}

/** Tries the SVG asset, falls back to procedural art. Never rejects. */
export async function createBackground(app: Application): Promise<BackgroundView> {
  void app;
  const container = new Container();
  let ownedTexture: Texture | null = null;

  const addSprite = (texture: Texture): void => {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.position.set(640, 360);
    const texW = texture.width;
    const texH = texture.height;
    const scale = Math.max(1280 / texW, 720 / texH);
    sprite.scale.set(scale, scale);
    container.addChild(sprite);
  };

  try {
    const texture = await Assets.load<Texture>(BACKGROUND_URL);
    addSprite(texture);
  } catch (err) {
    console.warn('bg asset failed, procedural fallback', err);

    const canvas = document.createElement('canvas');
    canvas.width = 2560;
    canvas.height = 1440;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      paintBackground(ctx, 2560, 1440);
    }

    const source = new TextureSource({ resource: canvas, resolution: 2 });
    const texture = new Texture({ source });
    ownedTexture = texture;
    addSprite(texture);
  }

  return {
    container,
    destroy(): void {
      // Destroy child display objects without touching shared (asset-cache) textures.
      container.destroy({ children: true, texture: false, textureSource: false });
      if (ownedTexture) {
        ownedTexture.destroy(true);
        ownedTexture = null;
      }
    },
  };
}
