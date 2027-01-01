// BandUp Bu Character SDK v1. Start here; you do not need to read the other files to make a scene.
//   drawBuFull(ctx, { x, y, scale, action, t })    one call, one picture
//   createActor({ x, y, scale }).walkTo(700).do('wave', 2).draw(ctx, t)    a whole performance
// Reference: docs/bu-2d-api.md
export { ACTION_INFO, applyControls, blendPose, BU, BU_ACTIONS, BU_CONTROLS, BU_EXPRESSIONS, drawBuFull, drawBuHead, drawPose, drawProp, drawStairs, GAIT, LIFT, PROPS, registerProp, samplePose, solveBu, STAIRS, visemeAt, VISEMES } from './core.mjs';
export { createActor } from './actor.mjs';
export { createSprite } from './sprite.mjs';
