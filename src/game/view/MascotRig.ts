// src/game/view/MascotRig.ts
// Spine-like skeletal rig for the mascot: nested `Container` bones (one bone
// = one transform; its graphics are children so rotation propagates like Spine),
// driven by keyframed timelines (core/timeline.ts). A jellyfish with an idle
// loop plus anticipate and celebrate one-shots that return to idle.
// Pure decoration: it never touches game state and never blocks pointer input.

import { Container, FillGradient, Graphics } from 'pixi.js';
import { TweenManager } from '../../core/tween';
import {
  TimelinePlayer,
  type BoneProperty,
  type Keyframe,
  type TimelineDef,
  type Track,
} from '../../core/timeline';

const DEG = Math.PI / 180;

const TENTACLE_COUNT = 5;
const TENTACLE_SEGMENT = 26; // px per bone segment
const BODY_Y = 60; // body bone (bell centre) sits at root y = 60
const TENTACLE_ORIGIN_Y = 38; // tentacles attach just inside the bell rim

const k = (timeMs: number, value: number): Keyframe => ({ timeMs, value });

function bone(name: string): Container {
  const b = new Container({ label: name });
  b.eventMode = 'none';
  return b;
}

function tentacleBaseRotation(i: number): number {
  return i % 2 === 0 ? 12 : -12;
}

function tentacleSide(i: number): number {
  return i % 2 === 0 ? 1 : -1;
}

// Quadratic ribbon from (0, 0) to (0, TENTACLE_SEGMENT), width 5 px.
function tentacleRibbon(g: Graphics): void {
  const half = 2.5;
  const mid = TENTACLE_SEGMENT / 2;
  g.moveTo(-half, 0)
    .quadraticCurveTo(6, mid, -half, TENTACLE_SEGMENT)
    .lineTo(half, TENTACLE_SEGMENT)
    .quadraticCurveTo(-6, mid, half, 0)
    .closePath()
    .fill({ color: 0x8fe6ff, alpha: 0.75 });
}

// Stagger each tentacle's start by 120 ms via its initial key time.
function tentacleTracks(durationMs: number, amplitude: number, flareTime: number): Track[] {
  const tracks: Track[] = [];
  for (let i = 0; i < TENTACLE_COUNT; i++) {
    const base = tentacleBaseRotation(i);
    const dir = tentacleSide(i);
    const start = i * 120;
    tracks.push({
      bone: `t${i}_a`,
      property: 'rotation',
      keys: [
        k(start, base),
        k(start + flareTime, base + dir * amplitude),
        k(Math.min(start + 2 * flareTime, durationMs), base),
      ],
    });
  }
  return tracks;
}

const IDLE: TimelineDef = {
  name: 'idle',
  durationMs: 3000,
  loop: true,
  tracks: [
    { bone: 'body', property: 'y', keys: [k(0, 0), k(1500, -6), k(3000, 0)] },
    { bone: 'body', property: 'scaleX', keys: [k(0, 1), k(1500, 1.02), k(3000, 1)] },
    { bone: 'body', property: 'scaleY', keys: [k(0, 1), k(1500, 0.98), k(3000, 1)] },
    ...tentacleTracks(3000, 10, 750),
  ],
};

const CELEBRATE: TimelineDef = {
  name: 'celebrate',
  durationMs: 1100,
  loop: false,
  tracks: [
    { bone: 'body', property: 'scaleX', keys: [k(0, 1), k(350, 1.18), k(700, 0.96), k(1100, 1)] },
    { bone: 'body', property: 'scaleY', keys: [k(0, 1), k(350, 0.86), k(700, 1.04), k(1100, 1)] },
    { bone: 'body', property: 'y', keys: [k(0, 0), k(550, -18), k(1100, 0)] },
    ...tentacleTracks(1100, 26, 400),
  ],
};

const ANTICIPATE: TimelineDef = {
  name: 'anticipate',
  durationMs: 550,
  loop: false,
  tracks: [
    { bone: 'body', property: 'rotation', keys: [k(0, 0), k(275, -6), k(550, 0)] },
    { bone: 'body', property: 'scaleX', keys: [k(0, 1), k(275, 0.94), k(550, 1)] },
  ],
};

/**
 * Jellyfish mascot rig: nested bone Containers driven by keyframed timelines.
 * Idle loops; anticipate and celebrate play once, then the rig returns to idle.
 */
export class MascotRig extends Container {
  /** Bones of the rig, keyed by name: `body`, `t{i}_a`, `t{i}_b`. */
  private readonly bones = new Map<string, Container>();
  private readonly tweens: TweenManager;
  private player: TimelinePlayer | null = null;
  /** One-shot mood to return to `idle` once its timeline finishes. */
  private pendingReturn: MascotMood | null = null;
  private reducedMotion = false;
  /** Set once the first idle sample has been applied under reduced motion. */
  private idlePrimed = false;
  private bellGradient: FillGradient | null = null;

  /**
   * Builds the rig geometry and starts idling. `tweens` is kept so any tweens
   * bound to the rig are killed on teardown.
   */
  constructor(tweens: TweenManager) {
    super({ label: 'mascot-rig' });
    this.eventMode = 'none';
    this.tweens = tweens;
    this.buildRig();
    this.player = new TimelinePlayer(IDLE);
    this.player.play();
  }

  /** Instantly switches mood; 'idle' loops, one-shots return to idle when finished. */
  setMood(mood: MascotMood): void {
    this.pendingReturn = mood === 'idle' ? null : mood;
    this.player = new TimelinePlayer(mood === 'celebrate' ? CELEBRATE : mood === 'anticipate' ? ANTICIPATE : IDLE);
    this.player.play();
    this.idlePrimed = false;
  }

  /** Advances the timeline and writes sampled values onto bone transforms. */
  update(deltaMs: number): void {
    if (this.reducedMotion) {
      // Prefers-reduced-motion: show a static idle pose. Apply the first
      // idle sample once, then never advance the playhead.
      if (!this.idlePrimed) {
        const player = new TimelinePlayer(IDLE);
        player.play();
        this.player = player;
        player.update(0, this.applySample);
        this.idlePrimed = true;
      }
      return;
    }
    const player = this.player;
    if (player === null) {
      return;
    }
    const finished = player.update(deltaMs, this.applySample);
    if (finished && this.pendingReturn !== null) {
      this.pendingReturn = null;
      this.setMood('idle');
    }
  }

  /** When true the mascot shows a static idle pose and never animates. */
  setReducedMotion(flag: boolean): void {
    this.reducedMotion = flag;
    this.idlePrimed = false;
  }

  /** Writes one sampled track value onto the matching bone transform. */
  private readonly applySample = (bone: string, property: BoneProperty, value: number): void => {
    const node = this.bones.get(bone);
    if (node === undefined) {
      return;
    }
    switch (property) {
      case 'rotation':
        node.rotation = value * DEG;
        break;
      case 'x':
        node.position.x = value;
        break;
      case 'y':
        node.position.y = value;
        break;
      case 'scaleX':
        node.scale.x = value;
        break;
      case 'scaleY':
        node.scale.y = value;
        break;
    }
  };

  /** Drops the timeline and destroys all rig graphics. */
  override destroy(): void {
    this.tweens.killAll(this);
    this.bellGradient?.destroy();
    this.bellGradient = null;
    this.bones.clear();
    this.player = null;
    super.destroy({ children: true, texture: false, textureSource: false });
  }

  private buildRig(): void {
    const body = bone('body');
    body.position.set(0, BODY_Y);
    this.addChild(body);
    this.bones.set('body', body);

    const bell = new Graphics().ellipse(0, 0, 66, 48);
    this.bellGradient = new FillGradient({
      type: 'linear',
      start: { x: 0, y: 0 },
      end: { x: 0, y: 1 },
      colorStops: [
        { offset: 0, color: '#7fd7ff' },
        { offset: 1, color: '#2a7fa8' },
      ],
    });
    bell.fill(this.bellGradient);
    bell.stroke({ width: 2, color: 0xc9f2ff, alpha: 0.35 });
    body.addChild(bell);

    for (const sx of [-20, 20]) {
      const eye = new Graphics().circle(sx, 4, 5).fill({ color: 0xffffff });
      const highlight = new Graphics().circle(sx - 1.5, 1, 1.5).fill({ color: 0xffffff });
      body.addChild(eye, highlight);
    }

    for (let i = 0; i < TENTACLE_COUNT; i++) {
      const base = tentacleBaseRotation(i);
      const x = -44 + i * 22;
      const upper = bone(`t${i}_a`);
      upper.position.set(x, TENTACLE_ORIGIN_Y);
      upper.rotation = base * DEG;
      this.bones.set(`t${i}_a`, upper);

      const lower = bone(`t${i}_b`);
      lower.position.set(0, TENTACLE_SEGMENT);
      lower.rotation = (base > 0 ? -10 : 10) * DEG;
      this.bones.set(`t${i}_b`, lower);

      const segA = new Graphics();
      tentacleRibbon(segA);
      upper.addChild(segA);

      const segB = new Graphics();
      tentacleRibbon(segB);
      lower.addChild(segB);

      upper.addChild(lower);
      body.addChild(upper);
    }
  }
}

export type MascotMood = 'idle' | 'anticipate' | 'celebrate';
