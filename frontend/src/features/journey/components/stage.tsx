'use client';

/**
 * The picture half of every screen. One WebGL canvas, loaded when first needed; without
 * WebGL the same places are shown with plain images. Buttons given as children lie in
 * world pixels and move with the camera.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BU_CANVAS, BU_TALL, paintBu } from '../engine/bu';
import { WORLD, type Size, type View } from '../engine/camera';
import type { Scene3d } from '../engine/scene3d';
import type { StageBu, StageScene } from '../engine/stage';
import { useGame } from './game';
import { cn } from '@/lib/utils';

export type StageProps = {
    scene: StageScene;
    view: (stage: Size, now: number) => View;
    bu: (now: number) => StageBu | null;
    children?: ReactNode;
    className?: string;
};

/** Pictures instead of the canvas: everything can still be played. */
function Flat({ scene }: { scene: StageScene }) {
    const all = 'pointer-events-none absolute top-0 left-0 max-w-none';
    if (scene.kind === 'island')
        return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
                src={`/journey/${scene.island.picture}.webp`}
                alt=""
                className={all}
                style={{ width: WORLD.w, height: WORLD.h }}
            />
        );
    return (
        <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={scene.background}
                alt=""
                className={all}
                style={{ width: WORLD.w, height: WORLD.h }}
            />
            {scene.actors.map((a) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    key={a.key}
                    src={a.image}
                    alt=""
                    className="pointer-events-none absolute max-w-none -translate-x-1/2 -translate-y-full"
                    style={{
                        left: a.x,
                        top: a.y,
                        height: a.height,
                        filter: a.dim ? 'brightness(0.3)' : undefined,
                    }}
                />
            ))}
        </>
    );
}

export function Stage({ scene, view, bu, children, className }: StageProps) {
    const { calm } = useGame();
    const box = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const world = useRef<HTMLDivElement>(null);
    const flatBu = useRef<HTMLCanvasElement>(null);
    const [flat, setFlat] = useState(false);
    // The loop reads the newest props without starting again.
    const latest = useRef({ scene, view, bu });
    useEffect(() => {
        latest.current = { scene, view, bu };
    });

    useEffect(() => {
        const element = box.current!;
        let three: Scene3d | undefined;
        let frame = 0;
        let gone = false;
        let size = { w: element.clientWidth, h: element.clientHeight };
        const resize = () => {
            size = { w: element.clientWidth, h: element.clientHeight };
            three?.resize(size.w, size.h, Math.min(devicePixelRatio, 1.5));
        };
        const watcher = new ResizeObserver(resize);
        watcher.observe(element);
        const began = performance.now();

        function draw(time: number) {
            frame = requestAnimationFrame(draw);
            // A hidden tab draws nothing.
            if (document.hidden || !size.w || !size.h) return;
            const now = (time - began) / 1000;
            const { scene, view, bu } = latest.current;
            const seen = view(size, now);
            const scale = size.w / seen.w;
            // React lets go of the elements a moment before the loop is stopped.
            const layer = world.current;
            if (!layer) return;
            layer.style.transform = `translate3d(${-seen.x * scale}px, ${-seen.y * scale}px, 0) scale(${scale})`;
            layer.style.setProperty('--unscale', String(1 / scale));
            let who = bu(now);
            // A narrow stage crops the sides of a picture; Bu stays in it.
            if (who && scene.kind === 'level') {
                const edge = seen.x + who.height * 0.3;
                const x = Math.max(edge, who.x);
                who = {
                    ...who,
                    x: Math.min(x, seen.x + seen.w - who.height * 0.3),
                };
            }
            if (three) three.draw(scene, seen, who, now);
            else if (flatBu.current) {
                const picture = flatBu.current;
                picture.hidden = !who;
                if (!who) return;
                paintBu(picture.getContext('2d')!, who.pose);
                const k = who.height / BU_TALL;
                picture.style.width = `${BU_CANVAS.w * k}px`;
                picture.style.left = `${who.x - (BU_CANVAS.w / 2) * k}px`;
                picture.style.top = `${who.y - BU_CANVAS.footY * k}px`;
            }
        }

        import('../engine/scene3d')
            .then(({ createScene3d }) => {
                if (gone) return;
                three = createScene3d(canvas.current!, calm);
                resize();
            })
            .catch(() => !gone && setFlat(true));
        frame = requestAnimationFrame(draw);
        const lost = () => setFlat(true);
        const current = canvas.current!;
        current.addEventListener('webglcontextlost', lost);
        return () => {
            gone = true;
            cancelAnimationFrame(frame);
            watcher.disconnect();
            current.removeEventListener('webglcontextlost', lost);
            three?.dispose();
        };
    }, [calm]);

    return (
        <div
            ref={box}
            data-flat={flat || undefined}
            className={cn('relative overflow-hidden', className)}
        >
            <canvas
                ref={canvas}
                aria-hidden
                className={cn('absolute inset-0 size-full', flat && 'hidden')}
            />
            <div
                ref={world}
                className="absolute top-0 left-0 origin-top-left"
                style={{ width: WORLD.w, height: WORLD.h }}
            >
                {flat && (
                    <>
                        <Flat scene={scene} />
                        <canvas
                            ref={flatBu}
                            width={BU_CANVAS.w}
                            height={BU_CANVAS.h}
                            aria-hidden
                            className="pointer-events-none absolute z-10"
                        />
                    </>
                )}
                {children}
            </div>
        </div>
    );
}
