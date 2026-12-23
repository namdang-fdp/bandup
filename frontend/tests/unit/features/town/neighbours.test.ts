import type { BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { buildBody, MAGGIE } from '@/features/town/engine/body';

const size = ({ attributes }: BufferGeometry) => attributes.position.count / 3;

it('leaves the player as they were', () => {
    const { torso, head, leg, arm } = buildBody();
    expect([torso, head, leg, arm].map(size)).toEqual([152, 4754, 192, 700]);
});

it('builds Maggie from the same joints, much lighter', () => {
    const { torso, head, leg, arm, book } = buildBody(MAGGIE);
    const all = [torso, head, leg, leg, arm, arm, book];
    expect(all.reduce((sum, part) => sum + size(part), 0)).toBeLessThan(3_800);
});
