// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as attempts from '@/features/practice/api/attempts';
import * as api from '@/features/practice/api/dictations';
import { DictationList } from '@/features/practice/components/dictation-list';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { clip } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/practice/api/dictations');

const t = messages.practice.dictation;
const screen = setup();
const test = (id: string, title: string): attempts.TestSummary => ({
    id,
    examCode: 'VSTEP',
    kind: 'SKILL',
    title,
    skills: ['LISTENING'],
    durationSeconds: 2400,
    publishedAt: '2026-12-20T01:00:00Z',
});
const tests = vi.mocked(attempts.listTests);
const clips = vi.mocked(api.listClips);
const open = (address = '/dictation', targetExam: string | null = 'VSTEP') => {
    history.replaceState(null, '', address);
    return screen.render(<DictationList />, {
        id: 'u-1',
        profile: { targetExam },
    });
};
const links = () =>
    [...document.querySelectorAll('a')].map((a) => [
        a.getAttribute('href'),
        a.textContent,
        a.ariaLabel,
    ]);

beforeEach(() => {
    vi.resetAllMocks();
    tests.mockResolvedValue({
        data: [test('t-1', 'Ga tàu buổi sáng'), test('t-2', 'Bảo tàng')],
        meta: { total: 2 },
    });
    clips.mockResolvedValue([]);
});
afterEach(() => history.replaceState(null, '', '/'));

it('lists listening tests of the goal and asks for clips only when one opens', async () => {
    await open();
    expect(tests).toHaveBeenLastCalledWith(
        expect.objectContaining({ skill: 'LISTENING', examCode: 'VSTEP' }),
    );
    expect(clips).not.toHaveBeenCalled();
    await click('Ga tàu buổi sáng');
    expect(clips.mock.calls).toEqual([['t-1']]);
    expect(location.search).toBe('?test=t-1');
});

it('numbers the clips of a part and offers what fits the progress', async () => {
    clips.mockResolvedValue([
        clip('c-1', { sentenceCount: 6, triedCount: 6 }),
        clip('c-2', { sentenceCount: 7, triedCount: 3 }),
        clip('c-3', { partCode: 'LISTENING_PART_2', sentenceCount: 14 }),
    ]);
    // Back from a clip, its test is still open under the same filters.
    const kept = '?exam=ALL&test=t-1';
    await open('/dictation?exam=ALL&test=t-1');
    expect(links()).toEqual([
        [`/dictation/t-1/c-1${kept}`, t.again, `${t.again}: Phần 1, đoạn 1`],
        [`/dictation/t-1/c-2${kept}`, t.resume, `${t.resume}: Phần 1, đoạn 2`],
        [`/dictation/t-1/c-3${kept}`, t.start, `${t.start}: Phần 2, đoạn 1`],
    ]);
    expect(text()).toContain('6/6 câu');
    expect(text()).toContain('3/7 câu');
    expect(text()).toContain('0/14 câu');
});

it('says when a test has nothing to write down', async () => {
    await open('/dictation?test=t-1');
    expect(text()).toContain(t.noClips);
});

it('says in the row that the test was withdrawn', async () => {
    clips.mockRejectedValue(new ApiError(409, 'TEST_NOT_OPEN'));
    await open('/dictation?test=t-1');
    expect(text()).toContain(messages.errors.TEST_NOT_OPEN);
    expect(button(messages.content.retry)).toBeUndefined();
    expect(text()).toContain('Bảo tàng');
});

it('loads the clips again after a failure', async () => {
    clips.mockRejectedValueOnce(new ApiError(500, 'UNKNOWN'));
    await open('/dictation?test=t-1');
    clips.mockResolvedValue([clip('c-1')]);
    await click(messages.content.retry);
    expect(text()).toContain('Phần 1, đoạn 1');
});

it.each([
    ['/dictation', null, t.emptyTitle],
    ['/dictation', 'VSTEP', 'Chưa có đề Nghe VSTEP nào.'],
    ['/dictation?title=abc', 'VSTEP', messages.content.list.noMatch],
])('explains an empty list at %s for goal %s', async (address, goal, said) => {
    tests.mockResolvedValue({ data: [], meta: { total: 0 } });
    await open(address, goal);
    expect(text()).toContain(said);
});
