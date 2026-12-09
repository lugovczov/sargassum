/** Design-space canvas size in pixels: 1280x720. */
export const DESIGN = { width: 1280, height: 720 } as const;

export interface StageFit {
  /** Uniform scale applied to the design-space root. */
  scale: number;
  /** Letterbox offsets in view pixels. */
  offsetX: number;
  offsetY: number;
}

/**
 * Fit a 1280x720 design canvas into an arbitrary viewport (contain, centered).
 * Non-positive viewports fall back to identity so callers can always render.
 */
export function fitStage(viewWidth: number, viewHeight: number): StageFit {
  if (viewWidth <= 0 || viewHeight <= 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }
  const scale = Math.min(viewWidth / DESIGN.width, viewHeight / DESIGN.height);
  const offsetX = (viewWidth - DESIGN.width * scale) / 2;
  const offsetY = (viewHeight - DESIGN.height * scale) / 2;
  return { scale, offsetX, offsetY };
}
