import { newId } from '../engine/batch';
import { createWorld } from '../engine/world';
import { C, createDraw } from '../kit/draw';
import { flats, RISE, RUN, STEPS, TREAD, UP } from './path';

/** A lane that climbs from the street to B1, B2 and C1. It pauses at every `yield`: built in one go, it would freeze a phone. */
export function* buildHill(family: string, clouds: boolean) {
    const world = createWorld(46, family);
    const { inked: b, ticks: t, sign, random: rnd } = world;
    const props = createDraw(world, { ground: 2.35, boards: 'balcony' });
    const DEEP = 14;
    const faces = [C.rose, C.butter, C.sage, C.plaster];
    for (const [i, { x0, x1, y }] of flats.entries()) {
        const w = x1 - x0;
        const x = (x0 + x1) / 2;
        b.box(w, y + DEEP - 0.25, 7.6, faces[i], x, -DEEP, -2.3);
        b.box(w + 0.06, 0.25, 7.7, i ? C.pave : C.road, x, y - 0.25, -2.3);
        props.strokes(26, x0 + 0.4, x1 - 0.6, y - 6, y - 0.6, 1.52);
        for (let k = 0; k < w; k += 0.8)
            t.box(0.018, 0.01, 2.9, C.wood, x0 + k, y + 0.006, 0);
        // A low rail on the open side
        yield;
        if (!i) continue;
        for (let k = 0.3; k < w; k += 1.1)
            b.box(0.09, 0.5, 0.09, C.cream, x0 + k, y, 1.38);
        b.box(w - 0.2, 0.08, 0.1, C.cream, x, y + 0.5, 1.38);
        yield;
    }
    // Painted steps: one colour family per level
    const paints = [
        [C.teal, C.sage],
        [C.indigo, C.sky],
        [C.sun, C.clay],
    ];
    for (const [i, [one, two]] of paints.entries()) {
        const { x1, y } = flats[i];
        const id = newId();
        for (let s = 0; s < STEPS; s++) {
            const x = x1 + (s + 0.5) * TREAD;
            const top = y + (s + 1) * RISE;
            b.box(TREAD + 0.01, top + DEEP, 3, faces[i], x, -DEEP, 0, { id });
            b.box(TREAD + 0.05, 0.06, 3.06, C.cream, x, top - 0.05, 0);
            b.box(
                0.04,
                RISE - 0.05,
                2.9,
                s % 2 ? one : two,
                x - TREAD / 2 - 0.01,
                top - RISE,
                0,
            );
        }
        b.box(RUN, y + DEEP + 0.4, 4.6, faces[i], x1 + RUN / 2, -DEEP, -3.8);
        yield;
        for (let k = 0; k < 4; k++) {
            props.plant(
                x1 + 0.6 + k * 1.1,
                y + 0.4,
                -1.9,
                1.5,
                [C.pink, C.sun, C.blush, C.red][k],
            );
            yield;
        }
        // Handrail
        b.tube(
            [
                [x1, y + 0.75, 1.36],
                [x1 + RUN / 2, y + UP / 2 + 0.75, 1.36],
                [x1 + RUN, y + UP + 0.75, 1.36],
            ],
            0.045,
            C.cream,
        );
        for (let s = 0; s <= STEPS; s += 2)
            b.box(
                0.07,
                0.75,
                0.07,
                C.cream,
                x1 + s * TREAD,
                y + s * RISE,
                1.36,
            );
        yield;
    }

    const at = (x: number, i: number, make: () => void) =>
        b.at(x, flats[i].y, -1.75, 0, make);
    const { house, shops } = props;
    at(-9.6, 0, () =>
        house({
            w: 3.6,
            floors: 0,
            wall: C.sky,
            trim: C.blue,
            roof: 'gable',
            shop: shops.banhMi,
            flower: C.sun,
        }),
    );
    yield;
    props.tree(-13.4, 0, -2.4, 0.9);
    yield;
    const [, one, two, three] = flats;
    // Level 1
    at(one.x0 + 1.75, 1, () =>
        house({
            w: 2.6,
            floors: 0,
            wall: C.blush,
            trim: C.pink,
            roof: 'flat',
            shop: shops.home,
            flower: C.sun,
        }),
    );
    yield;
    at(one.x0 + 5.2, 1, () =>
        house({
            w: 3.6,
            floors: 1,
            wall: C.butter,
            trim: C.teal,
            shutter: C.teal,
            roof: 'gable',
            shop: shops.cafe,
            flower: C.pink,
        }),
    );
    yield;
    props.table(one.x0 + 5.4, one.y, -0.1);
    props.stool(one.x0 + 4.7, one.y, 0.1, C.red);
    props.stool(one.x0 + 6.1, one.y, 0.1, C.blue);
    // Level 2
    at(two.x0 + 1.75, 2, () =>
        house({
            w: 2.6,
            floors: 0,
            wall: C.sage,
            trim: C.leafDark,
            roof: 'flat',
            shop: shops.florist,
            flower: C.red,
        }),
    );
    yield;
    at(two.x0 + 5.25, 2, () =>
        house({
            w: 3.7,
            floors: 1,
            wall: C.cream,
            trim: C.pink,
            shutter: C.pink,
            roof: 'gable',
            shop: shops.books,
            flower: C.blush,
        }),
    );
    yield;
    // Level 3
    props.tree(three.x0 + 1.3, three.y, -2.6, 0.8, true);
    yield;
    at(three.x0 + 5, 3, () =>
        house({
            w: 3.7,
            floors: 1,
            wall: C.clay,
            trim: C.cream,
            shutter: C.teal,
            roof: 'gable',
            shop: shops.study,
            flower: C.sun,
        }),
    );
    yield;
    props.tree(three.x0 + 9, three.y, -2, 1.05, true);
    yield;

    // A flag for each level
    (
        [
            ['B1', C.teal, C.paper],
            ['B2', C.indigo, C.paper],
            ['C1', C.sun, C.ink],
        ] as const
    ).forEach(([text, background, color], i) => {
        const { x0, y } = flats[i + 1];
        const x = x0 + 0.7;
        b.cyl(0.06, 0.07, 3.1, C.steel, x, y, 0.9);
        b.box(1.5, 0.95, 0.08, background, x + 0.8, y + 2.1, 0.9);
        sign(text, 1.4, 0.86, x + 0.8, y + 2.57, 0.99, { background, color });
        b.blob(0.12, C.sun, x, y + 3.18, 0.9);
    });

    // Foot of the hill
    b.cyl(0.05, 0.05, 2.5, C.steel, -0.9, 0, -1.2);
    b.box(1.7, 0.42, 0.06, C.blue, -0.9, 2.2, -1.16);
    sign('Ngõ Bậc Thang', 1.6, 0.35, -0.9, 2.41, -1.12, {
        background: C.blue,
        color: C.paper,
    });
    b.at(-5.4, 0, -0.7, 0.15, props.scooter);
    b.at(one.x0 + 0.9, one.y, 0.5, 0.6, props.cat);
    const poles = flats.slice(0, 3).map(({ x1, y }) => [x1 - 0.1, y] as const);
    for (const [x, y] of poles) props.pole(x, y, -1.5, 6.4);
    poles.forEach(([x, y], i) => {
        const [x2, y2] = poles[i + 1] ?? [three.x0 + 3.3, three.y - 1.3];
        props.bulbs([x, y + 5.6, -1.5], [x2, y2 + 5.6, -1.5], 14, 0.9);
    });
    yield;
    // Greenery spilling over the walls
    for (const [i, { x0, y }] of flats.slice(1).entries()) {
        for (let n = 0; n < 5; n++) {
            const x = x0 + 0.7 + n * 1.5 + rnd(-0.3, 0.3);
            const id = newId();
            for (let k = 0; k < 3; k++)
                b.blob(
                    rnd(0.24, 0.4),
                    n % 2 ? C.leafDark : C.leaf,
                    x + rnd(-0.3, 0.3),
                    y - 0.15 - k * 0.32,
                    1.5,
                    { scale: [1.1, 1, 0.7], id },
                );
            if ((n + i) % 2)
                b.blob(0.16, [C.pink, C.sun, C.red][i], x, y - 0.1, 1.78);
            yield;
        }
    }
    for (const [x, y, z, size] of clouds
        ? [
              [45, 15, -22, 1.5],
              [35, 17.2, -30, 1.7],
          ]
        : [])
        b.at(x, y, z, 0, () => {
            const id = newId();
            for (const [dx, dy, r] of [
                [-1.2, 0, 0.6],
                [-0.35, 0.3, 0.9],
                [0.65, 0.12, 0.75],
                [1.4, -0.05, 0.48],
            ])
                b.blob(r * size, C.paper, dx * size, dy * size, 0, {
                    id,
                    scale: [1.2, 0.8, 0.7],
                });
        });
    yield;
    return world.finish();
}
