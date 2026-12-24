import type { BufferGeometry } from 'three';
import { Batch, createRandom } from './batch';
import { C } from './palette';
import type { Drink } from './story';

const COLOR: Record<Drink['base'], Record<Drink['milk'], string>> = {
    coffee: { none: '#4b2a24', little: '#8a5638', lots: '#d9b08c' },
    tea: { none: '#d08a35', little: '#d9a563', lots: '#ecd0a2' },
};
const TALL = 0.2;

/** You see what is in it: milk at the bottom, ice on top. Its middle is where a hand holds it. */
export function buildGlass({ base, milk, ice }: Drink): BufferGeometry {
    const batch = new Batch(createRandom(1), { bend: false });
    const foot = -TALL / 2;
    const cream = { none: 0, little: 0.045, lots: 0.09 }[milk];
    batch.cyl(0.068, 0.056, TALL, COLOR[base][milk], 0, foot, 0, { sides: 12 });
    if (cream)
        batch.cyl(0.063, 0.06, cream, C.paper, 0, foot - 0.004, 0, {
            sides: 12,
        });
    if (ice) {
        batch.box(0.055, 0.05, 0.055, C.paper, -0.022, 0.08, 0.018, {
            rot: [0.3, 0.4, 0.2],
        });
        batch.box(0.05, 0.05, 0.05, C.paper, 0.026, 0.078, -0.014, {
            rot: [0.2, 1.1, 0.5],
        });
        // Only cold drinks come with a straw.
        batch.cyl(0.008, 0.008, 0.16, C.pink, 0.02, 0.06, -0.02, {
            rot: [0.15, 0, -0.25],
            sides: 5,
        });
    }
    return batch.build();
}

/** Every kind of glass, each built when it is first needed. */
export function createGlasses() {
    const built = new Map<string, BufferGeometry>();
    return (drink: Drink) => {
        const key = `${drink.base} ${drink.milk} ${drink.ice}`;
        const glass = built.get(key) ?? buildGlass(drink);
        built.set(key, glass);
        return glass;
    };
}
