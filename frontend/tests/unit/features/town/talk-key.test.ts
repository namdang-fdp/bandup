import { expect, it } from 'vitest';
import { createTalkKey, type Talking } from '@/features/town/engine/talk-key';

function key() {
    const log: Talking[] = [];
    return { log, key: createTalkKey((talking) => log.push(talking)) };
}

it('talks while the key is held', () => {
    const { log, key: v } = key();
    v.press(0);
    v.release();
    v.press(1000);
    v.release();
    expect(log).toEqual(['held', 'no', 'held', 'no']);
});

it('stays open after two quick presses, until the next one', () => {
    const { log, key: v } = key();
    v.press(0);
    v.release();
    v.press(200);
    v.release();
    expect(log.at(-1)).toBe('open');
    v.press(400);
    v.release();
    expect(log.at(-1)).toBe('no');
    // Not the second of two: the last one was for closing.
    v.press(500);
    v.release();
    expect(log.at(-1)).toBe('no');
});

it('opens and closes with the button', () => {
    const { log, key: v } = key();
    v.toggle();
    v.toggle();
    v.stop();
    expect(log).toEqual(['open', 'no']);
});
