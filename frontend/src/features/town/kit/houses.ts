import { C } from '../engine/palette';
import type { Use } from '../engine/walk';
import type { Part } from '.';

/** High enough for the camera behind a walker to pass under a balcony. */
const GROUND = 3;
const FLOOR = 1.95;
const ROOF = 0.6;
const BALCONY = 0.75;

const shops = {
    banhMi: { name: 'bánh mì Cô Ba', background: C.pink, color: C.paper },
    books: { name: 'Dog-Ear Books', background: C.sun, color: C.ink },
    cafe: { name: 'cà phê Mây', background: C.teal, color: C.cream },
    florist: { name: 'tiệm hoa Nắng', background: C.leafDark, color: C.cream },
};
type Shop = keyof typeof shops;

function usesOf(shop: Shop | undefined, w: number): Use[] {
    if (shop === 'cafe')
        return [
            { kind: 'door', to: 'cafe', x: w * 0.28, z: 0.45, face: Math.PI },
        ];
    if (shop === 'books')
        return [
            { kind: 'stand', name: 'maggie', x: -w * 0.27, z: 0.7, face: 0 },
        ];
    if (shop === 'banhMi')
        return [
            { kind: 'stand', name: 'coBa', x: -w * 0.36, z: 0.85, face: 0 },
        ];
    return [];
}

type HouseOptions = {
    w: number;
    d?: number;
    /** Above the ground floor. */
    floors: number;
    wall?: string;
    shop?: Shop;
    balcony?: boolean;
};

/** Stands behind its spot: `at` is the middle of the front, on the ground. */
export function house({
    w,
    d = 2.6,
    floors,
    wall = C.butter,
    shop,
    balcony = floors > 0,
}: HouseOptions): Part {
    const eaves = GROUND + floors * FLOOR;
    const ledge = w - 0.24;
    return {
        draw({ inked, sign }) {
            inked.box(w, eaves, d, wall, 0, 0, -d / 2);
            inked.box(w, ROOF, d, C.clay, 0, eaves, -d / 2);
            if (balcony) {
                inked.box(
                    ledge,
                    0.12,
                    BALCONY,
                    C.cream,
                    0,
                    GROUND,
                    BALCONY / 2,
                );
                inked.box(
                    ledge,
                    0.73,
                    0.06,
                    C.cream,
                    0,
                    GROUND + 0.12,
                    BALCONY - 0.03,
                );
            }
            for (const use of usesOf(shop, w))
                if (use.kind === 'door')
                    inked.box(0.9, 2, 0.08, C.wood, use.x, 0, 0.02);
            if (shop) {
                const { name, background, color } = shops[shop];
                inked.box(w * 0.7, 0.56, 0.08, background, 0, 2.3, 0.06);
                sign(name, w * 0.66, 0.5, 0, 2.58, 0.125, {
                    background,
                    color,
                });
            }
        },
        boxes: [
            [-w / 2, w / 2, -d, 0, eaves + ROOF],
            ...(balcony
                ? ([
                      [
                          -ledge / 2,
                          ledge / 2,
                          0,
                          BALCONY,
                          GROUND + 0.85,
                          GROUND,
                      ],
                  ] as const)
                : []),
        ],
        uses: usesOf(shop, w),
    };
}
