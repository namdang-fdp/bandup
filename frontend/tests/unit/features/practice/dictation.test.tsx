// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/listening';
import { Dictation } from '@/features/practice/components/dictation';
import { useDifficulty } from '@/features/practice/hooks/use-listening';
import { normalize, wordsOf } from '@/features/practice/utils/words';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/listening');

const t = messages.practice.dictation;
const player = messages.practice.player;
const shortcuts = messages.practice.shortcuts;
const screen = setup();
const getClip = vi.mocked(api.getClip);
const openSentence = vi.mocked(api.openSentence);
const save = vi.mocked(api.saveSentence);

const said = ['The train is late.', 'Wait here.', 'It’s a well-known café.'];
type Clip = api.ClipDetail;
const detail = (
    done: number[] = [],
    changes: Partial<Clip> = {},
    clip: Partial<Clip['clip']> = {},
): Clip => ({
    clip: {
        id: 'c-2',
        source: 'LESSON',
        title: 'A Clean Slate',
        testTitle: null,
        partCode: null,
        topic: 'CULTURE',
        level: 'B1',
        mediaKind: 'VIDEO',
        posterUrl: null,
        durationMs: 9000,
        timed: true,
        sentenceCount: 3,
        dictationDone: done.length,
        shadowingDone: 0,
        lastPractisedAt: null,
        ...clip,
    },
    mediaUrls: ['/1.mp4'],
    burnedInCaptions: true,
    sourceName: 'VOA Learning English',
    sourceUrl: 'https://learningenglish.voanews.com/a/1.html',
    speechScoring: false,
    sentences: said.map((sentence, index) => ({
        index,
        startMs: index * 3000 + 500,
        endMs: index * 3000 + 2500,
        wordCount: wordsOf(sentence).length,
        text: done.includes(index) ? sentence : null,
        dictation: done.includes(index)
            ? { lastScore: 75, bestScore: 100, tries: 2, practisedAt: '' }
            : null,
        shadowing: null,
    })),
    ...changes,
});
/** Answers like the server. */
const result = (
    index: number,
    { words, revealed, difficulty }: api.WrittenSentence,
): api.SentenceResult => {
    const statuses = wordsOf(said[index]).map((word, i) =>
        difficulty === 'EASY' && i % 2
            ? 'GIVEN'
            : revealed.includes(i)
              ? 'REVEALED'
              : normalize(word) === normalize(words[i])
                ? 'CORRECT'
                : 'WRONG',
    );
    const scoredWords = statuses.filter((one) => one !== 'GIVEN').length;
    const correctWords = statuses.filter((one) => one === 'CORRECT').length;
    const score = Math.round((correctWords / scoredWords) * 100);
    return {
        words: statuses,
        scoredWords,
        correctWords,
        score,
        bestScore: 100,
    };
};

const open = () => screen.render(<Dictation clipId="c-2" />);
const boxes = () => [
    ...document.querySelectorAll<HTMLInputElement>('main input'),
];
const values = () => boxes().map(({ value }) => value);
const statuses = () =>
    [...document.querySelectorAll<HTMLElement>('main [data-slot=card] *')]
        .filter((one) => one.matches('.text-xl.rounded-xl'))
        .map((one) => one.dataset.status);
const at = () => boxes().indexOf(document.activeElement as HTMLInputElement);
const box = () => document.activeElement as HTMLInputElement;

async function press(key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    await act(async () => void document.activeElement!.dispatchEvent(event));
    await settle();
    return event;
}
/** Types like a keyboard: one letter after the other, wherever the focus went. */
async function type(letters: string) {
    for (const data of letters)
        await act(async () => {
            const input = box();
            Object.getOwnPropertyDescriptor(
                HTMLInputElement.prototype,
                'value',
            )!.set!.call(input, input.value + data);
            input.dispatchEvent(
                new InputEvent('input', { bubbles: true, data }),
            );
        });
}
const focus = (i: number) => act(async () => boxes()[i].focus());

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    useDifficulty.setState({ difficulty: 'HARD' });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
    getClip.mockResolvedValue(detail());
    openSentence.mockImplementation(async (_clip, index) => ({
        index,
        text: said[index],
        translation: 'Bản dịch của câu.',
        words: wordsOf(said[index]).map((word) => ({ text: word, ipa: 'ipa' })),
        givenOnEasy: [1, 3],
        givenOnMedium: [1],
    }));
    save.mockImplementation(async (_clip, index, body) => result(index, body));
});

it('opens at the first sentence that is not done, and asks for that text only', async () => {
    getClip.mockResolvedValue(detail([0, 2]));
    await open();
    expect(text()).toContain('A Clean Slate');
    expect(text()).toContain('Câu 2 trên 3');
    expect(openSentence.mock.calls).toEqual([['c-2', 1]]);
    expect(boxes()).toHaveLength(2);
    expect(text()).toContain('75%');
    expect(text()).not.toContain('Wait here');
    expect(button('Nguồn: VOA Learning English')?.getAttribute('href')).toBe(
        'https://learningenglish.voanews.com/a/1.html',
    );
    // A phone would cover the page with its keyboard.
    expect(at()).toBe(-1);
});

it('types straight on, colours each finished word, and goes back with Backspace', async () => {
    await open();
    await focus(0);
    await type('the tra');
    expect(values()).toEqual(['the', 'tra', '', '']);
    expect(at()).toBe(1);
    // Not judged while it is typed.
    expect(statuses()).toEqual(['CORRECT', undefined, undefined, undefined]);
    await type('p ');
    expect(statuses().slice(0, 2)).toEqual(['CORRECT', 'WRONG']);
    expect(boxes()[1].getAttribute('aria-invalid')).toBe('true');
    expect(boxes()[1].getAttribute('aria-label')).toBe('Từ 2 trên 4, sai');
    expect(at()).toBe(2);
    expect((await press('Backspace')).defaultPrevented).toBe(true);
    expect(at()).toBe(1);
    expect(box().value).toBe('trap');
    expect((await press('Backspace')).defaultPrevented).toBe(false);
});

it('leaves the keys of the field and Tab alone', async () => {
    await open();
    await focus(0);
    await type('a');
    for (const key of ['Tab', 'ArrowUp', 'Home', ' ', '1', 'r', '?'])
        expect((await press(key)).defaultPrevented).toBe(false);
    expect(at()).toBe(0);
});

it('saves with Enter, shows the sentence, and goes on with Enter', async () => {
    await open();
    expect(text()).toContain(player.covered);
    await focus(0);
    await type('the train was late');
    await press('Enter');
    expect(save.mock.calls).toEqual([
        [
            'c-2',
            0,
            {
                difficulty: 'HARD',
                revealed: [],
                words: ['the', 'train', 'was', 'late'],
            },
        ],
    ]);
    expect(text()).toContain('Đúng 3/4 từ');
    expect(text()).toContain('Cao nhất: 100%');
    expect(text()).toContain('Bản dịch của câu.');
    expect(text()).toContain('/ipa/');
    expect(document.querySelector('del')?.textContent).toBe('was');
    expect(text()).not.toContain(player.covered);
    expect(document.activeElement).toBe(button(t.next));
    await click(t.next);
    expect(text()).toContain('Câu 2 trên 3');
    expect(text()).toContain(player.covered);
    expect(document.querySelector('video')!.currentTime).toBeCloseTo(3.35);
    expect(at()).toBe(0);
});

it('asks before it counts empty words as wrong', async () => {
    await open();
    await focus(0);
    await type('the ');
    await press('Enter');
    expect(save).not.toHaveBeenCalled();
    expect(text()).toContain('Còn 3 từ trống');
    await click(t.blankCancel);
    expect(values()[0]).toBe('the');
    await press('Enter');
    const [, confirm] = [
        ...document.querySelectorAll<HTMLElement>('[role=alertdialog] button'),
    ];
    await click(confirm);
    expect(save.mock.calls[0][2].words).toEqual(['the', '', '', '']);
    expect(text()).toContain(t.empty);
});

it('puts a pasted sentence in its boxes', async () => {
    await open();
    await focus(1);
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(paste, {
        clipboardData: { getData: () => 'The train\nis late.' },
    });
    await act(async () => void box().dispatchEvent(paste));
    expect(paste.defaultPrevented).toBe(true);
    expect(values()).toEqual(['The', 'train', 'is', 'late.']);
    expect(at()).toBe(3);
});

it('waits for a Vietnamese input method to finish', async () => {
    await open();
    await focus(0);
    const compose = (value: string) =>
        act(async () => {
            Object.getOwnPropertyDescriptor(
                HTMLInputElement.prototype,
                'value',
            )!.set!.call(boxes()[0], value);
            boxes()[0].dispatchEvent(
                new InputEvent('input', {
                    bubbles: true,
                    data: value,
                    isComposing: true,
                }),
            );
        });
    await compose('thê');
    await press('Enter', { isComposing: true });
    expect(text()).not.toContain('từ trống');
    await compose('thê ');
    expect(at()).toBe(0);
    expect(values()[0]).toBe('thê ');
    await act(
        async () =>
            void boxes()[0].dispatchEvent(
                new CompositionEvent('compositionend', { bubbles: true }),
            ),
    );
    expect(values()[0]).toBe('thê');
    expect(at()).toBe(1);
    // Accents do not matter, here and on the server.
    expect(statuses()[0]).toBe('CORRECT');
});

it('gives words by difficulty and remembers the choice', async () => {
    await open();
    await click(t.EASY);
    expect(boxes()).toHaveLength(2);
    expect(statuses()).toEqual([undefined, 'GIVEN', undefined, 'GIVEN']);
    await focus(0);
    await type('the is');
    expect(values()).toEqual(['the', 'is']);
    await press('Enter');
    expect(save.mock.calls[0][2]).toEqual({
        difficulty: 'EASY',
        revealed: [],
        words: ['the', '', 'is', ''],
    });
    expect(text()).toContain('Đúng 2/2 từ');
    expect(localStorage.getItem('bandup.dictation-difficulty')).toContain(
        'EASY',
    );
});

it('shows one word at a time and tells the server', async () => {
    await open();
    await focus(0);
    await type('the ');
    await press('Enter', { ctrlKey: true });
    expect(statuses().slice(0, 2)).toEqual(['CORRECT', 'REVEALED']);
    expect(text()).toContain('train');
    // The box is gone, so the next one has the focus.
    expect(at()).toBe(1);
    await type('is late');
    await press('Enter');
    expect(save.mock.calls[0][2]).toMatchObject({
        revealed: [1],
        words: ['the', '', 'is', 'late'],
    });
    expect(text()).toContain('Đúng 3/4 từ');
});

it('plays again with Shift + Enter without leaving the word', async () => {
    const play = vi.mocked(HTMLMediaElement.prototype.play);
    await open();
    await focus(0);
    await type('the');
    expect((await press('Enter', { shiftKey: true })).defaultPrevented).toBe(
        true,
    );
    expect(play).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    expect(at()).toBe(0);
});

it('keeps what was typed when the connection is lost, and saves it the next time', async () => {
    save.mockRejectedValueOnce(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    window.dispatchEvent(new Event('offline'));
    await focus(0);
    await type('the train is late');
    await press('Enter');
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    expect(values()).toEqual(['the', 'train', 'is', 'late']);
    window.dispatchEvent(new Event('online'));
    await press('Enter');
    expect(text()).not.toContain(messages.errors.NETWORK_ERROR);
    expect(text()).toContain('Đúng 4/4 từ');
});

it('sends again once when only the token was old', async () => {
    save.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN'));
    await open();
    await focus(0);
    await type('the train is late');
    await press('Enter');
    expect(save).toHaveBeenCalledTimes(2);
    expect(text()).toContain('Đúng 4/4 từ');
});

it('tries again when a sentence did not open', async () => {
    openSentence.mockRejectedValueOnce(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    await click(messages.content.retry);
    expect(boxes()).toHaveLength(4);
});

it('writes a sentence again, or keeps the result it had', async () => {
    getClip.mockResolvedValue(detail([0, 1, 2]));
    await open();
    expect(text()).toContain(t.allDone);
    expect(text()).toContain('Lần gần nhất: 75%');
    expect(text()).toContain('Cao nhất: 100%');
    await click(t.redo);
    expect(values()).toEqual(['', '', '', '']);
    expect(text()).toContain(player.covered);
    await click(messages.content.cancel);
    expect(text()).toContain('Lần gần nhất: 75%');
});

it('comes back to skipped sentences, then leads to the other clips', async () => {
    history.replaceState(null, '', '/listening/c-2?exam=ALL&test=t-1');
    getClip.mockResolvedValue(detail([1]));
    await open();
    const row = (i: number) =>
        document.querySelectorAll<HTMLElement>('ol button')[i];
    await click(row(2));
    expect(boxes()).toHaveLength(5);
    await focus(0);
    await type("it's a well-known cafe");
    expect(values()).toEqual(["it's", 'a', 'well', 'known', 'cafe']);
    await press('Enter');
    await click(t.next);
    expect(text()).toContain('Câu 1 trên 3');
    await focus(0);
    await type('the train is late');
    await press('Enter');
    expect(text()).toContain(t.allDone);
    await click(row(2));
    expect(button(t.others)?.getAttribute('href')).toBe(
        '/listening?exam=ALL&test=t-1',
    );
    expect(button(t.back)?.getAttribute('href')).toBe(
        '/listening?exam=ALL&test=t-1',
    );
});

it('plays whole files when nobody could time the sentences', async () => {
    const untimed = detail(
        [],
        {
            mediaUrls: ['/1.mp3', '/2.mp3'],
            burnedInCaptions: false,
            sourceName: null,
            sourceUrl: null,
        },
        {
            timed: false,
            mediaKind: 'AUDIO',
            source: 'VSTEP',
            testTitle: 'Ga tàu buổi sáng',
            partCode: 'LISTENING_PART_1',
            title: null,
        },
    );
    untimed.sentences = untimed.sentences.map((one) => ({
        ...one,
        startMs: null,
        endMs: null,
    }));
    getClip.mockResolvedValue(untimed);
    await open();
    expect(document.querySelectorAll('audio')).toHaveLength(2);
    expect(button(player.replay)).toBeUndefined();
    expect(document.querySelector('h1')!.textContent).toContain(
        'Ga tàu buổi sáng',
    );
    expect(text()).toContain(`${t.title} · VSTEP · Phần 1`);
    await focus(0);
    expect((await press('Enter', { shiftKey: true })).defaultPrevented).toBe(
        false,
    );
    await type('the train is late');
    await press('Enter');
    await click(t.next);
    expect(text()).toContain('Câu 2 trên 3');
});

it('keeps this visit when a clip is asked for again for its links', async () => {
    await open();
    await focus(0);
    await type('the train is late');
    await press('Enter');
    const video = document.querySelector('video')!;
    getClip.mockResolvedValue(detail([], { mediaUrls: ['/2.mp4'] }));
    await act(async () => void video.dispatchEvent(new Event('error')));
    await settle();
    expect(document.querySelector('video')).toBe(video);
    expect(video.getAttribute('src')).toBe('/2.mp4');
    expect(text()).toContain('Đúng 4/4 từ');
});

it('leaves a way back when the clip was taken down', async () => {
    getClip.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await open();
    expect(text()).toContain(messages.status.notFoundTitle);
    expect(button(t.back)?.getAttribute('href')).toBe('/listening');
});

it('covers a whole video until every sentence is done', async () => {
    getClip.mockResolvedValue(detail([0, 1], {}, { timed: false }));
    await open();
    await click(document.querySelector<HTMLElement>('ol button')!);
    expect(text()).toContain('Lần gần nhất: 75%');
    expect(text()).toContain(player.covered);
    getClip.mockResolvedValue(detail([0, 1, 2], {}, { timed: false }));
    await screen.render(null);
    await open();
    expect(text()).not.toContain(player.covered);
});

/** What a click beside every button leaves behind. */
const blur = () =>
    act(async () => (document.activeElement as HTMLElement).blur());

it('goes on with Enter after a click elsewhere, and to the other clips at the end', async () => {
    getClip.mockResolvedValue(detail([0, 1, 2]));
    await open();
    await blur();
    await press('Enter', { repeat: true });
    expect(text()).toContain('Câu 1 trên 3');
    await press('Enter');
    expect(text()).toContain('Câu 2 trên 3');
    await blur();
    await press('Enter');
    expect(text()).toContain('Câu 3 trên 3');
    await blur();
    const followed = vi.fn((event: Event) => event.preventDefault());
    button(t.others)!.addEventListener('click', followed);
    await press('Enter');
    expect(followed).toHaveBeenCalledTimes(1);
});

it('leaves Enter to the button that has the focus', async () => {
    getClip.mockResolvedValue(detail([0, 1, 2]));
    await open();
    await act(async () => button(t.redo)!.focus());
    expect((await press('Enter')).defaultPrevented).toBe(false);
    expect(text()).toContain('Câu 1 trên 3');
});

it('changes sentence with Alt and the arrows, and keeps what was typed', async () => {
    await open();
    await press('ArrowUp', { altKey: true });
    expect(text()).toContain('Câu 1 trên 3');
    await focus(0);
    await type('the');
    expect((await press('ArrowDown', { altKey: true })).defaultPrevented).toBe(
        true,
    );
    expect(text()).toContain('Câu 2 trên 3');
    expect(at()).toBe(0);
    await press('ArrowDown', { altKey: true });
    await press('ArrowDown', { altKey: true });
    expect(text()).toContain('Câu 3 trên 3');
    await press('ArrowUp', { altKey: true });
    await press('ArrowUp', { altKey: true });
    expect(values()[0]).toBe('the');
});

it('plays and pauses with Escape without leaving the word', async () => {
    const play = vi.mocked(HTMLMediaElement.prototype.play);
    const pause = vi.mocked(HTMLMediaElement.prototype.pause);
    await open();
    await focus(0);
    await press('Escape', { isComposing: true });
    expect(play).not.toHaveBeenCalled();
    await press('Escape');
    expect(play).toHaveBeenCalledTimes(1);
    pause.mockClear();
    await press('Escape');
    expect(pause).toHaveBeenCalledTimes(1);
    expect(at()).toBe(0);
});

it('writes a sentence again with R, but Ctrl + R loads the page', async () => {
    getClip.mockResolvedValue(detail([0, 1, 2]));
    await open();
    expect((await press('r', { ctrlKey: true })).defaultPrevented).toBe(false);
    expect(boxes()).toHaveLength(0);
    // Else the letter would land in the first box.
    expect((await press('r')).defaultPrevented).toBe(true);
    expect(values()).toEqual(['', '', '', '']);
    expect(at()).toBe(0);
});

it('shows the keys with ?, and gives the focus back', async () => {
    const play = vi.mocked(HTMLMediaElement.prototype.play);
    getClip.mockResolvedValue(detail([0, 1, 2]));
    await open();
    await act(async () => button(t.next)!.focus());
    await press('?', { shiftKey: true });
    const dialog = document.querySelector('[role=dialog]')!;
    expect(dialog.textContent).toContain(shortcuts.redo);
    // Nothing on the page behind it moves.
    await press('ArrowDown', { altKey: true });
    await press('Escape');
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(text()).toContain('Câu 1 trên 3');
    expect(play).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button(t.next));
});
