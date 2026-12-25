// @vitest-environment jsdom
import { act, useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MediaScreen } from '@/components/exam/media-screen';
import { SentenceControls } from '@/components/exam/sentence-controls';
import {
    spanOf,
    useSentencePlayer,
    type Marks,
} from '@/components/exam/use-sentence-player';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';

const t = { ...messages.practice.audio, ...messages.practice.player };
const { render } = setup();
const marks = (startMs: number | null, endMs: number | null): Marks => ({
    startMs,
    endMs,
});
const three = [marks(1000, 2000), marks(2100, 4000), marks(5000, 6000)];

it('adds a little around a sentence but nothing of its neighbours', () => {
    expect(spanOf(three, 0)).toEqual({ start: 0.85, end: 2.1 });
    expect(spanOf(three, 1)).toEqual({ start: 2, end: 4.25 });
    expect(spanOf(three, 2)).toEqual({ start: 4.85, end: 6.25 });
    expect(spanOf([marks(50, 900)], 0).start).toBe(0);
});

it('plays what is between the neighbours when a sentence has no marks', () => {
    const none = marks(null, null);
    expect(spanOf([three[0], none, none, three[2]], 1)).toEqual({
        start: 2,
        end: 5,
    });
    expect(spanOf([none, three[1]], 0)).toEqual({ start: 0, end: 2.1 });
    expect(spanOf([three[1], none], 1)).toEqual({ start: 4, end: Infinity });
});

/** jsdom has no media, so this keeps what the page asks of it. */
const proto = HTMLMediaElement.prototype;
let frames: FrameRequestCallback[] = [];
beforeEach(() => {
    const paused = (media: HTMLMediaElement, value: boolean) => {
        Object.defineProperty(media, 'paused', { configurable: true, value });
        media.dispatchEvent(new Event(value ? 'pause' : 'play'));
    };
    vi.spyOn(proto, 'play').mockImplementation(async function (
        this: HTMLMediaElement,
    ) {
        paused(this, false);
    });
    vi.spyOn(proto, 'pause').mockImplementation(function (
        this: HTMLMediaElement,
    ) {
        paused(this, true);
    });
    vi.spyOn(proto, 'readyState', 'get').mockReturnValue(4);
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) =>
        frames.push(frame),
    );
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
});
afterEach(() => {
    vi.restoreAllMocks();
});

const media = () => document.querySelector('video')!;
const fire = (type: string) =>
    act(async () => void media().dispatchEvent(new Event(type)));
/** The recording has come this far when the next frame is drawn. */
const reach = (seconds: number) =>
    act(async () => {
        media().currentTime = seconds;
        frames.splice(0).forEach((frame) => frame(0));
    });

const renew = vi.fn();
function Page({ url = '/1.mp4', covered = false }) {
    const [index, setIndex] = useState(0);
    const player = useSentencePlayer({ url, sentences: three, index, renew });
    const go = (next: number) => () => {
        setIndex(next);
        player.play(next);
    };
    return (
        <>
            <MediaScreen {...player.media} kind="VIDEO" covered={covered} />
            <SentenceControls
                player={player}
                onPrevious={index ? go(index - 1) : undefined}
                onNext={index < 2 ? go(index + 1) : undefined}
            />
        </>
    );
}

it('plays one sentence and stops at its end, at any speed', async () => {
    await render(<Page />);
    await fire('loadedmetadata');
    await click('1,25×');
    await click(t.play);
    expect(media().currentTime).toBe(0.85);
    expect(media().playbackRate).toBe(1.25);
    await reach(2.05);
    expect(media().paused).toBe(false);
    await reach(2.11);
    expect(media().paused).toBe(true);
    // Playing again is hearing it again, not running into the next one.
    await click(t.play);
    expect(media().currentTime).toBe(0.85);
    await click('1×');
});

it('goes on from where it was stopped, repeats, and changes sentence', async () => {
    await render(<Page />);
    expect(button(t.previous)).toHaveProperty('disabled', true);
    await click(t.play);
    await reach(1.5);
    await click(t.pause);
    await click(t.play);
    expect(media().currentTime).toBe(1.5);
    await click(t.replay);
    expect(media().currentTime).toBe(0.85);
    await click(t.next);
    expect(media().currentTime).toBe(2);
    await reach(4.2);
    expect(media().paused).toBe(false);
    await reach(4.3);
    expect(media().paused).toBe(true);
    await click(t.next);
    expect(button(t.next)).toHaveProperty('disabled', true);
});

it('gets a new link when the old one stops working and goes on in the sentence', async () => {
    await render(<Page />);
    await click('0,75×');
    await click(t.play);
    await reach(1.4);
    Object.defineProperty(media(), 'error', {
        configurable: true,
        value: { code: 2 },
    });
    await fire('error');
    await fire('pause');
    expect(renew).toHaveBeenCalledTimes(1);
    await render(<Page url="/2.mp4" />);
    // The browser starts over with a new link.
    Object.defineProperty(media(), 'error', {
        configurable: true,
        value: null,
    });
    media().currentTime = 0;
    media().playbackRate = 1;
    await fire('loadedmetadata');
    expect(media().currentTime).toBe(1.4);
    expect(media().playbackRate).toBe(0.75);
    expect(media().paused).toBe(false);
    await reach(2.2);
    expect(media().paused).toBe(true);
    await click('1×');
});

it('covers the words in the picture and gives no controls that would show them', async () => {
    await render(<Page covered />);
    expect(text()).toContain(t.covered);
    expect(media().controls).toBe(false);
    expect(media().hasAttribute('playsinline')).toBe(true);
    await render(<Page />);
    expect(text()).not.toContain(t.covered);
});

it('plays any part of a recording, at a speed of its own', async () => {
    function Whole({ startRate }: { startRate?: number }) {
        const player = useSentencePlayer({
            url: '/1.mp4',
            sentences: [marks(null, null)],
            index: 0,
            renew,
            startRate,
        });
        return (
            <>
                <MediaScreen {...player.media} kind="VIDEO" />
                <button onClick={() => player.play({ start: 1, end: 2 })}>
                    part
                </button>
                <SentenceControls player={player} />
            </>
        );
    }
    await render(<Whole />);
    await click('0,75×');
    await render(null);
    // The speed chosen for another recording does not count here.
    await render(<Whole startRate={1} />);
    await fire('loadedmetadata');
    expect(media().playbackRate).toBe(1);
    await click('part');
    expect(media().currentTime).toBe(1);
    await reach(1.9);
    expect(media().paused).toBe(false);
    await reach(2);
    expect(media().paused).toBe(true);
    // Put back for whoever comes next.
    await click('1×');
});
