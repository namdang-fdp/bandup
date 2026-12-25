// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { Attempt } from '@/features/practice/components/attempt';
import {
    PlacementPapers,
    QuickTest,
} from '@/features/practice/components/placement';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text } from '../../render';
import { attempt, paper } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.placement;
const screen = setup();
const get = vi.mocked(api.getPlacement);
const part = (changes: Partial<api.PlacementPart> = {}): api.PlacementPart => ({
    skill: 'READING',
    testId: 't-1',
    status: 'READY',
    attemptId: null,
    questionCount: 10,
    durationSeconds: 480,
    score: null,
    ...changes,
});
const open = (targetExam: string | null = 'VSTEP') =>
    screen.render(<QuickTest key={String(targetExam)} />, {
        profile: { targetExam },
    });

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    get.mockResolvedValue({ parts: [part()] });
    vi.mocked(api.serverNow).mockImplementation(() => Date.now());
});

it('starts the short test of a skill', async () => {
    vi.mocked(api.startPlacement).mockResolvedValue(attempt({ id: 'a-9' }));
    await open();
    expect(text()).toContain('10 câu · khoảng 8 phút');
    await click('Bắt đầu phần Đọc');
    expect(vi.mocked(api.startPlacement).mock.calls[0][0]).toBe('READING');
    expect(router.push).toHaveBeenCalledWith('/attempts/a-9');
});

it('goes on with one, shows the estimate of another', async () => {
    get.mockResolvedValue({
        parts: [
            part({
                skill: 'LISTENING',
                status: 'DONE',
                attemptId: 'a-1',
                score: 5,
            }),
            part({ status: 'IN_PROGRESS', attemptId: 'a-2' }),
        ],
    });
    await open();
    expect(text()).toContain('5.0/10 ước tính');
    expect(button('Xem lại phần Nghe')!.getAttribute('href')).toBe(
        '/attempts/a-1/result',
    );
    expect(button('Làm tiếp phần Đọc')).toBeTruthy();
});

it('says why a test that was practised does not count', async () => {
    get.mockResolvedValue({ parts: [part({ status: 'SEEN' })] });
    await open();
    expect(text()).toContain(t.test.seen);
    expect(document.querySelector('button')).toBeNull();
});

it('is not there without a paper, nor for IELTS', async () => {
    await open('IELTS');
    expect(text()).not.toContain(t.test.title);
    get.mockResolvedValue({ parts: [] });
    await open(null);
    expect(text()).not.toContain(t.test.title);
});

it('says so when the test is gone, and asks again', async () => {
    vi.mocked(api.startPlacement).mockRejectedValue(
        new ApiError(409, 'PLACEMENT_NOT_AVAILABLE'),
    );
    await open();
    get.mockResolvedValue({ parts: [part()] });
    await click('Bắt đầu phần Đọc');
    expect(text()).toContain(messages.errors.PLACEMENT_NOT_AVAILABLE);
    expect(get).toHaveBeenCalledTimes(2);
});

it('lets only those who may publish choose the papers', async () => {
    vi.mocked(api.listTests).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    await screen.render(<PlacementPapers />, {
        permissions: ['content:write'],
    });
    expect(text()).not.toContain(t.papers.title);
    expect(api.listTests).not.toHaveBeenCalled();
    await screen.render(<PlacementPapers />, {
        permissions: ['content:publish'],
    });
    expect(document.querySelectorAll('[role=combobox]')).toHaveLength(2);
});

it('leads back to its page after submitting, without questions', async () => {
    const mode = 'PLACEMENT' as const;
    vi.mocked(api.getAttempt).mockResolvedValue(attempt({ mode }));
    vi.mocked(api.getPaper).mockResolvedValue(paper());
    vi.mocked(api.submitAttempt).mockResolvedValue({
        ...attempt({ mode, status: 'GRADED' }),
        sections: [],
        scores: [],
        ungradedSkills: [],
    } as unknown as api.AttemptResult);
    await screen.render(<Attempt id="a-1" />, { id: 'u-1' });
    expect(button(t.title)!.getAttribute('href')).toBe('/placement');
    await click(messages.practice.attempt.submit);
    const dialog = document.querySelector('[role=alertdialog]')!;
    await click([...dialog.querySelectorAll('button')].at(-1)!);
    expect(router.replace).toHaveBeenCalledWith('/placement');
});

it('sends whoever gave one up back to its page', async () => {
    vi.mocked(api.getAttempt).mockResolvedValue(
        attempt({ mode: 'PLACEMENT', status: 'ABANDONED' }),
    );
    await screen.render(<Attempt id="a-1" />, { id: 'u-1' });
    expect(button(t.title)!.getAttribute('href')).toBe('/placement');
    expect(button(messages.practice.attempt.again)).toBeUndefined();
});
