// Plays pre-rendered transparent frames (for example Blender PNG sequences) with the same
// x / y / scale meaning as the vector rig, so 2D Bu and 3D Bu are interchangeable in a scene.
// meta = { fps, frames, width, height, anchor: [px, py] ground point, pixelsPerUnit, loop, strideUnits? }
import { clamp, mod } from './math.mjs';
export function createSprite(meta, images) {
  for (const k of ['fps', 'frames', 'width', 'height', 'anchor', 'pixelsPerUnit']) if (meta?.[k] === undefined) throw new TypeError('sprite meta is missing "' + k + '"');
  const count = Array.isArray(images) ? images.length : meta.frames, cols = meta.columns || 1;
  if (Array.isArray(images) && images.length < meta.frames) throw new RangeError(`sprite needs ${meta.frames} frames, got ${images.length}`);
  const frameAt = (t, distance) => { const n = meta.frames, f = distance !== undefined && meta.strideUnits ? distance / meta.strideUnits * n : t * meta.fps; return meta.loop === false ? clamp(Math.floor(f + 1e-6), 0, n - 1) : Math.floor(mod(f + 1e-6, n)); };
  return {
    meta, duration: meta.frames / meta.fps, frameAt, count,
    draw(ctx, { x = 0, y = 0, scale = 1, t = 0, distance, opacity = 1 } = {}) {
      const i = frameAt(t, distance), k = scale / meta.pixelsPerUnit, w = meta.width * k, h = meta.height * k, dx = x - meta.anchor[0] * k, dy = y - meta.anchor[1] * k;
      ctx.save(); ctx.globalAlpha *= clamp(opacity);
      if (Array.isArray(images)) ctx.drawImage(images[i], dx, dy, w, h); else ctx.drawImage(images, (i % cols) * meta.width, Math.floor(i / cols) * meta.height, meta.width, meta.height, dx, dy, w, h);
      ctx.restore(); return i;
    },
  };
}
