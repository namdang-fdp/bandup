// @vitest-environment jsdom
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { AnswerField } from '@/features/practice/components/answer-field';
import type { Answer } from '@/features/practice/utils/pending-answers';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text, write } from '../../render';
import { group, question } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));

const t = messages.practice.attempt;
const { render } = setup();
const changed = vi.fn();

/** Keeps the answer the way the page does, and reports each change. */
function Field({
    of,
    start = {},
    disabled = false,
}: {
    of: ReturnType<typeof group>;
    start?: Partial<Answer>;
    disabled?: boolean;
}) {
    const [value, set] = useState<Answer>({
        choices: [],
        text: '',
        markedForReview: false,
        ...start,
    });
    return (
        <>
            <p id="title">Câu hỏi</p>
            <AnswerField
                group={of}
                question={of.questions[0]}
                value={value}
                labelledBy="title"
                disabled={disabled}
                onChange={(patch) => {
                    changed(patch);
                    set((old) => ({ ...old, ...patch }));
                }}
            />
        </>
    );
}
const show = (...props: Parameters<typeof Field>) => {
    changed.mockReset();
    return render(<Field key={Math.random()} {...props[0]} />);
};
const roles = (role: string) => [
    ...document.querySelectorAll<HTMLButtonElement>(`[role=${role}]`),
];
const shared = [
    { key: 'A', text: 'canal' },
    { key: 'B', text: 'lake' },
];

it('answers with one option, and takes it back', async () => {
    await show({ of: group('MCQ_SINGLE', [question(1)]) });
    expect(roles('radiogroup')[0].getAttribute('aria-labelledby')).toBe(
        'title',
    );
    expect(button(t.clear)).toBeUndefined();
    await click(roles('radio')[1]);
    expect(changed).toHaveBeenLastCalledWith({ choices: ['B'] });
    expect(roles('radio')[1].ariaChecked).toBe('true');
    await click(t.clear);
    expect(changed).toHaveBeenLastCalledWith({ choices: [] });
    expect(roles('radio')[1].ariaChecked).toBe('false');
});

it('offers what a true or false question always has', async () => {
    for (const [type, keys] of [
        ['TRUE_FALSE_NOT_GIVEN', ['TRUE', 'FALSE', 'NOT_GIVEN']],
        ['YES_NO_NOT_GIVEN', ['YES', 'NO', 'NOT_GIVEN']],
    ] as const) {
        await show({ of: group(type, [question(1, { options: [] })]) });
        for (const [i, key] of keys.entries()) {
            await click(roles('radio')[i]);
            expect(changed).toHaveBeenLastCalledWith({ choices: [key] });
            expect(text()).toContain(messages.content.answer[key]);
        }
    }
});

it('closes the other options once there are enough, and opens them again', async () => {
    await show({ of: group('MULTI_RESPONSE', [question(1, { points: 2 })]) });
    expect(text()).toContain('Chọn 2 đáp án');
    const [a, b, c, d] = roles('checkbox');
    await click(a);
    await click(c);
    expect(changed).toHaveBeenLastCalledWith({ choices: ['A', 'C'] });
    expect([a, b, c, d].map((box) => box.disabled)).toEqual([
        false,
        true,
        false,
        true,
    ]);
    await click(a);
    expect(changed).toHaveBeenLastCalledWith({ choices: ['C'] });
    expect(b.disabled).toBe(false);
    await click(b);
    expect(changed).toHaveBeenLastCalledWith({ choices: ['C', 'B'] });
});

it('answers a match or a word from a box with the letter, not the word', async () => {
    for (const type of ['MATCHING_FEATURES', 'COMPLETION'] as const) {
        await show({
            of: group(type, [question(1, { options: [] })], {
                options: shared,
            }),
        });
        expect(document.querySelector('input[type=text]')).toBeNull();
        await click(roles('combobox')[0]);
        expect(roles('option').map((o) => o.textContent)).toEqual([
            'A. canal',
            'B. lake',
        ]);
        await click(roles('option')[1]);
        expect(changed).toHaveBeenLastCalledWith({ choices: ['B'] });
        await click(t.clear);
        expect(changed).toHaveBeenLastCalledWith({ choices: [] });
    }
});

it('takes typed words when there is nothing to choose from', async () => {
    await show({ of: group('COMPLETION', [question(1, { options: [] })]) });
    const input = document.querySelector('input')!;
    expect(input.getAttribute('aria-labelledby')).toBe('title');
    expect(input.maxLength).toBe(1000);
    await write(input, 'towel ');
    expect(changed).toHaveBeenLastCalledWith({ text: 'towel ' });
});

it('counts the words of a letter and only reminds of the least', async () => {
    await show({ of: group('WRITING_LETTER', [question(1)]) });
    const area = document.querySelector('textarea')!;
    expect(area.maxLength).toBe(20_000);
    expect(area.getAttribute('spellcheck')).toBe('false');
    expect(text()).toContain('0 / 120 từ');
    await write(area, "It's a well-known  fact.\n");
    expect(text()).toContain('4 / 120 từ');
    await show({
        of: group('WRITING_LETTER', [question(1)]),
        start: { text: 'x'.repeat(20_000) },
    });
    expect(text()).toContain(t.full);
});

it('says once that a letter is long enough', async () => {
    await show({ of: group('WRITING_LETTER', [question(1)]) });
    const area = document.querySelector('textarea')!;
    const said = () => document.querySelector('[role=status]')!.textContent;
    await write(area, 'word '.repeat(119));
    expect([said(), document.querySelector('.text-success')]).toEqual([
        '',
        null,
    ]);
    await write(area, 'word '.repeat(120));
    expect(said()).toBe('Đã đủ 120 từ');
    expect(document.querySelector('.text-success svg')).not.toBeNull();
    await write(area, 'word '.repeat(119));
    expect(said()).toBe('');
    await write(area, 'word '.repeat(121));
    expect(said()).toBe('');
});

it('says nothing about a letter that was long enough before', async () => {
    await show({
        of: group('WRITING_LETTER', [question(1)]),
        start: { text: 'word '.repeat(120) },
    });
    const area = document.querySelector('textarea')!;
    const said = () => document.querySelector('[role=status]')!.textContent;
    expect(said()).toBe('');
    await write(area, 'word '.repeat(119));
    expect(said()).toBe('');
});

it('cannot be changed when it is closed', async () => {
    await show({
        of: group('MCQ_SINGLE', [question(1)]),
        start: { choices: ['A'] },
        disabled: true,
    });
    expect(roles('radio').every((radio) => radio.disabled)).toBe(true);
    expect(button(t.clear)).toBeUndefined();
    await show({ of: group('WRITING_ESSAY', [question(1)]), disabled: true });
    // Still there to be read and copied.
    expect(document.querySelector('textarea')!.readOnly).toBe(true);
});

it('shows code in an option as text', async () => {
    const evil =
        '<img src=x onerror="alert(1)"> [bấm](javascript:alert(1)) <script>alert(1)</script>';
    await show({
        of: group('MCQ_SINGLE', [
            question(1, { options: [{ key: evil, text: evil }] }),
        ]),
    });
    expect(document.querySelector('img, script, [href]')).toBeNull();
    expect(text()).toContain('<img src=x');
});
