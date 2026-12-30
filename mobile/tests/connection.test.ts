import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ServerMessage } from '../../frontend/src/features/speaking/room/protocol';
import { ApiError } from '../../frontend/src/lib/api/errors';
import {
    connect,
    type Line,
    type Trouble,
} from '~/features/speaking/connection';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function visit(
    ticket = vi.fn(async () => `ticket ${ticket.mock.calls.length}`),
) {
    const lines: (Line & { sent: (string | ArrayBuffer)[]; code?: number })[] =
        [];
    const troubles: (Trouble | null)[] = [];
    const messages: ServerMessage['type'][] = [];
    const connection = connect({
        ticket,
        open: () => {
            const line = {
                readyState: 0,
                sent: [] as (string | ArrayBuffer)[],
                code: undefined as number | undefined,
                send: (data: string | ArrayBuffer) => void line.sent.push(data),
                close: (code?: number) => void (line.code = code),
                onopen: null,
                onmessage: null,
                onclose: null,
            };
            lines.push(line);
            return line;
        },
        onMessage: ({ type }) => messages.push(type),
        onTrouble: (trouble) => troubles.push(trouble),
    });
    return {
        ...{ connection, lines, troubles, messages, ticket },
        open(line = lines.at(-1)!) {
            line.readyState = 1;
            line.onopen?.();
        },
        say: (type: string) =>
            lines.at(-1)!.onmessage?.({ data: JSON.stringify({ type }) }),
        lose(code = 1006) {
            const line = lines.at(-1)!;
            line.readyState = 3;
            line.onclose?.({ code });
        },
    };
}
const wait = (milliseconds: number) =>
    vi.advanceTimersByTimeAsync(milliseconds);

test('joins again with a new ticket when the line breaks', async () => {
    const room = visit();
    await wait(0);
    room.open();
    room.say('sync');
    room.lose();
    expect(room.troubles).toEqual([null, 'lost']);
    await wait(500);
    room.open();
    room.say('sync');
    expect(room.lines.map(({ sent }) => sent)).toEqual([
        ['{"type":"join","ticket":"ticket 1"}'],
        ['{"type":"join","ticket":"ticket 2"}'],
    ]);
    expect(room.troubles.at(-1)).toBeNull();
});

test('says when a piece of sound could not be sent', async () => {
    const room = visit();
    await wait(0);
    expect(room.connection.sendSound(new ArrayBuffer(6))).toBe(false);
    room.open();
    expect(room.connection.sendSound(new ArrayBuffer(6))).toBe(true);
    room.lose();
    expect(room.connection.sendSound(new ArrayBuffer(6))).toBe(false);
});

test('gives up after a minute, as the room does', async () => {
    const room = visit();
    await wait(0);
    room.open();
    room.say('sync');
    room.lose();
    for (let i = 0; i < 20; i++) {
        await wait(5_000);
        if (room.lines.at(-1)!.readyState === 0) room.lose();
    }
    expect(room.troubles.at(-1)).toBe('gone');
});

test('does not come back to a room that is over, or open elsewhere', async () => {
    const over = visit();
    await wait(0);
    over.open();
    over.say('sync');
    over.say('end');
    over.lose(1000);
    const elsewhere = visit();
    await wait(0);
    elsewhere.open();
    elsewhere.lose(4001);
    await wait(60_000);
    expect(over.lines).toHaveLength(1);
    expect(over.troubles).toEqual([null]);
    expect(elsewhere.lines).toHaveLength(1);
    expect(elsewhere.troubles).toEqual(['replaced']);
});

test('stops asking when the session cannot be entered', async () => {
    const room = visit(
        vi.fn(async () => {
            throw new ApiError(409, 'SESSION_OVER');
        }) as never,
    );
    await wait(60_000);
    expect(room.troubles).toEqual(['gone']);
    expect(room.ticket).toHaveBeenCalledTimes(1);
});

test('leaves without a sound', async () => {
    const room = visit();
    await wait(0);
    room.open();
    room.connection.close();
    room.lose(1000);
    await wait(60_000);
    expect(room.lines[0].code).toBe(1000);
    expect(room.troubles).toEqual([]);
});
