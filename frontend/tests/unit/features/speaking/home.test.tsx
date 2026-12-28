// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Home } from '@/features/speaking/components/home';
import { topicOf } from '@/features/speaking/utils/topic';
import { useOpen } from '@/lib/control/use-pulse';
import { apiClient } from '@/lib/api/client';
import messages from '../../../../messages/vi.json';
import { setup } from '../../render';
import { examiner } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');
vi.mock('@/lib/control/use-pulse', () => ({
    useFeatures: () => undefined,
    useOpen: vi.fn(),
}));

const screen = setup();
beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(useOpen).mockReturnValue(true);
    vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: { data: { features: [] } },
    });
    vi.mocked(api.listExaminers).mockResolvedValue({
        examiners: [examiner()],
        left: 1,
    });
});

it('shows earlier sessions with their score or why there is none', async () => {
    const row = (id: string, changes: object) => ({
        id,
        testId: 't',
        testTitle: `Buổi ${id}`,
        examCode: 'VSTEP',
        mode: 'EXAM',
        parts: 3,
        status: 'ENDED',
        endReason: 'COMPLETED',
        seconds: 100,
        grading: 'SUCCEEDED',
        score: 6.5,
        maxScore: 10,
        createdAt: '2026-12-26T08:00:00Z',
        ...changes,
    });
    vi.mocked(api.listSessions).mockResolvedValue({
        data: [
            row('a', {}),
            row('b', { grading: null, score: null }),
            row('c', { status: 'LIVE', grading: null, score: null }),
        ],
        meta: { page: 0, size: 10, total: 3 },
    } as never);
    await screen.render(<Home />);
    expect(document.querySelector('a[href="/speaking/new"]')).not.toBeNull();
    const rows = [...document.querySelectorAll('li a')].map((link) => [
        link.getAttribute('href'),
        link.textContent,
    ]);
    expect(rows[0][0]).toBe('/speaking/a');
    expect(rows[0][1]).toContain('6.5/10');
    expect(rows[1][1]).toContain(messages.speaking.history.silent);
    expect(rows[2][0]).toBe('/speaking/c/room');
});

it('says that the room is closed instead of offering to begin', async () => {
    vi.mocked(api.listSessions).mockResolvedValue({
        data: [],
        meta: { page: 0, size: 10, total: 0 },
    } as never);
    vi.mocked(useOpen).mockReturnValue(false);
    await screen.render(<Home />);
    expect(document.querySelector('a[href="/speaking/new"]')).toBeNull();
    expect(document.body.textContent).toContain(
        messages.speaking.setup.closedTitle,
    );
});

it.each([
    ['IELTS Speaking: Work and friends', 'Work and friends'],
    ['Nói VSTEP: khu phố của em', 'Khu phố của em'],
    ['Đề thi Nói 3', 'Đề thi Nói 3'],
    ['Travel: near and far', 'Travel: near and far'],
    ['IELTS:', 'IELTS:'],
])('finds the topic in %s', (title, topic) => {
    expect(topicOf(title)).toBe(topic);
});
