// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/listening';
import { Dictation } from '@/features/practice/components/dictation';
import { useRecorder } from '@/features/practice/hooks/use-recorder';
import { useDifficulty } from '@/features/practice/hooks/use-listening';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/listening');
vi.mock('@/features/practice/hooks/use-recorder');

const t = messages.practice.shadowing;
const written = messages.practice.dictation;
const player = messages.practice.player;
const screen = setup();
const getClip = vi.mocked(api.getClip);
const scoreSpeech = vi.mocked(api.scoreSpeech);

const said = ['Bob means it.', 'Wait here.', 'Go home.'];
type Clip = api.ClipDetail;
type Result = api.SpokenSentence;
const progress = { lastScore: 71, bestScore: 88, tries: 2, practisedAt: '' };
const detail = (
    spoken: number[] = [],
    changes: Partial<Clip> = {},
    timed = true,
): Clip => ({
    clip: {
        id: 'c-2',
        source: 'LESSON',
        title: 'A Clean Slate',
        testTitle: null,
        partCode: null,
        topic: 'IDIOM',
        level: 'B1',
        mediaKind: 'VIDEO',
        posterUrl: null,
        // Too long to draw the sound of the model.
        durationMs: 900_000,
        timed,
        sentenceCount: 3,
        dictationDone: 0,
        shadowingDone: spoken.length,
        lastPractisedAt: null,
    },
    mediaUrls: ['/1.mp4'],
    burnedInCaptions: true,
    sourceName: null,
    sourceUrl: null,
    speechScoring: true,
    sentences: said.map((sentence, index) => ({
        index,
        startMs: timed ? index * 3000 + 500 : null,
        endMs: timed ? index * 3000 + 2500 : null,
        wordCount: sentence.split(' ').length,
        text: spoken.includes(index) ? sentence : null,
        dictation: null,
        shadowing: spoken.includes(index) ? progress : null,
    })),
    ...changes,
});
const good: Result = {
    heard: true,
    score: 86,
    bestScore: 91,
    accuracy: 84,
    fluency: 88,
    prosody: null,
    completeness: 100,
    soundToFix: { wordIndex: 1, phonemeIndex: 1 },
    words: [
        {
            index: 0,
            text: 'Bob',
            status: 'CORRECT',
            score: 96,
            startMs: 100,
            endMs: 400,
            phonemes: [],
        },
        {
            index: 1,
            text: 'means',
            status: 'MISPRONOUNCED',
            score: 60,
            startMs: 1000,
            endMs: 1500,
            phonemes: [
                { ipa: 'm', score: 90, heard: null },
                { ipa: 'i', score: 9, heard: 'ɪ' },
                { ipa: 'n', score: 90, heard: null },
            ],
        },
        {
            index: 2,
            text: 'it.',
            status: 'OMITTED',
            score: null,
            startMs: null,
            endMs: null,
            phonemes: [],
        },
    ],
};
const silence: Result = {
    heard: false,
    score: null,
    bestScore: null,
    accuracy: null,
    fluency: null,
    prosody: null,
    completeness: null,
    soundToFix: null,
    words: [],
};

const recorder = {
    phase: 'idle' as ReturnType<typeof useRecorder>['phase'],
    levels: [] as number[],
    problem: undefined as ReturnType<typeof useRecorder>['problem'],
    start: vi.fn<ReturnType<typeof useRecorder>['start']>(),
    stop: vi.fn(),
    cancel: vi.fn(),
};
let count = 0;
/** Presses the microphone and says something. */
async function speak(voice = true) {
    await click(button(t.again) ? t.again : t.speak);
    const wav = new Blob([String(++count)]);
    await act(async () =>
        recorder.start.mock.lastCall![0]({
            wav,
            url: `blob:${count}`,
            levels: [0, 1],
            voice,
        }),
    );
    await settle();
    return wav;
}
const open = (address = '/listening/c-2?mode=shadowing') => {
    history.replaceState(null, '', address);
    return screen.render(<Dictation clipId="c-2" />);
};
const marks = () =>
    [...document.querySelectorAll<HTMLElement>('[data-mark]')].map(
        (one) => one.dataset.mark,
    );
const own = () => document.querySelector('audio')!;

beforeEach(() => {
    vi.resetAllMocks();
    Object.assign(recorder, { phase: 'idle', levels: [], problem: undefined });
    vi.mocked(useRecorder).mockReturnValue(recorder);
    useDifficulty.setState({ difficulty: 'HARD' });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
    getClip.mockResolvedValue(detail());
    vi.mocked(api.openSentence).mockImplementation(async (_clip, index) => ({
        index,
        text: said[index],
        translation: 'Bản dịch của câu.',
        words: said[index]
            .split(' ')
            .map((word) => ({ text: word, ipa: 'ipa' })),
        givenOnEasy: [],
        givenOnMedium: [],
    }));
    scoreSpeech.mockResolvedValue(good);
});
afterEach(() => vi.useRealTimers());

it('stays with the way to practise that was chosen in the library', async () => {
    await open('/listening/c-2?level=B1&mode=shadowing');
    expect(document.querySelector('header')!.textContent).toContain(t.title);
    expect(text()).not.toContain(written.title);
    expect(document.querySelector('main input')).toBeNull();
    // Who reads the sentence may see it in the picture.
    expect(text()).not.toContain(player.covered);
    // The list is found again without the mode, which it does not know.
    expect(button(written.back)?.getAttribute('href')).toBe(
        '/listening?level=B1',
    );
});

it('opens at the first sentence that was not repeated', async () => {
    getClip.mockResolvedValue(detail([0]));
    await open();
    expect(text()).toContain('Câu 2 trên 3');
    expect(
        document
            .querySelector('[role=progressbar]')
            ?.getAttribute('aria-label'),
    ).toBe('Đã nói 1 trên 3 câu');
    await click(document.querySelector<HTMLElement>('ol button')!);
    expect(text()).toContain('Lần gần nhất: 71 (ước tính)');
    expect(text()).toContain('Cao nhất: 88 (ước tính)');
});

it('scores a recording: words, one sound to fix, and an estimate', async () => {
    await open();
    const wav = await speak();
    expect(scoreSpeech.mock.calls).toEqual([['c-2', 0, wav]]);
    expect(marks()).toEqual(['GOOD', 'MISPRONOUNCED', 'OMITTED']);
    expect(text()).toContain(t.marks.MISPRONOUNCED);
    expect(text()).toContain(t.marks.OMITTED);
    expect(text()).toContain('Điểm ước tính: 86 trên 100');
    expect(text()).toContain('Cao nhất: 91 (ước tính)');
    expect(text()).toContain('bạn đọc /ɪ/, cần /iː/');
    expect(text()).toContain(t.tips.longI);
    // Azure had no opinion on it.
    expect(text()).not.toContain(t.prosody);
    expect(document.querySelector('ol')!.textContent).toContain('86');
    expect(text()).not.toContain('86%');
});

it('plays one word of the recording, or all of it', async () => {
    await open();
    await speak();
    Object.defineProperty(own(), 'currentTime', { writable: true, value: 0 });
    await click(document.querySelector<HTMLElement>('[data-mark]')!);
    // Not the silence before, which belongs to the first word.
    expect(own().currentTime).toBe(0);
    await click(t.playWord);
    expect(own().currentTime).toBeCloseTo(0.85);
    await click(`${messages.practice.audio.pause}: ${t.mine}`);
    await click(t.playMine);
    expect(own().currentTime).toBe(0);
});

it('never plays while it records, nor two things at once', async () => {
    const pause = vi.mocked(HTMLMediaElement.prototype.pause);
    await open();
    await speak();
    const video = document.querySelector('video')!;
    const paused = () => pause.mock.contexts.splice(0);
    paused();
    await act(async () => void video.dispatchEvent(new Event('play')));
    expect(paused()).toEqual([own()]);
    await click(t.again);
    expect(paused()).toEqual(expect.arrayContaining([video, own()]));

    recorder.phase = 'recording';
    await screen.render(<Dictation clipId="c-2" />);
    expect(video.closest('[inert]')).not.toBeNull();
    paused();
    await act(async () => void video.dispatchEvent(new Event('play')));
    expect(paused()).toContain(video);
    const play = vi.mocked(HTMLMediaElement.prototype.play);
    play.mockClear();
    window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }),
    );
    expect(play).not.toHaveBeenCalled();
    await click(
        [...document.querySelectorAll<HTMLElement>('main button')].find((one) =>
            // The label before it is still fading out.
            one.textContent!.startsWith(t.stop),
        )!,
    );
    expect(recorder.stop).toHaveBeenCalled();
});

it('turns the microphone off for another sentence', async () => {
    await open();
    await click(written.next);
    expect(recorder.cancel).toHaveBeenCalledTimes(1);
});

it('keeps the recording when scoring is busy, and scores the same one later', async () => {
    scoreSpeech.mockRejectedValueOnce(new ApiError(503, 'SPEECH_BUSY'));
    await open();
    const wav = await speak();
    expect(scoreSpeech).toHaveBeenCalledTimes(1);
    expect(text()).toContain(t.busy);
    expect(button(t.playMine)).toBeDefined();
    await click(t.score);
    expect(scoreSpeech.mock.calls[1]).toEqual(['c-2', 0, wav]);
    expect(text()).not.toContain(t.busy);
    expect(marks()).toHaveLength(3);
});

it('keeps the recording when the connection is lost', async () => {
    scoreSpeech.mockRejectedValueOnce(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    await speak();
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    await click(t.score);
    expect(text()).toContain('Điểm ước tính: 86');
});

it('gives a late score to the sentence it belongs to', async () => {
    let answer: (result: Result) => void = () => {};
    scoreSpeech.mockReturnValue(new Promise((yes) => (answer = yes)));
    await open();
    await speak();
    expect(text()).toContain(t.scoring);
    await click(written.next);
    await act(async () => answer(good));
    await settle();
    expect(text()).toContain('Câu 2 trên 3');
    expect(marks()).toEqual([]);
    await click(document.querySelector<HTMLElement>('ol button')!);
    expect(marks()).toHaveLength(3);
});

it('says that nothing was heard instead of zero', async () => {
    scoreSpeech.mockResolvedValue(silence);
    await open();
    await speak();
    expect(text()).toContain(t.unheard);
    expect(text()).not.toContain(t.estimate + '0');
    expect(marks()).toEqual([]);
    expect(button(t.score)).toBeUndefined();
    expect(text()).toContain('Câu 1 trên 3');
});

it('does not spend a turn on silence, unless the learner wants to', async () => {
    await open();
    await speak(false);
    expect(scoreSpeech).not.toHaveBeenCalled();
    expect(text()).toContain(t.silent);
    await click(t.score);
    expect(scoreSpeech).toHaveBeenCalledTimes(1);
});

it('sends nothing while scoring is off', async () => {
    getClip.mockResolvedValue(detail([], { speechScoring: false }));
    await open();
    expect(text()).toContain(t.off);
    await speak();
    expect(scoreSpeech).not.toHaveBeenCalled();
    expect(button(t.score)).toBeUndefined();
    expect(button(t.playMine)).toBeDefined();
    // Having said it is all there is to reach.
    await click(written.next);
    await speak();
    await click(written.next);
    await speak();
    expect(text()).toContain(t.allDone);
});

it('sends nothing more after scoring was turned off meanwhile', async () => {
    scoreSpeech.mockRejectedValue(new ApiError(503, 'SPEECH_OFF'));
    await open();
    await speak();
    expect(text()).toContain(t.off);
    await speak();
    expect(scoreSpeech).toHaveBeenCalledTimes(1);
});

it('sends nothing until there are turns again', async () => {
    await open();
    vi.useFakeTimers({ now: new Date('2026-12-25T10:00:00') });
    scoreSpeech.mockRejectedValueOnce(
        new ApiError(429, 'RATE_LIMITED', undefined, 3600),
    );
    await speak();
    expect(text()).toContain('chấm lại được lúc 11:00');
    const wav = await speak();
    expect(scoreSpeech).toHaveBeenCalledTimes(1);
    expect(button(t.score)).toBeUndefined();
    await act(() => vi.advanceTimersByTimeAsync(3_600_000));
    await click(t.score);
    expect(scoreSpeech.mock.calls[1]).toEqual(['c-2', 0, wav]);
});

it('explains a microphone that is blocked, and still plays the model', async () => {
    recorder.problem = 'denied';
    await open();
    expect(text()).toContain(t.mic.denied);
    const play = vi.mocked(HTMLMediaElement.prototype.play);
    await click(player.replay);
    expect(play).toHaveBeenCalled();
});

it('records and scores without marks for the sentences', async () => {
    getClip.mockResolvedValue(detail([], {}, false));
    await open();
    expect(button(messages.practice.audio.back)).toBeDefined();
    await speak();
    expect(marks()).toHaveLength(3);
    expect(button(t.playModel)).toBeUndefined();
    expect(text()).not.toContain(player.covered);
});

it('forgets the recordings when the learner leaves', async () => {
    await open();
    await speak();
    await screen.render(null);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(`blob:${count}`);
});

it('speaks and stops with R, and changes sentence only while it does not record', async () => {
    const press = async (key: string, init: KeyboardEventInit = {}) => {
        await act(
            async () =>
                void document.body.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key,
                        bubbles: true,
                        cancelable: true,
                        ...init,
                    }),
                ),
        );
        await settle();
    };
    await open();
    await press('ArrowDown', { altKey: true });
    expect(text()).toContain('Câu 2 trên 3');
    await press('r');
    expect(recorder.start).toHaveBeenCalledTimes(1);

    recorder.phase = 'recording';
    await screen.render(<Dictation clipId="c-2" />);
    await press('ArrowDown', { altKey: true });
    expect(text()).toContain('Câu 2 trên 3');
    await press('r');
    expect(recorder.stop).toHaveBeenCalledTimes(1);
});
