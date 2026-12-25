// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { AttemptReview } from '@/features/practice/components/attempt-review';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text } from '../../render';
import {
    attempt,
    group,
    paper,
    question,
    result,
    section,
    skipped,
    ungraded,
    wrong,
} from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice.review;
const screen = setup();
const open = (
    search = '',
    profile: object = { explanationLocale: 'vi' },
    key = '1',
) => {
    history.replaceState(null, '', `/attempts/a-1/review${search}`);
    return screen.render(<AttemptReview key={key} id="a-1" />, { profile });
};
const at = (id: string) => document.querySelector(`#q-${id}`)!;
const shown = () =>
    [...document.querySelectorAll('[id^="q-"]')].map(({ id }) => id.slice(2));

/** One reading part with these questions. */
function reading(
    groups: Parameters<typeof section>[1],
    results: Parameters<typeof result>[1],
) {
    const one = paper({ sections: [section('READING_PASSAGE_1', groups)] });
    vi.mocked(api.getPaper).mockResolvedValue(one);
    vi.mocked(api.getResult).mockResolvedValue(result({}, results, one));
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.getResult).mockResolvedValue(result());
    vi.mocked(api.getPaper).mockResolvedValue(paper());
    vi.mocked(api.getAttempt).mockResolvedValue(attempt({ status: 'GRADED' }));
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});

it('says in words what was chosen and what was right', async () => {
    await open();
    expect(at('l-1').textContent).toContain(t.chosenRight);
    expect(at('l-1').textContent).not.toContain(t.answer);
    const rows = [...at('l-2').querySelectorAll('li')].map(
        (row) => row.textContent,
    );
    expect(rows).toEqual([
        `AGa tàu${t.answer}`,
        `BBến xe${t.chosenWrong}`,
        'CSân bay',
        'DCảng',
    ]);
    await click('Đọc · Bài đọc 1');
    expect(at('r-1').textContent).toContain(t.skipped);
    expect(at('r-1').textContent).toContain(t.answer);
});

it('shows every accepted spelling of a typed answer', async () => {
    reading([group('SENTENCE_COMPLETION', [question(1, { options: [] })])], {
        'q-1': {
            ...wrong,
            choices: [],
            text: 'colour <b>red</b>',
            answers: ['colour', 'color'],
        },
    });
    await open();
    expect(at('q-1').textContent).toContain('colour <b>red</b>');
    expect(at('q-1').textContent).toContain('colour / color');
    expect(at('q-1').querySelector('b')).toBeNull();
});

it('names the option of a shared list', async () => {
    reading(
        [
            group(
                'COMPLETION',
                [question(1, { options: [] }), question(2, { options: [] })],
                {
                    options: [
                        { key: 'A', text: 'drain' },
                        { key: 'B', text: 'block' },
                    ],
                },
            ),
        ],
        { 'q-1': wrong },
    );
    await open();
    expect(at('q-1').textContent).toContain('B. block');
    expect(at('q-1').textContent).toContain('A. drain');
    expect(at('q-2').textContent).toContain(t.chosenRight);
    expect(at('q-2').textContent).not.toContain('B. block');
});

it('says how much of a double question was right', async () => {
    reading([group('MULTI_RESPONSE', [question(8, { points: 2 })])], {
        'q-8': {
            answers: ['A', 'C'],
            choices: ['A', 'B'],
            correct: false,
            points: 1,
            maxPoints: 2,
        },
    });
    await open('?show=missed');
    expect(at('q-8').textContent).toContain('Đúng 1 trên 2');
});

it('explains in the language of the profile, and in the other when asked', async () => {
    vi.mocked(api.getResult).mockResolvedValue(
        result(
            {},
            {
                'l-1': {
                    explanationVi: 'Vì ga gần.',
                    explanationEn: 'It is near.',
                },
                'l-2': { explanationEn: 'Only English.' },
            },
        ),
    );
    await open();
    expect(at('l-1').textContent).toContain('Vì ga gần.');
    expect(at('l-2').textContent).toContain('Only English.');
    expect(at('l-2').querySelector('[role=radio]')).toBeNull();
    await click('English');
    expect(at('l-1').textContent).toContain('It is near.');
    expect(at('l-1').textContent).not.toContain('Vì ga gần.');
    await click('Đọc · Bài đọc 1');
    expect(text()).not.toContain(t.explanation);

    await open('', { explanationLocale: 'en' }, '2');
    expect(at('l-1').textContent).toContain('It is near.');
});

it('keeps only what was not right', async () => {
    await open();
    expect(shown()).toEqual(['l-1', 'l-2']);
    await click('Chưa đúng');
    expect(shown()).toEqual(['l-2']);
    expect(location.search).toContain('show=missed');
    await click(messages.practice.attempt.next);
    expect(shown()).toEqual(['r-1']);
    expect(document.activeElement?.id).toBe('q-r-1');
    expect(button(messages.practice.attempt.next)).toHaveProperty(
        'disabled',
        true,
    );
    await click('Viết · Bài 1');
    expect(shown()).toEqual([]);
    expect(text()).toContain(t.nothing);
    await click(t.showAll);
    expect(shown()).toEqual(['w-1']);
});

it('opens the first part with something missed', async () => {
    vi.mocked(api.getResult).mockResolvedValue(
        result({}, { 'r-1': skipped, 'w-1': ungraded }),
    );
    await open('?show=missed');
    expect(shown()).toEqual(['r-1']);
});

it('goes to a right question from the numbers, filter or not', async () => {
    await open('?show=missed');
    await click('Câu 1, đúng');
    expect(shown()).toEqual(['l-1', 'l-2']);
    expect(document.activeElement?.id).toBe('q-l-1');
});

it('opens at the question of the address', async () => {
    await open('?part=READING_PASSAGE_1#q-r-2');
    expect(document.activeElement?.id).toBe('q-r-2');
});

it('keeps transcripts folded', async () => {
    const heard = result();
    heard.sections[0].transcript = 'Good morning, passengers.';
    heard.sections[0].groups[0].transcript = 'Second recording.';
    vi.mocked(api.getResult).mockResolvedValue(heard);
    await open();
    expect(text()).not.toContain('Good morning');
    expect(text()).not.toContain('Second recording');
    await click(t.transcript);
    expect(text()).toContain('Good morning, passengers.');
});

it('shows writing as it was typed', async () => {
    vi.mocked(api.getResult).mockResolvedValue(
        result({}, { 'w-1': { ...ungraded, text: '<b>Hi</b>\n\nLan' } }),
    );
    await open('?part=WRITING_TASK_1');
    expect(at('w-1').textContent).toContain('<b>Hi</b>\n\nLan');
    expect(at('w-1').querySelector('b')).toBeNull();
    expect(at('w-1').textContent).toContain('2 từ');
});

it('gets a new link when the recording has expired', async () => {
    await open();
    vi.mocked(api.getPaper).mockClear();
    const audio = document.querySelector('audio')!;
    await act(async () => audio.dispatchEvent(new Event('error')));
    await settle();
    expect(api.getPaper).toHaveBeenCalledTimes(1);
});

it('goes back to an attempt that is still open', async () => {
    vi.mocked(api.getResult).mockRejectedValue(
        new ApiError(409, 'ATTEMPT_NOT_SUBMITTED'),
    );
    await open();
    expect(router.replace).toHaveBeenCalledWith('/attempts/a-1');
});

it('shows only what the learner was sure of and got wrong', async () => {
    const sure = new Set(['r-1']);
    history.replaceState(null, '', '/attempts/a-1/review?show=sure');
    await screen.render(<AttemptReview id="a-1" sureWrong={sure} />, {
        profile: { explanationLocale: 'vi' },
    });
    expect(shown()).toEqual(['r-1']);
    expect(button('Chắc mà sai · 1')!.ariaChecked).toBe('true');
    await click('Nghe · Phần 1');
    expect(text()).toContain(t.nothingSure);
    await click('Tất cả');
    expect(shown()).toEqual(['l-1', 'l-2']);
    expect(location.search).not.toContain('show');
});

it('shows everything when there is nothing of that kind', async () => {
    await open('?show=sure');
    expect(shown()).toEqual(['l-1', 'l-2']);
    expect(button('Chắc mà sai')).toBeUndefined();
});
