// src/game/view/hud/uiTheme.ts
// HUD palette and font stack. Kept pure (no Pixi) so the theme can be imported
// by tests and by any view layer without pulling in the renderer.
export const COLORS: {
  readonly bg: number;
  readonly panel: number;
  readonly panelStroke: number;
  readonly text: number;
  readonly textDim: number;
  readonly gold: number;
  readonly teal: number;
  readonly danger: number;
  readonly success: number;
} = {
  bg: 0x06121f,
  panel: 0x0f2a3a,
  panelStroke: 0x3fd0c9,
  text: 0xffffff,
  textDim: 0x8fa8b8,
  gold: 0xffd76a,
  teal: 0x3fd0c9,
  danger: 0xff6b6b,
  success: 0x6fd08f,
};

export const FONTS: { readonly display: string; readonly ui: string } = {
  display: 'Georgia, serif',
  ui: 'Georgia, serif',
};
