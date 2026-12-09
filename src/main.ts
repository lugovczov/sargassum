// src/main.ts
// Final boot: Pixi application, composition root and the shared ticker.
// Kept dependency order: Application → textures → background → session → screen.
import { Application } from 'pixi.js';
import { fitStage } from './app/layout';
import { readUrlOptions } from './app/urlOptions';
import { SymbolTextures } from './game/view/SymbolTextures';
import { createBackground } from './game/view/Background';
import { GameMath } from './game/math/GameMath';
import { GameSession } from './game/session/GameSession';
import { TweenManager } from './core/tween';
import { GameScreen } from './game/GameScreen';
import { AudioManager } from './audio/AudioManager';

const app = new Application();
await app.init({
  background: '#06121f',
  resizeTo: window,
  antialias: true,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio, 2),
  preference: 'webgl',
});
document.getElementById('app')?.appendChild(app.canvas);

const tweens = new TweenManager();
const textures = SymbolTextures.build();
const background = await createBackground(app);
const options = readUrlOptions(window.location.search);
// Debug-only seed: any spin is replayable from (?seed=, spinIndex).
const seed = options.seed ?? `sf-${Date.now().toString(36)}-${Math.floor(performance.now())}`;
const session = new GameSession({ math: new GameMath(), seed });
if (options.betCoins !== null) {
  session.setBet(options.betCoins);
}
const audio = new AudioManager();
const screen = new GameScreen({ app, session, tweens, textures, background, options, audio });
await screen.init();
if (options.debug) { (globalThis as unknown as Record<string, unknown>).__screen = screen; }
app.stage.addChild(screen);

const updateFit = () => {
  const fit = fitStage(app.screen.width, app.screen.height);
  screen.scale.set(fit.scale);
  screen.position.set(fit.offsetX, fit.offsetY);
};
window.addEventListener('resize', updateFit);
updateFit();

app.ticker.add((ticker) => {
  tweens.update(ticker.deltaMS);
  screen.update(ticker.deltaMS);
});

window.addEventListener('beforeunload', () => {
  screen.destroy();
  audio.destroy();
  tweens.clear();
  textures.destroy();
  background.destroy();
  app.destroy(true);
});
