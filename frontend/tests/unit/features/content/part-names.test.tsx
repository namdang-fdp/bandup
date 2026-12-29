// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as tests from '@/features/content/api/tests';
import { PartNames } from '@/features/content/components/part-names';
import * as api from '@/features/practice/api/attempts';
import { click, setup, write } from '../../render';
import { paper } from '../practice/part-fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/content/api/tests');

const screen = setup();

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.listParts).mockResolvedValue([paper('t-1', 'Test 1')]);
});

it('saves the title and topic of one part', async () => {
    await screen.render(<PartNames />);
    const save = () =>
        document.querySelector<HTMLButtonElement>(
            'button[aria-label="Lưu Nghe · Phần 1, Test 1"]',
        )!;
    expect(save().disabled).toBe(true);
    await write(
        document.querySelector<HTMLInputElement>('tbody input')!,
        ' Bus times ',
    );
    await click(save());
    expect(vi.mocked(tests.updatePart).mock.calls[0][0]).toEqual({
        testId: 't-1',
        sectionId: 't-1-l',
        title: 'Bus times',
        topic: null,
    });
});
