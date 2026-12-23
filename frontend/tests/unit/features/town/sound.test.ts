// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSound } from '@/features/town/engine/sound';

class Param {
    constructor(public value = 0) {}
    setValueAtTime() {}
    linearRampToValueAtTime() {}
    exponentialRampToValueAtTime() {}
}

/** Stands in for every audio node: remembers how it was made and where it leads. */
class Node {
    gain: Param;
    frequency: Param;
    start = vi.fn();
    stop = vi.fn();
    constructor(
        readonly context: Context,
        options: { gain?: number; frequency?: number; loop?: boolean } = {},
    ) {
        this.gain = new Param(options.gain);
        this.frequency = new Param(options.frequency);
        context.nodes.push(this);
        if (options.loop) context.loops++;
    }
    connect(to: unknown) {
        if (to === this.context.destination) this.context.output = this;
        return to;
    }
}

class Context {
    static all: Context[] = [];
    state = 'running';
    currentTime = 0;
    sampleRate = 100;
    destination = {};
    nodes: Node[] = [];
    loops = 0;
    output?: Node;
    constructor() {
        Context.all.push(this);
    }
    createBuffer = () => ({ getChannelData: () => new Float32Array(200) });
    suspend = vi.fn(async () => void (this.state = 'suspended'));
    resume = vi.fn(async () => void (this.state = 'running'));
    close = vi.fn(async () => void (this.state = 'closed'));
}

let hidden = false;
let sound: ReturnType<typeof createSound>;

function tab(hide: boolean) {
    hidden = hide;
    document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
    vi.useFakeTimers();
    Context.all = [];
    hidden = false;
    Object.defineProperty(document, 'hidden', {
        configurable: true,
        get: () => hidden,
    });
    vi.stubGlobal('AudioContext', Context);
    for (const name of [
        'GainNode',
        'OscillatorNode',
        'BiquadFilterNode',
        'AudioBufferSourceNode',
    ])
        vi.stubGlobal(name, Node);
    sound = createSound();
});

afterEach(() => {
    sound.stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('stays silent until the first gesture', () => {
    sound.footstep(true, false);
    sound.note(0);
    sound.setNight(true);
    sound.stop();
    expect(Context.all).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
});

it('makes a sound for a footstep', () => {
    sound.start();
    const [context] = Context.all;
    const before = context.nodes.length;
    sound.footstep(true, false);
    expect(context.nodes.length).toBeGreaterThan(before);
});

it('climbs with every square of the hopscotch', () => {
    sound.start();
    const [context] = Context.all;
    const heard = [0, 1, 2, 3, 4, 5].map((i) => {
        const before = context.nodes.length;
        sound.note(i);
        return context.nodes[before].frequency.value;
    });
    expect(heard).toEqual([...heard].sort((a, b) => a - b));
    expect(new Set(heard).size).toBe(6);
});

it('has birds by day and crickets by night', () => {
    sound.start();
    const [context] = Context.all;
    const crickets = () =>
        context.nodes.filter(({ frequency }) => frequency.value === 4300);
    const before = context.nodes.length;
    vi.advanceTimersByTime(20_000);
    expect(context.nodes.length).toBeGreaterThan(before);
    expect(crickets()).toHaveLength(0);
    sound.setNight(true);
    vi.advanceTimersByTime(20_000);
    expect(crickets().length).toBeGreaterThan(0);
});

it('closes everything on stop', () => {
    sound.start();
    const [context] = Context.all;
    sound.stop();
    expect(context.close).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    tab(true);
    tab(false);
    expect(context.suspend).not.toHaveBeenCalled();
    expect(context.resume).not.toHaveBeenCalled();
    const { length } = context.nodes;
    sound.footstep(true, false);
    expect(context.nodes).toHaveLength(length);
});

it('plays one layer after leaving and coming back', () => {
    sound.start();
    sound.start();
    sound.stop();
    sound.start();
    expect(Context.all.map(({ state }) => state)).toEqual([
        'closed',
        'running',
    ]);
    expect(Context.all.map(({ loops }) => loops)).toEqual([1, 1]);
    expect(vi.getTimerCount()).toBe(1);
});

it('pauses in a hidden tab and resumes', () => {
    sound.start();
    const [context] = Context.all;
    tab(true);
    expect(context.state).toBe('suspended');
    const { length } = context.nodes;
    vi.advanceTimersByTime(60_000);
    expect(context.nodes).toHaveLength(length);
    tab(false);
    expect(context.state).toBe('running');
});

it('stays muted after coming back from a hidden tab', () => {
    sound.start();
    const [context] = Context.all;
    expect(context.output?.gain.value).toBeGreaterThan(0);
    expect(sound.toggleMute()).toBe(true);
    tab(true);
    tab(false);
    expect(context.output?.gain.value).toBe(0);
    expect(sound.toggleMute()).toBe(false);
    expect(context.output?.gain.value).toBeGreaterThan(0);
});

it('can be muted before it starts', () => {
    sound.toggleMute();
    sound.start();
    expect(Context.all[0].output?.gain.value).toBe(0);
});
