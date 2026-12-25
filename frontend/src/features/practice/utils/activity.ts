import { ApiError } from '@/lib/api/errors';
import { reportActivity, type ActivityEvent } from '../api/attempts';

export type { ActivityEvent };
type Payload = Partial<ActivityEvent['payload']>;

const prefix = 'bandup.activity.';
/** What one learner may keep in this browser, in characters. */
const maxKept = 512 * 1024;
const batchEvents = 100;
/** The server refuses more text than this in one request. */
const batchCharacters = 256 * 1024;
const sendAt = 50;
const sendEveryMs = 15_000;

/** Ids that sort by time (UUID v7). Browsers only make random ones. */
export function timeId(now = Date.now()) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    for (let i = 0; i < 6; i++)
        bytes[i] = Math.floor(now / 256 ** (5 - i)) % 256;
    bytes[6] = (bytes[6] & 0x0f) | 0x70;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

/** Empty when the browser blocks its storage. */
function keptKeys(start: string) {
    try {
        return Object.keys(localStorage).filter((key) => key.startsWith(start));
    } catch {
        return [];
    }
}

/** Answers matter more: they take the room of what was kept here. */
export function forgetActivity() {
    for (const key of keptKeys(prefix)) localStorage.removeItem(key);
}

/** The newest events that fit. Drafts go first, for they are the largest. */
export function fit(events: ActivityEvent[], room: number) {
    const sizes = events.map((event) => JSON.stringify(event).length + 1);
    let over = sizes.reduce((sum, size) => sum + size, 2) - room;
    if (over <= 0) return events;
    const dropped = new Set<number>();
    for (const draft of [true, false])
        for (let i = 0; i < events.length && over > 0; i++) {
            if (dropped.has(i)) continue;
            if (draft && events[i].type !== 'WRITING_DRAFT') continue;
            dropped.add(i);
            over -= sizes[i];
        }
    return events.filter((_, i) => !dropped.has(i));
}

/** The first events that fit into one request, and always at least one. */
function firstBatch(events: ActivityEvent[]) {
    let characters = 0;
    let count = 0;
    for (const event of events.slice(0, batchEvents)) {
        characters += JSON.stringify(event).length;
        if (count && characters > batchCharacters) break;
        count++;
    }
    return events.slice(0, count);
}

/** Null once the server is done with them. Else how long to wait before the next try. */
async function deliver(attemptId: string, events: ActivityEvent[]) {
    try {
        await reportActivity(attemptId, events);
        return null;
    } catch (error) {
        const { status = null, retryAfter } =
            error instanceof ApiError ? error : {};
        const passes =
            status === null ||
            [401, 408, 429].includes(status) ||
            status >= 500;
        // What it refuses once, it refuses again.
        return passes ? (retryAfter ?? 0) * 1000 : null;
    }
}

function parse(raw: string | null): ActivityEvent[] {
    try {
        const events = JSON.parse(raw ?? '');
        return Array.isArray(events) ? events : [];
    } catch {
        return [];
    }
}

/** What earlier visits could not send, of any attempt. False when some of it has to wait. */
export async function sendKept(userId: string, except?: string) {
    const start = `${prefix}${userId}.`;
    for (const key of keptKeys(start)) {
        if (key === except) continue;
        const attemptId = key.slice(start.length).split('.')[0];
        let events = parse(localStorage.getItem(key));
        while (events.length) {
            const batch = firstBatch(events);
            if ((await deliver(attemptId, batch)) !== null) return false;
            events = events.slice(batch.length);
        }
        localStorage.removeItem(key);
    }
    return true;
}

/**
 * What a learner does during one visit of an attempt. It is sent now and then, and nobody waits
 * for it or hears about a failure: taking the test never depends on it.
 */
export function activityLog(userId: string, attemptId: string) {
    const sessionId = timeId();
    const key = `${prefix}${userId}.${attemptId}.${sessionId}`;
    const began = performance.now();
    let events: ActivityEvent[] = [];
    let seq = 0;
    let earliest = 0;
    let turn = Promise.resolve(true);
    let timer: ReturnType<typeof setInterval>;

    /** Writes down what is still here, in case this page does not come back. */
    function keep() {
        try {
            if (!events.length) return localStorage.removeItem(key);
            const others = keptKeys(`${prefix}${userId}.`)
                .filter((other) => other !== key)
                .reduce(
                    (sum, other) =>
                        sum + (localStorage.getItem(other)?.length ?? 0),
                    0,
                );
            events = fit(events, Math.max(0, maxKept - others));
            localStorage.setItem(key, JSON.stringify(events));
        } catch {
            // Full or blocked. Memory holds them for as long as the page lives.
            events = fit(events, maxKept);
        }
    }
    async function send() {
        while (events.length) {
            if (Date.now() < earliest) return false;
            const batch = firstBatch(events);
            const wait = await deliver(attemptId, batch);
            if (wait !== null) {
                earliest = Date.now() + wait;
                keep();
                return false;
            }
            const sent = new Set(batch.map(({ id }) => id));
            events = events.filter(({ id }) => !sent.has(id));
            if (keptKeys(key).length) keep();
        }
        return true;
    }
    /** True once the server has everything. */
    function flush() {
        turn = turn.then(send);
        return turn;
    }
    return {
        key,
        record(
            type: ActivityEvent['type'],
            place: Pick<ActivityEvent, 'sectionId' | 'questionId'> = {},
            payload: Payload = {},
        ) {
            events.push({
                id: timeId(),
                type,
                schemaVersion: 1,
                sessionId,
                seq: seq++,
                elapsedMs: Math.round(performance.now() - began),
                clientTs: new Date().toISOString(),
                ...place,
                // The generated type asks for every field; each kind of event has its own few.
                payload: payload as ActivityEvent['payload'],
            });
            // While sending fails, the interval tries again, not every event.
            if (events.length === sendAt) void flush();
        },
        start() {
            clearInterval(timer);
            timer = setInterval(() => void flush(), sendEveryMs);
        },
        stop: () => clearInterval(timer),
        keep,
        flush,
    };
}

const last = new Map<string, Promise<boolean>>();

/** Remembers the last sending of an attempt for the page that comes after it. */
export const rememberSending = (attemptId: string, sending: Promise<boolean>) =>
    void last.set(attemptId, sending);

/** Resolves when everything about an attempt was sent, or false when it could not be. */
export const activitySent = (userId: string, attemptId: string) =>
    last.get(attemptId) ?? sendKept(userId);
