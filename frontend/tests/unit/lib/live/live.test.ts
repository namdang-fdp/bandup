// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { live, useLive } from '@/lib/live/live';

const line = vi.hoisted(() => ({
    opened: 0,
    log: [] as string[],
    options: undefined as
        | {
              onFrame: (frame: object) => void;
              onState: (state: string) => void;
              wasTouched: () => boolean;
          }
        | undefined,
}));
vi.mock('@/lib/live/live-socket', () => ({
    LiveSocket: class {
        constructor(options: never) {
            line.opened++;
            line.options = options;
        }
        start = () => line.log.push('start');
        stop = () => line.log.push('stop');
        join = (topic: string) => line.log.push(`join ${topic}`);
        leave = (topic: string) => line.log.push(`leave ${topic}`);
        send = (frame: object) => line.log.push(JSON.stringify(frame));
    },
}));

beforeEach(() => {
    line.opened = 0;
    line.log = [];
});

it('opens one connection for everybody and closes it after the last', () => {
    const room = live.hold();
    const queue = live.hold();
    expect(line.opened).toBe(1);
    room();
    room();
    expect(line.log).toEqual(['start']);
    queue();
    expect(line.log).toEqual(['start', 'stop']);
    live.send({ type: 'typing' });
    expect(line.log).toHaveLength(2);
    live.hold()();
    expect(line.opened).toBe(2);
});

it('leaves a topic once nobody listens to it any more', () => {
    const page = live.join('queue:1');
    const close = live.hold();
    const bar = live.join('queue:1');
    expect(line.log).toEqual(['join queue:1', 'start']);
    page();
    page();
    expect(line.log).toHaveLength(2);
    bar();
    expect(line.log.at(-1)).toBe('leave queue:1');
    close();
});

it('gives every listener each frame, and the clock of the server to all', () => {
    const close = live.hold();
    const [first, second] = [vi.fn(), vi.fn()];
    const deafen = live.listen(first);
    const deafenToo = live.listen(second);
    const now = new Date(Date.now() + 60_000).toISOString();
    line.options!.onFrame({ type: 'beat', now });
    expect(first).toHaveBeenCalledWith({ type: 'beat', now });
    expect(second).toHaveBeenCalledTimes(1);
    expect(useLive.getState().offset).toBeGreaterThan(59_000);
    deafen();
    line.options!.onFrame({ type: 'queue' });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    deafenToo();
    close();
});

it('knows whether somebody touched the page since the last answer', () => {
    const close = live.hold();
    expect(line.options!.wasTouched()).toBe(true);
    expect(line.options!.wasTouched()).toBe(false);
    window.dispatchEvent(new Event('keydown'));
    expect(line.options!.wasTouched()).toBe(true);
    close();
});
