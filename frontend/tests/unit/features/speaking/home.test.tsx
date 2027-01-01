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
    vi.mocked(api.listSpeakingParts).mockResolvedValue([]);
});

const topic = (testId: string, number: number, title: string) => ({
    sectionId: `${testId}-${number}`,
    skill: 'SPEAKING',
    partCode: `SPEAKING_PART_${number}`,
    title,
    topic: null,
    durationSeconds: 300,
    questionTypes: [],
});
const withTopics = () => {
    vi.mocked(api.listSessions).mockResolvedValue({
        data: [
            // Opened, and left without a word.
            {
                id: 'quiet',
                testId: 'b',
                testTitle: null,
                examCode: 'IELTS',
                mode: 'PRACTICE',
                parts: 1,
                status: 'ENDED',
                grading: null,
                score: null,
                maxScore: 9,
                createdAt: '2026-12-27T08:00:00Z',
            },
            {
                id: 's',
                testId: 'a',
                testTitle: null,
                examCode: 'IELTS',
                mode: 'PRACTICE',
                parts: 1,
                status: 'ENDED',
                grading: 'SUCCEEDED',
                score: null,
                maxScore: 9,
                createdAt: '2026-12-26T08:00:00Z',
            },
        ],
        meta: { page: 0, size: 50, total: 1 },
    } as never);
    vi.mocked(api.listSpeakingParts).mockResolvedValue([
        {
            testId: 'a',
            title: 'IELTS Speaking: old',
            coverUrl: null,
            parts: [topic('a', 1, 'Sleep')],
        },
        {
            testId: 'b',
            title: 'IELTS Speaking: new',
            coverUrl: null,
            parts: [
                topic('b', 1, 'Science'),
                topic('b', 2, 'A big city'),
                topic('b', 3, 'Cities'),
            ],
        },
    ] as never);
};
const link = (label: string) =>
    [...document.querySelectorAll('a')].find((a) => a.textContent === label);

it('suggests a topic not spoken yet and lists the topics of each part', async () => {
    withTopics();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
            data: {
                features: [
                    {
                        feature: 'AI_SPEAKING_LIVE',
                        status: 'AVAILABLE',
                        quota: 4,
                        used: 0,
                        bonus: 0,
                        resetsAt: null,
                    },
                ],
            },
        },
    });
    await screen.render(<Home />);
    const t = messages.speaking.home;
    expect(api.listSpeakingParts).toHaveBeenCalledWith('IELTS');
    expect(link(t.enter)!.getAttribute('href')).toBe(
        '/speaking/new?test=b&part=b-1&mode=PRACTICE&step=examiner&from=speaking',
    );
    for (const words of ['Sleep', 'A big city', t.full, t.spoken, t.IELTS[2]])
        expect(document.body.textContent).toContain(words);
});

it('offers no session of all parts to a plan with trials only', async () => {
    withTopics();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
            data: {
                features: [
                    {
                        feature: 'AI_SPEAKING_LIVE',
                        status: 'LOCKED',
                        quota: 0,
                        used: 0,
                        bonus: 0,
                        resetsAt: null,
                    },
                ],
            },
        },
    });
    await screen.render(<Home />);
    expect(document.body.textContent).toContain('A big city');
    expect(document.body.textContent).not.toContain(
        messages.speaking.home.full,
    );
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
    expect(document.querySelector('a[href^="/speaking/new"]')).toBeNull();
    expect(api.listSpeakingParts).not.toHaveBeenCalled();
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

it('files the parts by what they are about, once they say it', async () => {
    withTopics();
    const about = (number: number, title: string, subject: string | null) => ({
        ...topic('b', number, title),
        topic: subject,
    });
    vi.mocked(api.listSpeakingParts).mockResolvedValue([
        {
            testId: 'b',
            title: 'IELTS Speaking: new',
            coverUrl: null,
            parts: [
                about(1, 'Science', 'SCIENCE'),
                about(2, 'A big city', 'TRAVEL'),
                about(3, 'Cities', null),
            ],
        },
    ] as never);
    const rows = () =>
        [...document.querySelectorAll('section h2')].map((h) => h.textContent);
    const names = messages.content.topic;
    await screen.render(<Home />);
    expect(rows().slice(1, 4)).toEqual([
        names.TRAVEL,
        names.SCIENCE,
        names.OTHER,
    ]);
    expect(
        document.querySelector('a[href="/speaking?exam=IELTS&topic=SCIENCE"]'),
    ).toBeTruthy();

    history.replaceState(null, '', '/speaking?exam=IELTS&topic=SCIENCE');
    await screen.render(<Home />);
    expect(document.querySelector('h1')!.textContent).toBe(names.SCIENCE);
    expect(
        document.querySelector('a[href="/speaking?exam=IELTS"]'),
    ).toBeTruthy();
    expect(rows()).not.toContain(names.TRAVEL);
    expect(document.body.textContent).toContain('Science');
    expect(document.body.textContent).not.toContain('A big city');
    history.replaceState(null, '', '/');
});
