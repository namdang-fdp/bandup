// Canonical Bu proportions. Single source of truth for the 2D rig AND the Blender build
// (scripts/export-spec.mjs writes the same numbers to characters/bu/spec/bu-spec.json).
//
// Units: 1 unit = 1 unit of the official 256-unit SVG grid, so the head needs no scaling.
// Axes: x = to the viewer's right when Bu faces the camera, y = up, z = out of Bu's face.
// Origin: on the ground, between the feet. svgX = x + 128, svgY = 358 - y.
//
// Sides are named by the ear, never "left/right", because left/right flips with the viewpoint:
//   cream side = x < 0 (Bu's own right hand,  Blender ".R")
//   pink side  = x > 0 (Bu's own left hand,   Blender ".L")
export const BU = Object.freeze({
  version: '1.0.0',
  svg: { originX: 128, groundY: 358 },
  palette: {
    cream: '#fffaf7', plum: '#351d2d', pink: '#ba4374', blush: '#f2a3c0',
    pale: '#ffe7f0', sun: '#fbd452', tear: '#9ec5ff',
  },
  outline: { body: 9, limb: 8 },
  head: { center: [0, 189, 3], half: [80, 69, 74], neckToCenter: 65 },
  // All radii below are to the centre of the outline stroke, exactly like the official ears
  // (radius 20 + 9-unit stroke = the official 49-unit outer pill).
  torso: { pelvis: [0, 79, 0], pelvisR: 44, chest: [0, 108, 1], chestR: 36, neck: [0, 124, 0] },
  hip: { x: 21, y: 57, z: 0 },
  leg: { upper: 24, lower: 24, r: 15.5 },
  foot: { half: [18, 12.5, 25], forward: 8, ankleUp: 13 },
  shoulder: { x: 31, y: 107, z: 1 },
  arm: { upper: 34, lower: 34, r: 12 },
  paw: { half: [19, 17.1, 16] },
  tail: { center: [0, 66, -45], r: 15 },
  ear: { r: 20, outline: 9, inner: 15 },
  totalHeight: 350, // ground to the outer top of the pink ear, upright (outline included)
});

// The five official ear shapes, measured from the source SVGs: base point (relative to the head
// centre), two segment lengths and their angles from vertical in degrees (+ = towards the pink side).
// inner = [from, to] distance of the pale inner line along the cream ear.
const ear = (bx, by, l1, a1, l2, a2, extra = {}) => ({ bx, by, l1, a1, l2, a2, ...extra });
export const EAR_POSES = Object.freeze({
  up: {
    cream: ear(-44, 45, 39, 0, 39, 0, { i0: 18, i1: 66, s1: 5, s2: 9 }),
    pink: ear(44, 45, 46, 0, 46, 0, { i0: 0, i1: 0, s1: -8, s2: -14 }),
  },
  tall: {
    cream: ear(-44, 45, 41, 0, 41, 0, { i0: 20, i1: 70, s1: 5, s2: 9 }),
    pink: ear(44, 45, 48, 0, 48, 0, { i0: 0, i1: 0, s1: -8, s2: -12 }),
  },
  folded: {
    cream: ear(-44, 45, 60, 0, 29.732, -47.726, { i0: 18, i1: 54, s1: 2, s2: 62 }),
    pink: ear(44, 45, 46, 0, 46, 0, { i0: 0, i1: 0, s1: -8, s2: -14 }),
  },
  droop: {
    cream: ear(-32, 51, 48.415, -38.29, 31.241, -129.806, { i0: 10, i1: 38.419, s1: -34, s2: -112 }),
    pink: ear(32, 51, 56.036, 34.824, 34.059, 130.236, { i0: 0, i1: 0, s1: -42, s2: -122 }),
  },
  tilt: {
    cream: ear(-40, 47, 36.878, -12.529, 36.878, -12.529, { i0: 12.166, i1: 59.306, s1: -4, s2: -8 }),
    pink: ear(40, 47, 43.932, 11.821, 43.932, 11.821, { i0: 0, i1: 0, s1: -16, s2: -22 }),
  },
});

// Which official ear shape each official expression uses.
export const EXPRESSION_EARS = Object.freeze({
  hello: 'up', happy: 'up', proud: 'up', wow: 'up', listening: 'up',
  celebrate: 'tall', thinking: 'folded', sad: 'droop', sleepy: 'tilt', writing: 'tilt',
});
