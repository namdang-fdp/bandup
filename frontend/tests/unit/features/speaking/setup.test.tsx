// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { NewSession } from '@/features/speaking/components/setup/flow';
import { usePreferences } from '@/features/speaking/utils/preferences';
import { ApiError } from '@/lib/api/errors';
import { apiClient } from '@/lib/api/client';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text } from '../../render';
import { examiner, session, voices } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');

const t = messages.speaking.setup;
const screen = setup();
const start = vi.mocked(api.startSession);

const part = (id: string, number: number) => ({
    id,
    skill: 'SPEAKING',
    partCode: `SPEAKING_PART_${number}`,
    durationSeconds: null,
    questionCount: 1,
});
const uses = (
    feature: string,
    status: string,
    left = 2,
    resetsAt: string | null = '2027-01-25T08:00:00Z',
) => ({
    feature,
    status,
    quota: 4,
    used: 4 - left,
    bonus: 0,
    resetsAt,
});

async function open(
    address = '/speaking/new?step=room',
    features = [uses('AI_SPEAKING_LIVE', 'AVAILABLE')],
    profile = {},
    nextSpeaking: object | null = null,
) {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: { data: { features, nextSpeaking } },
    });
    history.replaceState(null, '', address);
    await screen.render(<NewSession />, { profile });
}

beforeEach(() => {
    vi.resetAllMocks();
    usePreferences.setState({ examinerId: null, voice: null, room: 'EXAM' });
    vi.mocked(api.listVoices).mockResolvedValue(voices);
    vi.stubGlobal('scrollTo', vi.fn());
    vi.mocked(api.listSpeakingTests).mockResolvedValue([
        { id: 'i-1', title: 'IELTS Speaking: work', examCode: 'IELTS' },
        { id: 'v-1', title: 'Nói VSTEP: khu phố', examCode: 'VSTEP' },
    ] as never);
    vi.mocked(api.getTest).mockImplementation(
        async (id) =>
            ({
                id,
                examCode: id === 'v-1' ? 'VSTEP' : 'IELTS',
                sections: [
                    {
                        ...part('l', 1),
                        skill: 'LISTENING',
                        partCode: 'LISTENING_PART_1',
                    },
                    part(`${id}-1`, 1),
                    part(`${id}-2`, 2),
                    part(`${id}-3`, 3),
                ],
            }) as never,
    );
    vi.mocked(api.listExaminers).mockResolvedValue({
        examiners: [
            examiner(),
            examiner({ id: 'e-2', name: 'Đang dựng', status: 'CONVERTING' }),
        ],
        left: 4,
    });
    vi.mocked(api.listSessions).mockResolvedValue({
        data: [
            { testId: 'v-1', score: 6 },
            { testId: 'v-1', score: 7.5 },
            { testId: 'v-1', score: null },
        ],
        meta: { page: 0, size: 10, total: 3 },
    } as never);
    start.mockResolvedValue(session());
});

it('asks for one thing on each screen, and the address knows which', async () => {
    await open('/speaking/new');
    expect(document.querySelector('h1')?.textContent).toBe(t.step.topic);
    await click(t.next);
    expect(router.push).toHaveBeenCalledWith('/speaking/new?step=examiner', {
        scroll: false,
    });
    await open('/speaking/new?step=voice');
    // The step before slides out first.
    await vi.waitFor(() =>
        expect(document.querySelector('h1')?.textContent).toBe(t.step.voice),
    );
    await click(t.back);
    expect(router.push).toHaveBeenLastCalledWith(
        '/speaking/new?step=examiner',
        { scroll: false },
    );
});

it('names the topic and the best score, but never the questions', async () => {
    await open('/speaking/new', undefined, { targetExam: 'VSTEP' });
    expect(text()).toContain('Khu phố');
    expect(text()).not.toContain('Nói VSTEP');
    expect(text()).toContain('7.5');
    expect(text()).not.toContain('Work');
    await click('IELTS');
    expect(text()).toContain('Work');
});

it('keeps the explanation of the two ways behind a mark', async () => {
    await open('/speaking/new');
    expect(text()).not.toContain(t.examText);
    await click(`Giải thích: ${t.mode}`);
    expect(text()).toContain(t.examText);
});

it('starts with the exam of the learner, all parts and the first examiner', async () => {
    await open(undefined, undefined, { targetExam: 'VSTEP' });
    await click(t.enter);
    expect(start.mock.calls[0][0]).toEqual({
        testId: 'v-1',
        sectionIds: null,
        mode: 'PRACTICE',
        examinerId: 'e-1',
        voice: null,
        room: 'EXAM',
    });
});

it('gives everybody who is ready to choose, and Bu', async () => {
    await open('/speaking/new?step=examiner');
    expect(text()).not.toContain('Đang dựng');
    expect(
        document.querySelector('a[href="/speaking/examiners?new=1"]'),
    ).not.toBeNull();
    usePreferences.setState({ voice: 'en-US-GuyNeural' });
    await click(document.querySelector<HTMLElement>('[role=radio][value=BU]')!);
    // Another face starts with its own voice.
    expect(usePreferences.getState()).toMatchObject({
        examinerId: 'BU',
        voice: null,
    });
});

it('plays voices and keeps the one that is chosen', async () => {
    const played: string[] = [];
    vi.stubGlobal(
        'Audio',
        class {
            src = '';
            load = vi.fn();
            pause = vi.fn();
            play = async () => {
                played.push(this.src);
            };
        },
    );
    vi.mocked(api.getVoiceSample).mockImplementation(
        async (code) => `/${code}.mp3`,
    );
    await open('/speaking/new?step=voice');
    // The accent of the examiner is open: she speaks British English.
    expect(text()).toContain('Ryan');
    expect(text()).not.toContain('Jenny');
    await click('Nghe thử Ryan');
    expect(played).toEqual(['/en-GB-RyanNeural.mp3']);
    expect(button('Dừng Ryan')).toBeDefined();
    // To hear one is not to choose it.
    expect(usePreferences.getState().voice).toBeNull();
    await click('Mỹ');
    await click(
        document.querySelector<HTMLElement>(
            '[role=radio][value=en-US-GuyNeural]',
        )!,
    );
    expect(usePreferences.getState().voice).toBe('en-US-GuyNeural');
});

it('keeps waiting for a slow voice when it is pressed again', async () => {
    let arrive!: (url: string) => void;
    vi.mocked(api.getVoiceSample).mockReturnValue(
        new Promise((resolve) => (arrive = resolve)),
    );
    const play = vi.fn(async () => {});
    vi.stubGlobal(
        'Audio',
        class {
            src = '';
            load = vi.fn();
            pause = vi.fn();
            play = play;
        },
    );
    await open('/speaking/new?step=voice');
    await click('Nghe thử Ryan');
    await click('Nghe thử Ryan');
    await act(async () => arrive('/ryan.mp3'));
    expect(play).toHaveBeenCalledTimes(1);
    expect(button('Dừng Ryan')).toBeDefined();
    await click('Dừng Ryan');
    expect(button('Dừng Ryan')).toBeUndefined();
});

it('says when a voice cannot be played', async () => {
    vi.mocked(api.getVoiceSample).mockRejectedValue(new ApiError(503, 'X'));
    await open('/speaking/new?step=voice');
    await click('Nghe thử Ryan');
    expect(text()).toContain(messages.speaking.voice.failed);
});

it('takes the test of the link, one part, the exam mode, the voice and the room', async () => {
    usePreferences.setState({ examinerId: 'BU', voice: 'en-US-GuyNeural' });
    await open('/speaking/new?test=i-1', undefined, { targetExam: 'VSTEP' });
    await click('Phần 2');
    await click(t.exam);
    await act(async () => router.push('/speaking/new?test=i-1&step=room'));
    await vi.waitFor(() =>
        expect(
            document.querySelector('[role=radio][value=CAFE]'),
        ).not.toBeNull(),
    );
    await click(
        document.querySelector<HTMLElement>('[role=radio][value=CAFE]')!,
    );
    await click(t.enter);
    expect(start.mock.calls[0][0]).toEqual({
        testId: 'i-1',
        sectionIds: ['i-1-2'],
        mode: 'EXAM',
        examinerId: null,
        voice: 'en-US-GuyNeural',
        room: 'CAFE',
    });
});

it('says before the session that it is recorded, and where to read more', async () => {
    await open();
    expect(text()).toContain('được ghi âm');
    await click(`Giải thích: ${t.recorded}`);
    expect(text()).toContain('30 ngày');
    expect(document.querySelector('a[href="/privacy"]')).not.toBeNull();
});

it('lets a free learner try one part', async () => {
    const trial = [
        uses('AI_SPEAKING_LIVE', 'LOCKED', 0),
        uses('AI_SPEAKING_TRIAL', 'AVAILABLE', 1),
    ];
    await open('/speaking/new', trial);
    expect(button(t.allParts)).toBeUndefined();
    await open(undefined, trial);
    await click(t.enter);
    expect(start.mock.calls[0][0].sectionIds).toEqual(['i-1-1']);
});

const goal = { kind: 'STREAK', progress: 5, target: 7 };
it.each([
    [
        'AVAILABLE',
        1,
        goal,
        'Còn 1 lượt · thêm 1 lượt khi học đủ 7 ngày liên tục · đã 5/7',
    ],
    ['AVAILABLE', 1, null, 'Còn 1 lượt'],
    ['EXHAUSTED', 0, goal, 'Thêm 1 lượt khi học đủ 7 ngày liên tục'],
    ['EXHAUSTED', 0, null, t.lockedText],
])(
    'says what is left of the trials and what earns one more (%s, %s)',
    async (status, left, next, words) => {
        const trial = [
            uses('AI_SPEAKING_LIVE', 'LOCKED', 0),
            uses('AI_SPEAKING_TRIAL', status, left, null),
        ];
        await open(undefined, trial, {}, next);
        expect(text()).toContain(words);
    },
);

it('says when the free sessions of today are gone', async () => {
    start.mockRejectedValue(new ApiError(409, 'FREE_AI_SOLD_OUT'));
    await open();
    await click(t.enter);
    expect(text()).toContain(t.soldOut);
});

it.each([
    ['CLAIM_REQUIRED', 'AI_SPEAKING_TRIAL', t.claimTitle],
    ['EXHAUSTED', 'AI_SPEAKING_LIVE', t.usedTitle],
])(
    'says on every step why nothing can start (%s)',
    async (status, feature, title) => {
        const features = [
            ...(feature === 'AI_SPEAKING_LIVE'
                ? []
                : [uses('AI_SPEAKING_LIVE', 'LOCKED', 0)]),
            uses(feature, status, 0),
        ];
        await open('/speaking/new', features);
        expect(text()).toContain(title);
        await open(undefined, features);
        expect(text()).toContain(title);
        expect((button(t.enter) as HTMLButtonElement).disabled).toBe(true);
    },
);

it('leads back to a session that is still running', async () => {
    start.mockRejectedValue(
        new ApiError(409, 'SPEAKING_RUNNING', { sessionId: 's-9' }),
    );
    await open();
    await click(t.enter);
    expect(
        document.querySelector('a[href="/speaking/s-9/room"]')?.textContent,
    ).toBe(t.runningBack);
});

it('explains a room that is closed', async () => {
    start.mockRejectedValue(new ApiError(503, 'SPEAKING_UNAVAILABLE'));
    await open();
    await click(t.enter);
    expect(text()).toContain(messages.errors.SPEAKING_UNAVAILABLE);
});

it('starts with the part and the mode chosen on the page before', async () => {
    start.mockResolvedValue(session());
    await open(
        '/speaking/new?test=v-1&part=v-1-2&mode=EXAM&step=examiner&from=speaking',
    );
    expect(
        document.querySelector('a[href="/speaking"]:not([aria-label])')!
            .textContent,
    ).toBe(t.back);
    await click(t.next);
    history.replaceState(null, '', router.push.mock.lastCall![0]);
    await screen.render(<NewSession key="voice" />);
    await click(t.next);
    history.replaceState(null, '', router.push.mock.lastCall![0]);
    await screen.render(<NewSession key="voice" />);
    await click(t.enter);
    expect(start.mock.lastCall![0]).toMatchObject({
        testId: 'v-1',
        sectionIds: ['v-1-2'],
        mode: 'EXAM',
    });
});
