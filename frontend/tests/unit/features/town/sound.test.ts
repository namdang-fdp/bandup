// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { moodNames } from '@/features/town/engine/sky';
import { createSound } from '@/features/town/engine/sound';

class Param {
    constructor(public value = 0) {}
    setValueAtTime() {}
    linearRampToValueAtTime() {}
    exponentialRampToValueAtTime() {}
    cancelScheduledValues() {}
    setTargetAtTime(value: number) {
        this.value = value;
    }
}

/** Stands in for every audio node: remembers how it was made and where it leads. */
class Node {
    gain: Param;
    frequency: Param;
    to?: Node;
    start = vi.fn();
    stop = vi.fn();
    constructor(
        readonly context: Context,
        options: { gain?: number; frequency?: number; loop?: boolean } = {},
    ) {
        this.gain = new Param(options.gain ?? 1);
        this.frequency = new Param(options.frequency);
        context.nodes.push(this);
        if (options.loop) context.loops++;
    }
    connect(to: unknown) {
        if (to === this.context.destination) this.context.output = this;
        if (to instanceof Node) this.to = to;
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

/** How much of a node reaches the speakers. */
const level = (node: Node): number =>
    node.gain.value *
    (node.to ? level(node.to) : Number(node === node.context.output));

const at = (context: Context, pitch: number) =>
    context.nodes.filter(({ frequency }) => frequency.value === pitch);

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
    sound.setMood('night');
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
    const before = context.nodes.length;
    vi.advanceTimersByTime(20_000);
    expect(context.nodes.length).toBeGreaterThan(before);
    expect(at(context, 4300)).toHaveLength(0);
    sound.setMood('night');
    vi.advanceTimersByTime(20_000);
    expect(at(context, 4300).length).toBeGreaterThan(0);
});

it('has a rare sound for each mood, and only there', () => {
    const rare = { rooster: 480, bell: 2100, gecko: 950 };
    const heard = moodNames.map((mood) => {
        sound.stop();
        sound.setMood(mood);
        sound.start();
        vi.advanceTimersByTime(60_000);
        const context = Context.all.at(-1)!;
        return Object.entries(rare)
            .filter(([, pitch]) => at(context, pitch).length)
            .map(([name]) => name);
    });
    expect(heard).toEqual([['rooster'], [], ['bell'], ['gecko']]);
});

it('has cicadas at noon only', () => {
    sound.start();
    const [cicadas] = at(Context.all[0], 5200);
    const loud = moodNames.map((mood) => {
        sound.setMood(mood);
        return level(cicadas) > 0;
    });
    expect(loud).toEqual([false, true, false, false]);
});

it('starts with the mood and the mute set before the first gesture', () => {
    sound.setMood('noon');
    sound.toggleMute();
    sound.start();
    const [context] = Context.all;
    const [cicadas] = at(context, 5200);
    expect(level(cicadas)).toBe(0);
    sound.toggleMute();
    expect(level(cicadas)).toBeGreaterThan(0);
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
    const timers = vi.getTimerCount();
    sound.stop();
    expect(vi.getTimerCount()).toBe(0);
    sound.start();
    expect(Context.all.map(({ state }) => state)).toEqual([
        'closed',
        'running',
    ]);
    const [first, second] = Context.all;
    expect(second.loops).toBe(first.loops);
    expect(vi.getTimerCount()).toBe(timers);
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
