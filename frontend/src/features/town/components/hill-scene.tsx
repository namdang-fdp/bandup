'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { createHill } from '../hill/view';
import { signFamily } from '../fonts';

/** Slower than this on average and the still pictures serve the visitor better. */
const SLOWEST_FRAME = 0.04;
const TRIAL = 60;
/** The first frames build shaders and shadows, so they do not count. */
const WARM_UP = 3;

type Hill = Awaited<ReturnType<typeof createHill>>;

/** Draws the hill in `host` until the returned function is called. */
function play(
    hill: Hill,
    host: HTMLElement,
    progress: RefObject<number>,
    onFail: () => void,
) {
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    let p = progress.current;
    let last = 0;
    let request = 0;
    let seen = true;
    let frames = 0;
    let spent = 0;

    const frame = (now: number) => {
        request = requestAnimationFrame(frame);
        const dt = last ? (now - last) / 1000 : 1 / 60;
        last = now;
        if (++frames > WARM_UP && frames <= WARM_UP + TRIAL) spent += dt;
        // Too slow is known as soon as the time for the whole trial is gone.
        if (spent > TRIAL * SLOWEST_FRAME) return onFail();
        const step = Math.min(dt, 0.05);
        p += (progress.current - p) * (1 - Math.exp(-7 * step));
        const ease = 1 - Math.exp(-3 * step);
        pointer.x += (aim.x - pointer.x) * ease;
        pointer.y += (aim.y - pointer.y) * ease;
        hill.draw({ p, pointer, dt });
        if (frames === 3) host.dataset.ready = 'true';
    };
    const run = () => {
        cancelAnimationFrame(request);
        last = 0;
        if (seen && !document.hidden) request = requestAnimationFrame(frame);
    };
    const move = (event: PointerEvent) => {
        // A finger is scrolling, not looking around.
        if (event.pointerType === 'touch') return;
        aim.x = (event.clientX / innerWidth) * 2 - 1;
        aim.y = 1 - (event.clientY / innerHeight) * 2;
    };
    const size = new ResizeObserver(() => {
        const { clientWidth, clientHeight } = host;
        if (!clientWidth || !clientHeight) return;
        const dpr = Math.min(1.5, Math.max(1.25, devicePixelRatio));
        hill.resize(clientWidth, clientHeight, dpr);
    });
    const sight = new IntersectionObserver(([entry]) => {
        seen = entry.isIntersecting;
        run();
    });
    size.observe(host);
    sight.observe(host);
    window.addEventListener('pointermove', move);
    document.addEventListener('visibilitychange', run);
    return () => {
        cancelAnimationFrame(request);
        size.disconnect();
        sight.disconnect();
        window.removeEventListener('pointermove', move);
        document.removeEventListener('visibilitychange', run);
        hill.dispose();
    };
}

export function HillScene({
    progress,
    onFail,
}: {
    progress: RefObject<number>;
    onFail: () => void;
}) {
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const host = box.current!;
        // A new canvas each time: React runs effects twice in development, and a canvas gives its context only once.
        const canvas = document.createElement('canvas');
        canvas.className = 'size-full';
        host.append(canvas);
        canvas.addEventListener('webglcontextlost', onFail);
        let gone = false;
        let stop = () => {};
        // Held upright, a cloud ends up behind the words.
        const clouds = host.clientWidth > host.clientHeight;
        createHill(canvas, signFamily, clouds).then(
            (hill) => {
                if (gone) hill.dispose();
                else stop = play(hill, host, progress, onFail);
            },
            () => gone || onFail(),
        );
        return () => {
            gone = true;
            canvas.removeEventListener('webglcontextlost', onFail);
            stop();
            canvas.remove();
            delete host.dataset.ready;
        };
    }, [progress, onFail]);

    return (
        <div
            ref={box}
            className="absolute inset-0 opacity-0 transition-opacity duration-500 data-[ready=true]:opacity-100"
        />
    );
}
