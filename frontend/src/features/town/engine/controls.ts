import type { Input } from './player';
import { isTyping } from './typing';

export type Look = { yaw: number; pitch: number; zoom: number };

const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

const onButton = ({ target }: Event) =>
    target instanceof Element && !!target.closest('a, button');

/** A camera that only comes closer or goes back, and leaves the mouse alone. */
export type Fixed = Pick<Look, 'pitch' | 'zoom'> & {
    near: number;
    far: number;
};

export function createControls(yaw: number, fixed?: Fixed) {
    // Codes are places on the keyboard, so they work with any layout or input method.
    const held = new Set<string>();
    let used = false;
    const { pitch, zoom, near, far } = fixed ?? {
        pitch: 0.3,
        zoom: 5.4,
        near: 2.2,
        far: 26,
    };
    const look: Look = { yaw, pitch, zoom };
    let canvas: HTMLCanvasElement | undefined;

    const release = () => {
        held.clear();
        used = false;
    };
    const down = (...codes: string[]) => codes.some((code) => held.has(code));
    const axis = (plus: boolean, minus: boolean) =>
        Number(plus) - Number(minus);

    // Browsers refuse for about a second after Esc; the next click works.
    const lock = () => void canvas?.requestPointerLock()?.catch(() => {});

    return {
        look,
        lock,
        holds: (code: string) => held.has(code),
        /** Call it once a frame: it forgets a press of E. */
        read(): Input {
            const use = used;
            used = false;
            return {
                x: axis(down('KeyD', 'ArrowRight'), down('KeyA', 'ArrowLeft')),
                z: axis(down('KeyS', 'ArrowDown'), down('KeyW', 'ArrowUp')),
                run: down('ShiftLeft', 'ShiftRight'),
                jump: down('Space'),
                use,
            };
        },
        /** Returns the way to let go of everything. */
        connect(element: HTMLCanvasElement) {
            canvas = element;
            const listening = new AbortController();
            const { signal } = listening;

            window.addEventListener(
                'keydown',
                (event) => {
                    if (event.ctrlKey || event.altKey || event.metaKey) return;
                    if (isTyping(event)) return;
                    if (event.code === 'Space' && onButton(event)) return;
                    if (/^(Arrow|Space)/.test(event.code))
                        event.preventDefault();
                    if (event.code === 'KeyE' && !event.repeat) used = true;
                    held.add(event.code);
                },
                { signal },
            );
            window.addEventListener('keyup', ({ code }) => held.delete(code), {
                signal,
            });
            window.addEventListener('blur', release, { signal });
            document.addEventListener(
                'mousemove',
                (event) => {
                    if (fixed) return;
                    // Dragging still works when the browser refuses the lock.
                    const dragging =
                        event.buttons & 1 && event.target === element;
                    if (document.pointerLockElement !== element && !dragging)
                        return;
                    // Some browsers report one huge jump right after locking.
                    const [x, y] = [event.movementX, event.movementY].map(
                        (move) => clamp(move, -120, 120),
                    );
                    look.yaw -= x * 0.0024;
                    look.pitch = clamp(look.pitch + y * 0.002, -0.3, 1.2);
                },
                { signal },
            );
            element.addEventListener(
                'wheel',
                (event) => {
                    if (event.ctrlKey) return;
                    event.preventDefault();
                    const step = 1 + Math.sign(event.deltaY) * 0.09;
                    look.zoom = clamp(look.zoom * step, near, far);
                },
                { signal, passive: false },
            );
            if (!fixed) element.addEventListener('click', lock, { signal });

            return () => {
                listening.abort();
                release();
                if (document.pointerLockElement === element)
                    document.exitPointerLock();
            };
        },
    };
}
