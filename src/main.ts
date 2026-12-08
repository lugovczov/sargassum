import { Application, Container, Text } from 'pixi.js';
import { DESIGN, fitStage } from './app/layout';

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

const root = new Container();
app.stage.addChild(root);

const title = new Text({
  text: 'Sargassum Fortune',
  style: { fontFamily: 'Georgia, serif', fontSize: 36, fill: 0xffe9b0, fontWeight: '700' },
});
title.position.set(DESIGN.width / 2, 40);
title.anchor.set(0.5);
root.addChild(title);

const fps = new Text({ text: 'FPS: 0', style: { fontSize: 18, fill: 0xffffff } });
fps.position.set(20, 20);
root.addChild(fps);

const updateFit = () => {
  const fit = fitStage(app.screen.width, app.screen.height);
  root.scale.set(fit.scale);
  root.position.set(fit.offsetX, fit.offsetY);
};
window.addEventListener('resize', updateFit);
updateFit();

let frames = 0;
let acc = 0;
app.ticker.add((ticker) => {
  frames++;
  acc += ticker.deltaMS;
  if (acc >= 1000) {
    fps.text = `FPS: ${frames}`;
    frames = 0;
    acc = 0;
  }
});

if (import.meta.env.DEV) {
  (globalThis as { __PIXI_APP__?: Application }).__PIXI_APP__ = app;
}
