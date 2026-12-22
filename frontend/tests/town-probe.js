// Load before the page. Counts what /alley leaves behind and times the GPU work of each frame.
(() => {
    const listeners = new Map();
    const ids = new WeakMap();
    const contexts = [];
    const audio = [];
    const pending = [];
    let gpu = [];
    let gl, timer, timing;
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

    window.townProbe = {
        left: () => ({
            path: location.pathname,
            listeners: [...listeners.values()].sort(),
            audio: audio.map((a) => a.state),
            contexts: contexts.map((c) =>
                c.isContextLost() ? 'lost' : 'live',
            ),
            locked: !!document.pointerLockElement,
        }),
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
