import { describe, expect, it } from 'vitest';
import {
    soundFrame,
    type ServerMessage,
} from '@/features/speaking/room/protocol';
import { reduce, type RoomState } from '@/features/speaking/room/state';

const card = { title: 'Situation', text: 'x', options: ['a'], ideas: [] };
const sync: ServerMessage = {
    seq: 1,
    type: 'sync',
    mode: 'PRACTICE',
    phase: 'WAITING',
    phaseLeft: null,
    turn: 0,
    left: null,
    seconds: 900,
    held: false,
    parts: [{ number: 1, code: 'SPEAKING_PART_1' }],
    part: null,
};
const say: ServerMessage = {
    seq: 3,
    type: 'say',
    turn: 1,
    take: 1,
    text: 'Hello.',
    seconds: 1,
    audio: null,
    visemes: [],
    words: [],
};
const run = (messages: ServerMessage[], from: RoomState | null = null) =>
    messages.reduce((state, message) => reduce(state, message, 1000), from);

describe('the room', () => {
    it('goes through a turn', () => {
        const part = { number: 1, code: 'SPEAKING_PART_1', left: 180, card };
        let state = run([
            sync,
            { seq: 2, type: 'part', part, left: 900 },
            say,
        ])!;
        expect(state).toMatchObject({
            phase: 'SAYING',
            turn: 1,
            part: { card },
            line: { text: 'Hello.' },
            ends: { session: 901_000, part: 181_000 },
        });
        state = run([{ seq: 4, type: 'prepare', turn: 1, left: 60 }], state)!;
        expect(state.ends.phase).toBe(61_000);
        state = run([{ seq: 5, type: 'listen', turn: 1, left: 40 }], state)!;
        expect(state).toMatchObject({
            phase: 'LISTENING',
            ends: { phase: 41_000 },
        });
        state = run(
            [
                { seq: 6, type: 'heard', turn: 1, text: 'I live' },
                { seq: 7, type: 'silence', turn: 1, left: 3 },
            ],
            state,
        )!;
        expect(state).toMatchObject({
            heard: 'I live',
            ends: { silence: 4000 },
        });
        state = run([{ seq: 8, type: 'silence', turn: 1, left: null }], state)!;
        expect(state.ends.silence).toBeNull();
        state = run([{ seq: 9, type: 'over', turn: 1 }], state)!;
        expect(state).toMatchObject({ phase: 'THINKING', heard: 'I live' });
        // Words that come late do not appear under the next question.
        state = run(
            [
                { ...say, turn: 2 },
                { seq: 11, type: 'heard', turn: 1, text: 'late' },
            ],
            state,
        )!;
        expect(state.heard).toBe('');
        state = run([{ seq: 12, type: 'end', reason: 'COMPLETED' }], state)!;
        expect(state).toMatchObject({ phase: 'ENDED', reason: 'COMPLETED' });
    });

    it('keeps the question on the screen when the connection comes back', () => {
        const before = run([
            sync,
            say,
            { seq: 4, type: 'heard', turn: 1, text: 'I' },
        ])!;
        const after = run(
            [
                {
                    ...sync,
                    phase: 'LISTENING',
                    phaseLeft: 12.5,
                    turn: 1,
                    left: 100,
                },
            ],
            before,
        )!;
        expect(after).toMatchObject({
            line: { text: 'Hello.' },
            heard: 'I',
            ends: { phase: 13_500, session: 101_000 },
        });
    });

    it('keeps everything that was said, and a repeated question only once', () => {
        const state = run([
            sync,
            say,
            { seq: 4, type: 'heard', turn: 1, text: 'I' },
            { ...say, take: 2 },
        ])!;
        // What the learner has said so far belongs to the same answer.
        expect(state).toMatchObject({ heard: 'I', line: { take: 2 } });
        expect(state.talk).toEqual([
            { turn: 1, take: 1, text: 'Hello.', heard: 'I' },
        ]);
        const easier = run(
            [
                { seq: 6, type: 'think', turn: 1 },
                { ...say, take: 3, text: 'Hi.' },
                { ...say, turn: 2, text: 'Next.' },
            ],
            state,
        )!;
        expect(easier.talk.map(({ text }) => text)).toEqual([
            'Hello.',
            'Hi.',
            'Next.',
        ]);
        expect(easier.heard).toBe('');
        // They are still there after a lost connection.
        expect(run([sync], easier)!.talk).toHaveLength(3);
    });

    it('stops the clock of the answer and lets it run again', () => {
        let state = run([
            sync,
            say,
            { seq: 4, type: 'listen', turn: 1, left: 40 },
            { seq: 5, type: 'held', turn: 1, on: true, left: 30 },
        ])!;
        expect(state).toMatchObject({ held: true, ends: { phase: null } });
        state = run(
            [{ seq: 6, type: 'held', turn: 1, on: false, left: 30 }],
            state,
        )!;
        expect(state).toMatchObject({ held: false, ends: { phase: 31_000 } });
    });

    it('says why nobody was let in, before there is any state', () => {
        expect(run([{ seq: 1, type: 'end', reason: 'BUSY' }])).toMatchObject({
            phase: 'ENDED',
            reason: 'BUSY',
        });
    });

    it('waits for the first full state and ignores what it does not know', () => {
        expect(run([say])).toBeNull();
        const state = run([sync]);
        expect(
            reduce(
                state,
                { seq: 9, type: 'dance' } as unknown as ServerMessage,
                0,
            ),
        ).toBe(state);
    });
});

it('puts the number of the turn before the sound', () => {
    const bytes = new Uint8Array(soundFrame(258, Int16Array.of(1, -2)));
    expect([...bytes]).toEqual([0, 0, 1, 2, 1, 0, 254, 255]);
});
