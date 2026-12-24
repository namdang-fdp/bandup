// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AudioPlayer } from '@/components/exam/audio-player';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';

const t = messages.practice.audio;
const { render } = setup();

/** jsdom has no media, so this keeps what the page asks of it. */
const media = HTMLMediaElement.prototype;
beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(media, 'play').mockImplementation(async function (
        this: HTMLAudioElement,
    ) {
        Object.defineProperty(this, 'paused', {
            configurable: true,
            value: false,
        });
        this.dispatchEvent(new Event('play'));
    });
    vi.spyOn(media, 'pause').mockImplementation(function (
        this: HTMLAudioElement,
    ) {
        Object.defineProperty(this, 'paused', {
            configurable: true,
            value: true,
        });
        this.dispatchEvent(new Event('pause'));
    });
    vi.spyOn(media, 'duration', 'get').mockReturnValue(160);
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const players = () => [...document.querySelectorAll('audio')];
const fire = (type: string, audio = players()[0]) =>
    act(async () => {
        audio.dispatchEvent(new Event(type));
    });
/** The browser goes back to the start, and says so, whenever it loads a link. */
async function load(audio = players()[0]) {
    const ready = (value: number) =>
        Object.defineProperty(audio, 'readyState', {
            configurable: true,
            value,
        });
    audio.currentTime = 0;
    Object.defineProperty(audio, 'paused', { configurable: true, value: true });
    ready(0);
    await fire('timeupdate', audio);
    ready(1);
    await fire('durationchange', audio);
    await fire('loadedmetadata', audio);
}
async function playTo(seconds: number, audio = players()[0]) {
    audio.currentTime = seconds;
    await fire('timeupdate', audio);
}
const slider = () => document.querySelector<HTMLElement>('[role=slider]')!;

const renew = vi.fn();
beforeEach(() => void renew.mockReset());
const player = (props: Partial<Parameters<typeof AudioPlayer>[0]> = {}) => (
    <AudioPlayer url="/1.mp3" label="Phần 1" renew={renew} {...props} />
);

it('plays, stops, goes back five seconds and changes speed', async () => {
    await render(player());
    await load();
    expect(document.querySelector('[role=group]')!.ariaLabel).toBe('Phần 1');
    await click(t.play);
    expect(players()[0].paused).toBe(false);
    await playTo(12);
    expect(text()).toContain('00:12');
    expect(text()).toContain('02:40');
    await click(t.back);
    expect(players()[0].currentTime).toBe(7);
    await playTo(3);
    await click(t.back);
    expect(players()[0].currentTime).toBe(0);
    await click(t.pause);
    expect(players()[0].paused).toBe(true);
    for (const rate of [0.75, 1.25, 1]) {
        await click(`${rate.toLocaleString('vi')}×`);
        expect(players()[0].playbackRate).toBe(rate);
    }
});

it('moves with the keyboard and says the place in words', async () => {
    await render(player());
    await load();
    await playTo(71);
    await act(async () => {
        slider().focus();
        slider().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
    });
    expect(players()[0].currentTime).toBe(72);
    expect(slider().getAttribute('aria-valuetext')).toBe('1 phút 12 giây');
    expect(slider().getAttribute('aria-label')).toBe(t.position);
});

it('gets a new link when the old one stops working and plays on', async () => {
    await render(player());
    await load();
    await click(`${(1.25).toLocaleString('vi')}×`);
    await click(t.play);
    await playTo(72);
    // Chrome stops the recording itself when its link is refused.
    Object.defineProperty(players()[0], 'error', {
        configurable: true,
        value: { code: 2 },
    });
    await fire('error');
    await fire('pause');
    expect(renew).toHaveBeenCalledTimes(1);
    await render(player({ url: '/2.mp3' }));
    await load();
    expect(players()[0].currentTime).toBe(72);
    expect(players()[0].playbackRate).toBe(1.25);
    expect(players()[0].paused).toBe(false);
    expect(document.querySelector('[role=alert]')).toBeNull();
    await click('1×');
});

it('keeps the place but stays silent when it was stopped', async () => {
    await render(player());
    await load();
    await click(t.play);
    await playTo(30);
    await click(t.pause);
    await fire('error');
    await render(player({ url: '/2.mp3' }));
    await load();
    expect(players()[0].currentTime).toBe(30);
    expect(players()[0].paused).toBe(true);
});

it('says so when the new link fails too, and tries again when asked', async () => {
    await render(player());
    await load();
    await playTo(20);
    await fire('error');
    await render(player({ url: '/2.mp3' }));
    await act(() => vi.advanceTimersByTimeAsync(500));
    await fire('error');
    expect(renew).toHaveBeenCalledTimes(1);
    expect(text()).toContain(t.broken);
    await click(t.retry);
    expect(renew).toHaveBeenCalledTimes(2);
    await render(player({ url: '/3.mp3' }));
    await load();
    expect(text()).not.toContain(t.broken);
    expect(players()[0].currentTime).toBe(20);
});

it('says so when no new link comes', async () => {
    renew.mockRejectedValue(new Error('503'));
    await render(player());
    await fire('error');
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(text()).toContain(t.broken);
});

it('stops the one that was playing', async () => {
    await render(
        <>
            {player()}
            {player({ url: '/b.mp3', label: 'Phần 2' })}
        </>,
    );
    const [first, second] = players();
    const [one, two] = document.querySelectorAll<HTMLElement>(
        `button[aria-label="${t.play}"]`,
    );
    await click(one);
    await click(two);
    expect(first.paused).toBe(true);
    expect(second.paused).toBe(false);
    expect(button(t.play)).toBe(one);
});

it('hands over its place when it leaves, and starts there again', async () => {
    const onLeave = vi.fn();
    await render(player({ onLeave }));
    await load();
    await playTo(40);
    await render(null);
    await settle();
    expect(onLeave).toHaveBeenLastCalledWith(40);
    await render(player({ startAt: 40 }));
    await load();
    expect(players()[0].currentTime).toBe(40);
    expect(players()[0].paused).toBe(true);
    expect(text()).toContain('00:40');
});
