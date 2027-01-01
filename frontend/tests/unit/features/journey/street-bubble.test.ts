// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
    outside,
    placeBelow,
    placeBubble,
    tail,
    type Rect,
    type Round,
} from '@/features/journey/street/logic/bubble';

const view = { w: 1150, h: 720 };
const bubble = { w: 336, h: 130 };
const free = { view, bubble, faces: [], things: [], written: [] };
const covers = ({ x0, x1, y0, y1 }: Rect, { x, y, r }: Round) =>
    Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) < r;

describe('a speech bubble', () => {
    it('is over the one who speaks when nothing is in the way', () => {
        const speaker = { x: 500, y: 400, r: 30 };
        const rect = placeBubble({ ...free, speaker });
        expect(rect.y1).toBeLessThan(speaker.y - speaker.r);
        expect((rect.x0 + rect.x1) / 2).toBeCloseTo(speaker.x);
    });

    it('goes to a side when the other one stands behind', () => {
        const speaker = { x: 500, y: 400, r: 40 };
        const nam = { x: 510, y: 270, r: 35 };
        const rect = placeBubble({ ...free, speaker, faces: [nam] });
        expect(covers(rect, nam)).toBe(false);
        expect(covers(rect, speaker)).toBe(false);
    });

    it('never covers a face, wherever the two stand', () => {
        const bar = { x0: 159, x1: 991, y0: 530, y1: 704 };
        const goal = { x0: 440, x1: 710, y0: 16, y1: 76 };
        for (let x = 0; x <= view.w; x += 115)
            for (let y = 100; y <= 520; y += 70)
                for (let dx = -300; dx <= 300; dx += 60)
                    for (const dy of [-160, -80, 0, 80]) {
                        const speaker = { x, y, r: 45 };
                        const other = { x: x + dx, y: y + dy, r: 45 };
                        // Two in one place are one face.
                        if (Math.hypot(dx, dy) < 60) continue;
                        const rect = placeBubble({
                            ...free,
                            speaker,
                            faces: [other],
                            written: [bar, goal],
                        });
                        expect(covers(rect, speaker)).toBe(false);
                        expect(covers(rect, other)).toBe(false);
                        expect(rect.x0).toBeGreaterThanOrEqual(0);
                        expect(rect.x1).toBeLessThanOrEqual(view.w);
                    }
    });

    it('stays where it is for a small difference', () => {
        const speaker = { x: 500, y: 400, r: 40 };
        const { spot } = placeBubble({ ...free, speaker });
        const next = (spot + 1) % 16;
        expect(placeBubble({ ...free, speaker, last: next }).spot).toBe(next);
    });

    it('stands under the picture when Bu is not in it, over the keys there', () => {
        expect(outside({ x: -200, y: 400, r: 40 }, view)).toBe(true);
        expect(outside({ x: -20, y: 400, r: 40 }, view)).toBe(false);
        const keys = { x0: 400, x1: 750, y0: 640, y1: 690 };
        const rect = placeBelow({ bubble, view, written: [keys] });
        expect((rect.x0 + rect.x1) / 2).toBe(view.w / 2);
        expect(rect.y1).toBeLessThan(keys.y0);
        expect(placeBelow({ bubble, view, written: [] }).y1).toBe(688);
    });

    it('points at the speaker', () => {
        const rect = { x0: 100, x1: 400, y0: 100, y1: 200 };
        const path = tail(rect, { x: 250, y: 300, r: 30 });
        // Down from the middle of the lower edge
        expect(path).toMatch(/L150\.0 144\.0L/);
    });
});
