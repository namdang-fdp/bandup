'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { createHill } from '../hill/view';
import { signFamily } from '../fonts';

/** Slower than this on average and the still pictures serve the visitor better. */
const SLOWEST_FRAME = 0.04;
const TRIAL = 60;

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
        let hill: ReturnType<typeof createHill>;
        try {
            hill = createHill(canvas, signFamily);
        } catch {
            canvas.remove();
            onFail();
            return;
        }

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
            // The first frames build shaders and shadows, so they do not count.
            if (++frames > 10 && frames <= 10 + TRIAL) spent += dt;
            if (frames === 10 + TRIAL && spent / TRIAL > SLOWEST_FRAME)
                return onFail();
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
            if (seen && !document.hidden)
                request = requestAnimationFrame(frame);
        };
        const move = (event: PointerEvent) => {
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
        canvas.addEventListener('webglcontextlost', onFail);
        return () => {
            cancelAnimationFrame(request);
            size.disconnect();
            sight.disconnect();
            window.removeEventListener('pointermove', move);
            document.removeEventListener('visibilitychange', run);
            canvas.removeEventListener('webglcontextlost', onFail);
            hill.dispose();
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
