import { CAFE_Z as Z } from './cafe.js';

// Flat colliders, in metres. Boxes: [x0, x1, z0, z1, height]. Circles: [x, z, radius].
// Seats: [x, z, facing, seat height]. Doors lead to a spot in another place.
const room = { x0: -4.5, x1: 4.5, z0: Z - 3.5, z1: Z + 3.5 };
const inRoom = (list) => list.map(([x0, x1, z0, z1, h]) => [x0, x1, z0 + Z, z1 + Z, h]);

export const maggie = { x: 3.05, z: -4.02, spot: [3.15, -2.95], yaw: 0.62, label: 'bắt chuyện' };

export const places = {
  street: {
    edge: { x0: -8.3, x1: 8.3, z0: -7.25, z1: 5.85 },
    // Step out onto the road, looking along the alley: straight behind you is the house
    arrive: { x: -2.1, z: -2.75, face: -1.8, yaw: 1.3 },
    door: { x: -1.62, z: -4.35, label: 'vào quán', to: 'cafe' },
    boxes: [
      [-4.35, -0.85, -7.4, -4.68, 7.2], [-0.76, 2, -7.4, -4.68, 8.4], [2.07, 5.83, -7.4, -4.68, 5.3], [5.9, 8.4, -7.4, -4.68, 6.7],
      [-8.4, -5.98, -2.1, 0.9, 6.7], [-8.4, -5.98, 1.05, 4.45, 5.3],
      [6.15, 8.15, -4.7, -3.8, 1.1], [3.6, 4.45, -4.1, -3.6, 0.8], [4.8, 5.6, -4.1, -3.6, 0.8],
      [-7.5, -5.45, -5.8, -4.8, 1.8], // whatever is under the tarp
      [-5.75, -5.08, 1.3, 3.52, 1.1], [-3.95, -3.55, 1.75, 3.45, 1], [0.5, 2.35, -2.75, -2.15, 1.2],
    ],
    people: [maggie],
    siteSeat: [-6.08, -5.3, Math.PI / 2, 0.72],
    circles: [
      [maggie.x, maggie.z, 0.2],
      [-3.4, -3.65, 0.42], [-0.95, -3.7, 0.42], [-4.05, -3.55, 0.2], [-2.8, -3.35, 0.2], [-3.35, -2.98, 0.2], [-0.6, -3.12, 0.2], [-1.25, -3.12, 0.2],
      [-0.1, -3.4, 0.32], [2.35, -3.35, 0.15], [-4.05, -2.95, 0.08], [-4.55, -4.2, 0.15], [4.7, 3.6, 0.98], [5.88, 4.47, 0.26],
      [-4.95, 5, 0.55], [-4.75, 0.95, 0.32], [-5.15, 3.97, 0.2], [-4.6, 4.45, 0.24], [5.95, -3.4, 0.24], [-7.6, -3.6, 0.26], [8.05, -3.5, 0.2],
      [-0.53, -4.35, 0.24], [-5.65, 0.66, 0.24],
    ],
    seats: [[-4.05, -3.55, 1.7, 0.5], [-2.8, -3.35, -2.04, 0.5], [-3.35, -2.98, 3.07, 0.5], [-0.6, -3.12, -2.59, 0.5], [-1.25, -3.12, 2.66, 0.5], [5.88, 4.47, -2.2, 0.4]],
  },
  cafe: {
    edge: { x0: room.x0 + 0.2, x1: room.x1 - 0.2, z0: room.z0 + 0.2, z1: room.z1 - 0.2 },
    arrive: { x: 2.85, z: Z + 2.75, face: Math.PI, yaw: 0.35 },
    door: { x: 2.85, z: Z + 3.1, label: 'ra hẻm', to: 'street' },
    room: { ...room, top: 3 },
    boxes: inRoom([[0.4, 4.5, -1.98, -1.12, 1.1], [-4.25, -2.15, -3.5, -2.85, 2.1], [1.7, 4.5, -3.5, -3.1, 2.2]]),
    circles: [[-3, 1.7, 0.42], [-3, -0.9, 0.42], [0.4, 1.9, 0.42], [-3.75, 1.7, 0.24], [-2.25, 1.7, 0.24], [-3.75, -0.9, 0.24], [-2.25, -0.9, 0.24], [-0.35, 1.9, 0.24], [1.15, 1.9, 0.24], [1.3, -0.75, 0.2], [2.2, -0.75, 0.2], [3.1, -0.75, 0.2], [-1.2, -3.05, 0.34], [4.05, 2.9, 0.32], [-4.1, 2.95, 0.28], [1.9, 3.15, 0.2]].map(([x, z, r]) => [x, z + Z, r]),
    seats: [[-3.75, 1.7, Math.PI / 2], [-2.25, 1.7, -Math.PI / 2], [-3.75, -0.9, Math.PI / 2], [-2.25, -0.9, -Math.PI / 2], [-0.35, 1.9, Math.PI / 2], [1.15, 1.9, -Math.PI / 2], [1.3, -0.75, Math.PI, 0.39], [2.2, -0.75, Math.PI, 0.39], [3.1, -0.75, Math.PI, 0.39]].map(([x, z, f, h = 0.51]) => [x, z + Z, f, h]),
  },
};
export const BODY = 0.2;

export const onPavement = (x, z) => z > -20 && (x < -4.1 || z < -3);

// Push the walker out of anything solid, which also makes them slide along walls.
export function collide(place, x, z) {
  const { boxes, circles, edge } = places[place];
  for (let pass = 0; pass < 6; pass++) {
    for (const [x0, x1, z0, z1] of boxes) {
      const l = x - x0 + BODY, r = x1 + BODY - x, n = z - z0 + BODY, f = z1 + BODY - z;
      if (l <= 0 || r <= 0 || n <= 0 || f <= 0) continue;
      const m = Math.min(l, r, n, f);
      if (m === l) x -= l; else if (m === r) x += r; else if (m === n) z -= n; else z += f;
    }
    for (const [cx, cz, cr] of circles) {
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), min = cr + BODY;
      if (d >= min) continue;
      x = d ? cx + (dx / d) * min : cx + min;
      z = d ? cz + (dz / d) * min : cz;
    }
    x = Math.min(edge.x1, Math.max(edge.x0, x));
    z = Math.min(edge.z1, Math.max(edge.z0, z));
  }
  return [x, z];
}

// The person, door or free seat within reach, if any.
export function nearby(place, x, z, siteOpen) {
  const { door, people = [], siteSeat } = places[place];
  const seats = siteOpen && siteSeat ? [...places[place].seats, siteSeat] : places[place].seats;
  for (const person of people) if (Math.hypot(x - person.x, z - person.z) < 1.15) return { person, label: person.label };
  if (Math.hypot(x - door.x, z - door.z) < 0.75) return { door, label: door.label };
  let best = null, d = 1;
  for (const seat of seats) {
    const k = Math.hypot(x - seat[0], z - seat[1]);
    if (k < d) { d = k; best = { seat, label: 'ngồi xuống' }; }
  }
  return best;
}

// How far the camera can pull back before it enters a house. Indoors it may step just outside the walls.
export function clearDistance(place, from, dir, want) {
  const { boxes, room } = places[place];
  for (let d = 0.3; d < want; d += 0.12) {
    const x = from.x + dir.x * d, y = from.y + dir.y * d, z = from.z + dir.z * d;
    const m = y > 1.9 ? 1 : 0.25; // balconies and shop boards stick out above head height
    const blocked = room
      ? x < room.x0 - 1.4 || x > room.x1 + 1.4 || z < room.z0 - 1.4 || z > room.z1 + 1.4 || y > room.top
      : boxes.some(([x0, x1, z0, z1, h]) => h > 2 && x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m && y < h);
    if (blocked) return Math.max(0.6, d - 0.25);
  }
  return want;
}
