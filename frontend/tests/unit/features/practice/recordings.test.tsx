// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/mock-exams';
import { Recordings } from '@/features/practice/components/mock-exam/recordings';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';
import { inSeconds, played, recording } from './exam-fixtures';

vi.mock('@/features/practice/api/mock-exams');

const t = messages.mockExam.audio;
const screen = setup();
const start = vi.mocked(api.playRecording);
const renew = vi.fn();
const onOpenPart = vi.fn();
let play: ReturnType<typeof vi.spyOn>;
const sound = () => document.querySelector('audio')!;
const fire = (type: string) =>
    act(async () => void sound().dispatchEvent(new Event(type)));
/** What a browser does with a new link. */
const load = async (duration = 600) => {
    Object.defineProperty(sound(), 'duration', {
        configurable: true,
        value: duration,
    });
    await fire('loadedmetadata');
    await fire('playing');
    await settle();
};
const open = async (
    recordings: api.Recording[],
    { clicked = true, openPart = 's-LISTENING_PART_1' } = {},
) => {
    vi.stubGlobal('navigator', {
        ...navigator,
        userActivation: { hasBeenActive: clicked },
    });
    await screen.render(
        <Recordings
            examId="e-1"
            recordings={recordings}
            partName={() => 'Phần 1'}
            openPart={openPart}
            onOpenPart={onOpenPart}
            renew={renew}
        />,
    );
};

beforeEach(() => {
    vi.resetAllMocks();
    play = vi
        .spyOn(HTMLMediaElement.prototype, 'play')
        .mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
    start.mockImplementation(async (_exam, id) => played(id));
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

it('starts by itself from the first word, without any way to go back', async () => {
    await open([recording('m-1'), recording('m-2')]);
    expect(start.mock.calls).toEqual([['e-1', 'm-1']]);
    await load();
    expect(play).toHaveBeenCalledOnce();
    expect(sound().currentTime).toBe(0);
    expect(text()).toContain('Đang phát: Phần 1');
    expect(sound().controls).toBe(false);
    // The only slider is the volume.
    expect(document.querySelectorAll('[role=slider]')).toHaveLength(1);
    expect(button(t.start) ?? button(t.goOn)).toBeUndefined();
});

it('goes on with the next recording, and says when all were played', async () => {
    await open([recording('m-1'), recording('m-2')]);
    await load();
    await fire('ended');
    await settle();
    expect(start.mock.calls.at(-1)).toEqual(['e-1', 'm-2']);
    await load();
    expect(sound().currentTime).toBe(0);
    await fire('ended');
    expect(start).toHaveBeenCalledTimes(2);
    expect(text()).toContain(t.done);
});

it('goes on where the clock of the server is after a reload', async () => {
    start.mockResolvedValue(played('m-2', inSeconds(-90)));
    await open([
        recording('m-1', inSeconds(-700)),
        recording('m-2', inSeconds(-90)),
    ]);
    expect(start.mock.calls).toEqual([['e-1', 'm-2']]);
    await load();
    expect(sound().currentTime).toBeGreaterThan(89);
    expect(sound().currentTime).toBeLessThan(93);
});

it('skips a recording that ended while nobody was here', async () => {
    start.mockResolvedValueOnce(played('m-1', inSeconds(-700)));
    await open([recording('m-1', inSeconds(-700)), recording('m-2')]);
    await load(600);
    expect(start.mock.calls.map(([, id]) => id)).toEqual(['m-1', 'm-2']);
});

it('waits for a click when the browser wants one', async () => {
    await open([recording('m-1')], { clicked: false });
    expect(start).not.toHaveBeenCalled();
    await click(t.start);
    expect(start).toHaveBeenCalledOnce();
});

it('offers to go on when the browser refuses to play', async () => {
    play.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
    await open([recording('m-1')]);
    Object.defineProperty(sound(), 'duration', {
        configurable: true,
        value: 600,
    });
    await fire('loadedmetadata');
    await settle();
    await click(t.goOn);
    // Nothing was heard yet, so nothing is skipped. And it is not started a second time.
    await load();
    expect(sound().currentTime).toBe(0);
    expect(start).toHaveBeenCalledOnce();
});

it('does not wait when a key of the headset stops it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await open([recording('m-1')]);
    await load();
    sound().currentTime = 100;
    await fire('pause');
    vi.setSystemTime(Date.now() + 20_000);
    await click(t.goOn);
    await load();
    expect(sound().currentTime).toBe(120);
});

it('follows another tab that is further', async () => {
    start.mockRejectedValueOnce(new ApiError(409, 'AUDIO_PASSED'));
    renew.mockResolvedValue([
        recording('m-1', inSeconds(-700)),
        recording('m-2', inSeconds(-5)),
    ]);
    await open([recording('m-1'), recording('m-2')]);
    expect(start.mock.calls.at(-1)).toEqual(['e-1', 'm-2']);
});

it('tries again by itself after a failure, from the place it had reached', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await open([recording('m-1')]);
    await load();
    sound().currentTime = 42;
    await fire('error');
    expect(text()).toContain(t.broken);
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(start).toHaveBeenCalledTimes(2);
    sound().currentTime = 0;
    await load();
    expect(sound().currentTime).toBe(42);
});

it('leads to the part that is being played', async () => {
    await open([recording('m-1')], { openPart: 's-LISTENING_PART_2' });
    await load();
    await click('Mở Phần 1');
    expect(onOpenPart).toHaveBeenCalledWith('s-LISTENING_PART_1');
});
