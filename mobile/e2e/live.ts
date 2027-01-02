import type { Server } from 'node:http';
import { WebSocketServer } from 'ws';
import { queue, speakingId } from './speaking';

/** Stands in for the socket of Spring, which calls the learner into the speaking room. */
export function live(
    server: Server,
    {
        origin,
        elsewhere,
        isSignedIn,
        note,
        wrong,
    }: {
        origin: string;
        elsewhere: string;
        isSignedIn: (cookies: string) => boolean;
        note: (what: string) => void;
        wrong: (what: string) => void;
    },
) {
    let redirected = false;
    const sockets = new WebSocketServer({ noServer: true });
    server.on('upgrade', (request, socket, head) => {
        if (request.url !== '/api/v1/socket') return;
        const { origin: from, cookie = '' } = request.headers;
        if (from !== origin) wrong(`opened from ${from}`);
        if (!isSignedIn(cookie)) {
            wrong('opened without the session');
            return socket.destroy();
        }
        if (!redirected) {
            // The app must not take its cookies there.
            redirected = true;
            note('socket redirect');
            return socket.end(
                `HTTP/1.1 302 Found\r\nLocation: ${elsewhere}/leak\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`,
            );
        }
        sockets.handleUpgrade(request, socket, head, (line) => {
            const tell = (frame: object) => line.send(JSON.stringify(frame));
            const beat = () =>
                tell({ type: 'beat', now: new Date().toISOString() });
            beat();
            const beats = setInterval(beat, 25_000);
            line.on('close', () => clearInterval(beats));
            line.on('message', (text) => {
                const { type, topic } = JSON.parse(String(text)) as {
                    type: string;
                    topic?: string;
                };
                if (type !== 'join') return;
                if (topic !== `speaking-queue:${speakingId}`)
                    return wrong(`joined ${topic}`);
                note('queue joined');
                tell({ type: 'joined', topic });
                // Long enough to look at the page and leave it.
                setTimeout(() => {
                    const turn = queue.call();
                    if (turn)
                        tell({ type: 'speaking-queue', topic, data: turn });
                }, 25_000);
            });
        });
    });
}
