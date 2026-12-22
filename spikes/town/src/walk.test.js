import { expect, test } from 'bun:test';
import { CAFE_Z } from './cafe.js';
import { BODY, collide, nearby, places } from './walk.js';

const reach = { street: ['-8,-6', '-5,-1', '3,-4', '7,5'], cafe: [`-1,${CAFE_Z}`, `3,${CAFE_Z - 3}`, `-2,${CAFE_Z - 2}`] };

for (const name of ['street', 'cafe']) {
  test(`${name}: a long random walk never enters anything solid and reaches every corner, door and seat`, () => {
    const { boxes, circles, arrive, door, seats } = places[name];
    let { x, z } = arrive, a = 0, inside = 0, wentThroughDoor = false;
    const seen = new Set(), sat = new Set(), met = new Set();
    for (let i = 0; i < 150000; i++) {
      if (i % 40 === 0) a = Math.random() * Math.PI * 2;
      [x, z] = collide(name, x + Math.cos(a) * 0.08, z + Math.sin(a) * 0.08);
      seen.add(`${Math.floor(x)},${Math.floor(z)}`);
      if (boxes.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) inside++;
      if (circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + BODY - 0.12)) inside++;
      const n = nearby(name, x, z, true);
      if (n?.door) wentThroughDoor = true;
      if (n?.person) met.add(n.person);
      if (n?.seat) sat.add(n.seat);
    }
    expect(inside).toBe(0);
    expect(wentThroughDoor).toBe(true);
    expect(sat.size).toBe(seats.length + (places[name].siteSeat ? 1 : 0));
    expect(met.size).toBe(places[name].people?.length ?? 0);
    for (const cell of reach[name]) expect(seen).toContain(cell);
    // You arrive clear of furniture
    const spot = places[door.to].arrive;
    expect(collide(door.to, spot.x, spot.z)).toEqual([spot.x, spot.z]);
  });
}
