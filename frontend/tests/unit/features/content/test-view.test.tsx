// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import type { TestDraft } from '@/features/content/api/tests';
import { TestView } from '@/features/content/components/test-view';
import { draft, media } from './fixtures';
import { click, setup, text } from '../../render';

const screen = setup();
type Group = TestDraft['sections'][number]['groups'][number];
const evil = '<img src=x onerror=alert(1)>';
const group = (
    questionType: Group['questionType'],
    answers: string[],
    options: string[] = [],
    shared: string[] = [],
): Group => ({
    id: questionType,
    questionType,
    instructions: null,
    content: {
        text: null,
        options: shared.map((t, i) => ({ key: 'ABC'[i], text: t })),
        transcript: null,
    },
    media: [],
    questions: [
        {
            id: `q-${questionType}`,
            number: 1,
            points: 1,
            prompt: {
                text: `Prompt ${questionType} ${evil}`,
                options: options.map((t, i) => ({ key: 'ABC'[i], text: t })),
            },
            answers,
            explanation: { vi: 'Vì thế', en: null },
            media: [],
        },
    ],
});
const test = (groups: Group[]): TestDraft => {
    const made = draft();
    made.sections = [{ ...made.sections[1], groups }];
    made.sections[0].content.passage = `Passage ${evil}`;
    return made;
};

it('says which picture is the cover, because learners do not get it', async () => {
    const made = test([]);
    made.sections[0].media = [media('m-9', 'cover', 'COVER')];
    await screen.render(<TestView renew={vi.fn()} test={made} />);
    expect(document.querySelector('figure img')).not.toBeNull();
    expect(document.querySelector('figcaption')?.textContent).toBe('Ảnh bìa');
});

it('says which answer is right in words, for every kind of question', async () => {
    await screen.render(
        <TestView
            renew={vi.fn()}
            test={test([
                group('MCQ_SINGLE', ['B'], ['one', 'two']),
                group('MULTI_RESPONSE', ['A', 'C'], ['x', 'y', 'z']),
                group('TRUE_FALSE_NOT_GIVEN', ['NOT_GIVEN']),
                group('MATCHING_HEADINGS', ['B'], [], ['First', 'Second']),
                group('COMPLETION', ['colour', 'color']),
                group('WRITING_TASK2', []),
            ])}
        />,
    );
    const marked = [...document.querySelectorAll('li')]
        .filter((li) => li.textContent!.includes('Đáp án đúng'))
        .map((li) => li.textContent);
    expect(marked).toHaveLength(3);
    expect(marked[0]).toContain('two');
    expect(marked[1]).toContain('x');
    expect(marked[2]).toContain('z');
    expect(text()).toContain('Đáp án: Không có thông tin');
    expect(text()).toContain('Đáp án: B. Second');
    expect(text()).toContain('Đáp án: colour / color');
    expect(text()).toContain('Prompt WRITING_TASK2');
    expect(text()).toContain('Vì thế');
});

it('shows HTML in a test as text', async () => {
    await screen.render(
        <TestView
            renew={vi.fn()}
            test={test([group('MCQ_SINGLE', ['A'], [evil, 'two'])])}
        />,
    );
    expect(document.querySelector('img')).toBeNull();
    expect(text()).toContain(`Passage ${evil}`);
    expect(text().split(evil)).toHaveLength(4);
});

it('opens another part, and asks for new links when one stopped working', async () => {
    const renew = vi.fn();
    await screen.render(<TestView renew={renew} test={draft()} />);
    const audio = document.querySelector('audio')!;
    expect(audio.src).toBe('https://files.test/one.mp3?signature=m-1');
    await act(async () => audio.dispatchEvent(new Event('error')));
    expect(renew).toHaveBeenCalledTimes(1);
    await click('Đọc · Bài đọc 1');
    expect(text()).toContain('Đáp án: colour / color');
    expect(document.querySelector('audio')).toBeNull();
});

it('shows the description, which learners read before they start', async () => {
    const about = { ...draft(), description: `For **B2** ${evil}` };
    await screen.render(<TestView renew={vi.fn()} test={about} />);
    expect(text()).toContain(`For B2 ${evil}`);
    await screen.render(
        <TestView renew={vi.fn()} test={{ ...about, sections: [] }} />,
    );
    expect(text()).toContain(`For B2 ${evil}`);
});
