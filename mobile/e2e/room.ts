import { randomBytes } from 'node:crypto';
import type { Server } from 'node:http';
import type { WebSocket } from 'ws';
import { WebSocketServer } from 'ws';
import { speaking } from './speaking';
import {
    SUBPROTOCOL,
    type ClientMessage,
    type ServerMessage,
} from '../../frontend/src/features/speaking/room/protocol';

/**
 * Stands in for the speaking room of ai-service. As strict as room/socket.py there, and it measures
 * the sound: whether it comes without holes and as fast as the learner speaks.
 */

const tickets = new Set<string>();
export function giveTicket() {
    // 43 letters, like the real one.
    const ticket = randomBytes(32).toString('base64url');
    tickets.add(ticket);
    return ticket;
}

type Distribute<T> = T extends unknown ? Omit<T, 'seq'> : never;
const bytesPerSecond = 32_000;
/** Seconds the learner speaks, longer than any answer but the long one of IELTS. */
const answerSeconds = Number(process.env.ANSWER_SECONDS ?? 60);
/** Seconds after which the line breaks once. */
const breakAfter = answerSeconds / 3;

/** A second of silence: 39 empty frames of MPEG-1 Layer III. */
const frame = Buffer.concat([
    Buffer.from([0xff, 0xfb, 0x90, 0x64]),
    Buffer.alloc(413),
]);
const silence = Buffer.concat(Array<Buffer>(39).fill(frame)).toString('base64');

const part = {
    number: 1,
    code: 'SPEAKING_PART_1',
    left: null,
    card: null,
};
const questions = [
    'What do you usually do at the weekend?',
    // Nobody measures this one: a call comes while the learner speaks.
    'What did you do last weekend?',
    'Thank you. That is the end of the test.',
];

export function room(
    server: Server,
    origin: string,
    note: (what: string) => void,
    wrong: (what: string) => void,
) {
    let turn = 0;
    let phase: 'WAITING' | 'SAYING' | 'LISTENING' | 'ENDED' = 'WAITING';
    let line: WebSocket | undefined;
    let broken = false;
    let listening = 0;
    let sound = { bytes: 0, since: 0, last: 0, longestGap: 0, pieces: 0 };
    let seq = 0;
    const tell = (message: Distribute<ServerMessage>) =>
        line?.send(JSON.stringify({ seq: ++seq, ...message }));

    function ask() {
        const text = questions[turn++];
        phase = 'SAYING';
        tell({ type: 'part', part, left: 300 });
        tell({
            type: 'say',
            ...{ turn, take: 1, text, seconds: 1, audio: silence },
            ...{ visemes: [], words: [] },
        });
    }
    function end(reason: 'COMPLETED' | 'LEFT') {
        phase = 'ENDED';
        speaking.ended(reason);
        tell({ type: 'end', reason });
        line?.close(1000);
    }
    /** The sound since the line opened, against the clock. */
    function measure() {
        const { bytes, since, last, longestGap, pieces } = sound;
        if (!pieces) return wrong('no sound at all');
        const seconds = (last - since) / 1000;
        const share = bytes / bytesPerSecond / seconds;
        console.log(
            `Sound: ${pieces} pieces, ${(bytes / bytesPerSecond).toFixed(1)} s in ${seconds.toFixed(1)} s (${(share * 100).toFixed(1)}%), longest gap ${longestGap} ms`,
        );
        if (share < 0.95 || share > 1.05) wrong(`${share} of the sound came`);
        if (longestGap > 1500) wrong(`${longestGap} ms without sound`);
        sound = { bytes: 0, since: 0, last: 0, longestGap: 0, pieces: 0 };
    }
    function hear(data: Buffer) {
        if (data.length < 6 || data.length % 2 || data.length > 32_004)
            return wrong(`a piece of ${data.length} bytes`);
        if (phase !== 'LISTENING') return;
        if (data.readUInt32BE(0) !== turn)
            return wrong('sound of another turn');
        const now = Date.now();
        // What was said before the first piece came is in it.
        sound.since ||= now - ((data.length - 4) / bytesPerSecond) * 1000;
        if (sound.last)
            sound.longestGap = Math.max(sound.longestGap, now - sound.last);
        sound.last = now;
        sound.bytes += data.length - 4;
        sound.pieces++;
    }
    function receive(message: ClientMessage) {
        switch (message.type) {
            case 'ping':
                return note('ping');
            case 'ready':
                if (phase === 'WAITING') return ask();
                return note('back in the room');
            case 'done':
                if (phase !== 'LISTENING') return;
                note('answer done');
                return ask();
            case 'leave':
                return end('LEFT');
            case 'hold':
                note(message.on ? 'held' : 'goes on');
                return tell({
                    type: 'held',
                    turn,
                    on: message.on,
                    left: answerSeconds,
                });
            case 'played':
                if (phase !== 'SAYING' || message.turn !== turn) return;
                note('examiner heard');
                if (turn === questions.length) return end('COMPLETED');
                phase = 'LISTENING';
                listening = Date.now();
                tell({ type: 'listen', turn, left: answerSeconds });
                if (turn > 1) return;
                setTimeout(() => {
                    measure();
                    note('answer streamed');
                    ask();
                }, answerSeconds * 1000);
                if (!broken)
                    setTimeout(() => {
                        broken = true;
                        measure();
                        // Like a phone that goes from Wi-Fi to the mobile network.
                        line?.terminate();
                    }, breakAfter * 1000);
        }
    }

    const sockets = new WebSocketServer({
        noServer: true,
        handleProtocols: () => SUBPROTOCOL,
    });
    server.on('upgrade', (request, socket, head) => {
        if (request.url === '/api/v1/socket') return;
        const { origin: from, cookie } = request.headers;
        const protocol = request.headers['sec-websocket-protocol'];
        if (request.url !== '/ws/speaking') wrong(`socket ${request.url}`);
        if (from !== origin) wrong(`the room was opened from ${from}`);
        if (protocol !== SUBPROTOCOL) wrong(`the room speaks ${protocol}`);
        if (cookie) wrong('cookies sent to the room');
        sockets.handleUpgrade(request, socket, head, (mine) => {
            let joined = false;
            mine.on('message', (data: Buffer, binary: boolean) => {
                if (binary)
                    return joined ? hear(data) : wrong('sound before joining');
                const message = JSON.parse(data.toString()) as ClientMessage;
                if (joined) return receive(message);
                if (
                    message.type !== 'join' ||
                    !tickets.delete(message.ticket)
                ) {
                    wrong('a ticket that does not open the room');
                    return mine.close(4003);
                }
                joined = true;
                speaking.entered();
                line = mine;
                note('room entered');
                const spent = (Date.now() - listening) / 1000;
                tell({
                    type: 'sync',
                    ...{ mode: 'PRACTICE', phase, turn, left: 300 },
                    ...{ seconds: 0, held: false, parts: [part], part },
                    phaseLeft:
                        phase === 'LISTENING' ? answerSeconds - spent : null,
                });
            });
        });
    });
}
