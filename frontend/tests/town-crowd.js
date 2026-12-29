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
    const answers = {
        'post /api/v1/alleys/enter': {
            id,
            visitId: 'a0000000-0000-7000-8000-000000000001',
            userId: 'a0000000-0000-7000-8000-000000000002',
            limit: 12,
            calls: false,
        },
        [`get /api/v1/alleys/${id}/people`]: Array.from(
            { length: count },
            (_, i) => ({
                userId: person(i),
                displayName: ['Lan', 'Minh Anh', 'Tuấn', 'Ngọc Hân'][i % 4],
                me: false,
                nameOnly: i % 4 === 3,
                handle: null,
                streak: i % 4 === 3 ? null : i * 4,
                division: [null, 'GOLD', 'SILVER', null][i % 4],
                planCode: [null, 'PRO', 'PRO_MAX', null][i % 4],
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
        }
        close() {
            clearInterval(this.clock);
            this.readyState = 3;
        }
    };
})();
