# Architecture decision records

## ADR-3 — Spine-like skeletal rig via a mini timeline player (T11)

### Decision

Implement the Spine animation model (bone hierarchy, slots/tracks, keyframed
timelines, easing, looping, state-driven animation) with our own ~250-line
runtime instead of licensing the Spine runtime.

### Why

The Spine runtime is licensed and no `.skel` assets exist for this demo. A
bone/timeline rig demonstrates the same concepts and can be explained line by
line in an interview; the real runtime can be swapped in later behind the same
bone/track abstraction.

### Cost

Not file-compatible with Spine (no meshes, weights, or IK); it is a
conceptual replacement, not a drop-in Spine runtime.

### Files

- `src/core/timeline.ts` — pure, Pixi-free keyframe sampler and playhead:
  left-key easing, clamp/loop semantics, sorted-key validation.
- `src/game/view/MascotRig.ts` — nested Pixi `Container` bones (jellyfish:
  bell, eyes, 5 x 2-tentacle chains), moods idle/anticipate/celebrate,
  reduced-motion static pose.
