// Load before the page, on its own or with town-probe.js. Fills the alley with people who walk
// about, without a server. `?crowd=11` says how many; the page has to be opened by somebody who is
// signed in, which here only takes a cookie: bandup.session_token=any
(() => {
    const count = Number(
        new URLSearchParams(location.search).get('crowd') ?? 11,
    );
    const id = 'a0000000-0000-7000-8000-000000000000';
    const topic = `alley:${id}`;
    const person = (i) =>
        `b0000000-0000-7000-8000-${String(i).padStart(12, '0')}`;
    const me = 'a0000000-0000-7000-8000-000000000002';
    const said = (i, content) => ({
        id: `c0000000-0000-7000-8000-${String(i).padStart(12, '0')}`,
        clientId: `client-${i}`,
        userId: person(i % count),
        displayName: names[i % 4],
        content,
        replyTo: null,
        reactions: [],
        deleted: false,
        createdAt: new Date().toISOString(),
        editedAt: null,
    });
    const names = ['Lan', 'Minh Anh', 'Tuấn', 'Ngọc Hân'];
    const lines = ['Chào mọi người', 'Ai thi nói chưa?', 'Tớ thi xong rồi!'];
    const answers = {
        'post /api/v1/alleys/enter': {
            id,
            visitId: 'a0000000-0000-7000-8000-000000000001',
            userId: me,
            limit: 12,
            calls: false,
            locked: false,
        },
        [`get /api/v1/rooms/${id}/messages`]: count
            ? [said(1, lines[0]), said(0, lines[1])]
            : [],
        [`get /api/v1/alleys/${id}/people`]: Array.from(
            { length: count },
            (_, i) => ({
                userId: person(i),
                displayName: names[i % 4],
                me: false,
                nameOnly: i % 4 === 3,
                handle: null,
                streak: i % 4 === 3 ? null : i * 4,
                division: [null, 'GOLD', 'SILVER', null][i % 4],
                planCode: [null, 'PRO', 'PRO_MAX', null][i % 4],
                speaking: ['CALLED', 'WAITING', 'DONE', 'WAITING'][i] ?? null,
                place: i === 1 || i === 3 ? i + 1 : null,
                friend: false,
                muted: false,
                canChoose: false,
            }),
        ),
    };

    const NativeRequest = window.XMLHttpRequest;
    window.XMLHttpRequest = class extends NativeRequest {
        open(method, url, ...rest) {
            const { pathname } = new URL(url, location.href);
            this.fake = answers[`${method.toLowerCase()} ${pathname}`];
            super.open(method, url, ...rest);
        }
        send(...body) {
            if (!this.fake) return super.send(...body);
            const text = JSON.stringify({ success: true, data: this.fake });
            const own = (name, value) =>
                Object.defineProperty(this, name, { value });
            own('status', 200);
            own('readyState', 4);
            own('response', text);
            own('responseText', text);
            setTimeout(() => this.dispatchEvent(new ProgressEvent('loadend')));
        }
    };

    /** Up and down in front of where you start, each at their own pace, so all of them are seen. */
    const walker = (i, seconds) => {
        const speed = 1.2 + (i % 5) * 0.4;
        const length = 9;
        const way = (seconds * speed + i * 1.7) % (2 * length);
        const back = way > length;
        return {
            id: person(i),
            place: 'ALLEY',
            x: -1.1 + (i % 6) * 0.42,
            z: -2.5 - (back ? 2 * length - way : way),
            face: back ? 0 : Math.PI,
            pace: Math.min(1, speed / 1.9),
            air: 0,
            seat: false,
        };
    };

    const NativeSocket = window.WebSocket;
    window.WebSocket = class extends EventTarget {
        static CONNECTING = 0;
        static OPEN = 1;
        static CLOSING = 2;
        static CLOSED = 3;
        constructor(url, ...rest) {
            super();
            if (!url.endsWith('/api/v1/socket'))
                return new NativeSocket(url, ...rest);
            this.readyState = 0;
            setTimeout(() => {
                this.readyState = 1;
                this.onopen?.(new Event('open'));
            });
        }
        say(frame) {
            this.onmessage?.({ data: JSON.stringify(frame) });
        }
        send(text) {
            const { type } = JSON.parse(text);
            if (type === 'join')
                setTimeout(() => this.say({ type: 'joined', topic }));
            if (type === 'bench')
                setTimeout(() =>
                    this.say({
                        type: 'people',
                        topic,
                        data: [
                            { ...walker(0, 0), id: me, x: -1, z: -3, pace: 0 },
                        ],
                    }),
                );
            if (type !== 'look' || this.clock) return;
            this.clock = setInterval(() => {
                const seconds = performance.now() / 1000;
                this.say({
                    type: 'people',
                    topic,
                    data: Array.from({ length: count }, (_, i) =>
                        walker(i, seconds),
                    ),
                });
            }, 200);
            // Somebody says or shows something every two seconds.
            let turn = 2;
            this.talk = setInterval(() => {
                if (!count) return;
                const i = turn++;
                const data =
                    i % 2
                        ? said(i, lines[i % 3])
                        : {
                              id: person(i % count),
                              gesture: ['WAVE', 'CLAP', 'LAUGH', 'HEART'][
                                  (i / 2) % 4
                              ],
                          };
                const type = i % 2 ? 'message' : 'gesture';
                this.say({ type, topic, data });
            }, 2000);
        }
        close() {
            clearInterval(this.clock);
            clearInterval(this.talk);
            this.readyState = 3;
        }
    };
})();
