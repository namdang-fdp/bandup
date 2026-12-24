// Load before the page. Counts what /alley leaves behind, times the GPU work of each frame, and walks.
(() => {
    const listeners = new Map();
    const ids = new WeakMap();
    const contexts = [];
    const audio = [];
    const pending = [];
    let gpu = [];
    let gl, timer, timing;
    let times = 1;
    let nextId = 0;

    const track = (method, change) => {
        const original = EventTarget.prototype[method];
        EventTarget.prototype[method] = function (type, fn, options) {
            const target = this ?? window;
            if (fn && (target === window || target === document)) {
                if (!ids.has(fn)) ids.set(fn, ++nextId);
                const capture =
                    typeof options === 'object'
                        ? !!options?.capture
                        : !!options;
                const name = `${target === window ? 'window' : 'document'}:${type}`;
                change(
                    `${name}:${ids.get(fn)}:${capture}`,
                    name,
                    options?.signal,
                );
            }
            return original.call(target, type, fn, options);
        };
    };
    track('addEventListener', (key, name, signal) => {
        listeners.set(key, name);
        signal?.addEventListener('abort', () => listeners.delete(key));
    });
    track('removeEventListener', (key) => listeners.delete(key));

    const NativeAudio = window.AudioContext;
    window.AudioContext = class extends NativeAudio {
        constructor(...args) {
            super(...args);
            audio.push(this);
        }
    };

    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        const context = getContext.call(this, kind, ...rest);
        if (
            kind === 'webgl2' &&
            context &&
            this.isConnected &&
            !contexts.includes(context)
        ) {
            contexts.push(context);
            gl = context;
            for (const name of ['drawArrays', 'drawElements']) {
                const draw = context[name];
                context[name] = function (...args) {
                    for (let i = 0; i < times; i++) draw.apply(this, args);
                };
            }
            timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
            pending.length = 0;
        }
        return context;
    };

    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) =>
        raf((time) => {
            if (!timer || timing || gl.isContextLost()) return run(time);
            const query = gl.createQuery();
            gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
            timing = true;
            try {
                run(time);
            } finally {
                timing = false;
                gl.endQuery(timer.TIME_ELAPSED_EXT);
                pending.push(query);
            }
            while (
                pending.length &&
                gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)
            ) {
                gpu.push(
                    gl.getQueryParameter(pending[0], gl.QUERY_RESULT) / 1e6,
                );
                gl.deleteQuery(pending.shift());
            }
        });

    const press = (type, codes) => {
        for (const code of codes)
            window.dispatchEvent(new KeyboardEvent(type, { code }));
    };

    window.townProbe = {
        /** Holds keys down, W unless told otherwise. */
        async go(seconds, ...codes) {
            const keys = codes.length ? codes : ['KeyW'];
            press('keydown', keys);
            await new Promise((done) => setTimeout(done, seconds * 1000));
            press('keyup', keys);
        },
        /** Turns the camera; to the left is positive. */
        turn(degrees) {
            // The page takes at most 120 pixels at a time, 0.0024 radians each.
            let left = Math.round((-degrees * Math.PI) / 180 / 0.0024);
            while (left) {
                const movementX = Math.max(-120, Math.min(120, left));
                document.querySelector('canvas').dispatchEvent(
                    new MouseEvent('mousemove', {
                        bubbles: true,
                        buttons: 1,
                        movementX,
                    }),
                );
                left -= movementX;
            }
        },
        left: () => ({
            path: location.pathname,
            listeners: [...listeners.values()].sort(),
            audio: audio.map((a) => a.state),
            contexts: contexts.map((c) =>
                c.isContextLost() ? 'lost' : 'live',
            ),
            locked: !!document.pointerLockElement,
        }),
        /** Pretends the graphics card is weak: draws everything `n` times. 1 is back to normal. */
        slow(n) {
            times = n;
        },
        async frames(ms = 5000) {
            gpu = [];
            let count = 0;
            const start = performance.now();
            await new Promise((done) => {
                const tick = (now) => (
                    count++,
                    now - start < ms ? raf(tick) : done()
                );
                raf(tick);
            });
            // Callbacks that draw nothing time as almost zero.
            const drawn = gpu.filter((t) => t > 0.2).sort((a, b) => a - b);
            const at = (q) =>
                Number(drawn[Math.floor(drawn.length * q)]?.toFixed(2));
            const canvas = document.querySelector('canvas');
            return {
                fps: Math.round((count * 1000) / (performance.now() - start)),
                gpuP50: at(0.5),
                gpuP95: at(0.95),
                buffer: [canvas?.width, canvas?.height],
            };
        },
    };
})();
