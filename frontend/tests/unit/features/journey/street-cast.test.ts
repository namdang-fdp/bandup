import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    buildHoa,
    buildNam,
    buildTu,
    type Body,
} from '@/features/journey/street/engine/cast';

const cast: [string, Body][] = [
    ['nam', buildNam()],
    ['hoa', buildHoa()],
    ['tu', buildTu()],
];
describe.each(cast)('%s', (who, { faces, arms, arm }) => {
    it('has the face of every portrait, and arms for it', () => {
        expect(Object.keys(faces)).toHaveLength(3);
        for (const mood of Object.keys(faces)) {
            expect(existsSync(`public/journey/${who}-${mood}.webp`)).toBe(true);
            const own = arms?.[mood] ?? arm;
            expect(own?.getAttribute('position').count).toBeGreaterThan(0);
        }
    });
});
