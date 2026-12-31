// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createControls } from '@/features/town/engine/controls';

const still = { x: 0, z: 0, run: false, jump: false, use: false };
const exitPointerLock = vi.fn();
let canvas: HTMLCanvasElement;
let locked: Element | null;
let controls: ReturnType<typeof createControls>;
let disconnect: () => void;

function key(
    type: 'keydown' | 'keyup',
    code: string,
    init: KeyboardEventInit = {},
    target: EventTarget = document.body,
) {
    const event = new KeyboardEvent(type, {
        code,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    target.dispatchEvent(event);
    return event;
}

const move = (init: MouseEventInit, target: EventTarget = document.body) =>
    target.dispatchEvent(
        new MouseEvent('mousemove', { bubbles: true, ...init }),
    );

beforeEach(() => {
    locked = null;
    Object.defineProperty(document, 'pointerLockElement', {
        configurable: true,
        get: () => locked,
    });
    document.exitPointerLock = exitPointerLock;
    canvas = document.body.appendChild(document.createElement('canvas'));
    controls = createControls(0);
    disconnect = controls.connect(canvas);
});

afterEach(() => {
    disconnect();
    document.body.replaceChildren();
    vi.clearAllMocks();
});

it('reads WASD, arrows, Shift and Space', () => {
    key('keydown', 'KeyD');
    key('keydown', 'ArrowUp');
    key('keydown', 'ShiftLeft');
    key('keydown', 'Space');
    expect(controls.read()).toEqual({
        x: 1,
        z: -1,
        run: true,
        jump: true,
        use: false,
    });
    for (const code of ['KeyD', 'ArrowUp', 'ShiftLeft', 'Space'])
        key('keyup', code);
    expect(controls.read()).toEqual(still);
});

it('reports E once, however long it is held', () => {
    key('keydown', 'KeyE');
    key('keydown', 'KeyE', { repeat: true });
    expect(controls.read().use).toBe(true);
    key('keydown', 'KeyE', { repeat: true });
    expect(controls.read().use).toBe(false);
});

it('catches an E shorter than a frame, but not one with Ctrl', () => {
    key('keydown', 'KeyE');
    key('keyup', 'KeyE');
    expect(controls.read().use).toBe(true);
    key('keydown', 'KeyE', { ctrlKey: true });
    expect(controls.read().use).toBe(false);
});

it('walks while a Vietnamese input method is on', () => {
    key('keydown', 'KeyW', { key: 'Process' });
    expect(controls.read().z).toBe(-1);
});

it('stops when the window loses focus', () => {
    key('keydown', 'KeyW');
    key('keydown', 'KeyE');
    window.dispatchEvent(new Event('blur'));
    expect(controls.read()).toEqual(still);
});

it.each(['ctrlKey', 'altKey', 'metaKey'])(
    'leaves browser shortcuts with %s alone',
    (modifier) => {
        const event = key('keydown', 'ArrowLeft', { [modifier]: true });
        expect(controls.read()).toEqual(still);
        expect(event.defaultPrevented).toBe(false);
    },
);

it('stops walking when the key is released with Ctrl down', () => {
    key('keydown', 'KeyW');
    key('keyup', 'KeyW', { ctrlKey: true });
    expect(controls.read()).toEqual(still);
});

it('keeps the page from scrolling, but lets Space press a focused button', () => {
    expect(key('keydown', 'Space').defaultPrevented).toBe(true);
    key('keyup', 'Space');
    const button = document.body.appendChild(document.createElement('button'));
    const event = key('keydown', 'Space', {}, button);
    expect(controls.read().jump).toBe(false);
    expect(event.defaultPrevented).toBe(false);
});

it('turns only while locked or dragging, and caps a jump', () => {
    move({ movementX: 100 });
    move({ movementX: 100 }, canvas);
    expect(controls.look.yaw).toBeCloseTo(0);
    move({ movementX: 100, buttons: 1 }, canvas);
    expect(controls.look.yaw).toBeCloseTo(-0.24);
    locked = canvas;
    move({ movementX: 5000 });
    expect(controls.look.yaw).toBeCloseTo(-0.24 - 120 * 0.0024);
});

it('keeps the view between the ground and the sky, and the zoom in range', () => {
    locked = canvas;
    const { pitch, zoom } = controls.look;
    expect([pitch, zoom]).toEqual([0.3, 5.4]);
    for (let i = 0; i < 50; i++) {
        move({ movementY: 100 });
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }));
    }
    expect(controls.look.pitch).toBe(1.2);
    expect(controls.look.zoom).toBe(26);
    for (let i = 0; i < 50; i++) {
        move({ movementY: -100 });
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -1 }));
    }
    expect(controls.look.pitch).toBe(-0.3);
    expect(controls.look.zoom).toBe(2.2);
});

it('asks for the mouse, and lives with a refusal', async () => {
    canvas.requestPointerLock = vi.fn().mockRejectedValue(new Error('no'));
    canvas.click();
    controls.lock();
    await Promise.resolve();
    expect(canvas.requestPointerLock).toHaveBeenCalledTimes(2);
});

it('removes every listener and releases the mouse', () => {
    key('keydown', 'KeyW');
    key('keydown', 'KeyE');
    locked = canvas;
    disconnect();
    expect(exitPointerLock).toHaveBeenCalledTimes(1);
    expect(controls.read()).toEqual(still);
    key('keydown', 'KeyW');
    move({ movementX: 100 });
    expect(controls.read()).toEqual(still);
    expect(controls.look.yaw).toBeCloseTo(0);
    locked = null;
    disconnect();
    expect(exitPointerLock).toHaveBeenCalledTimes(1);
});

it('stands still while you type or choose from a menu', () => {
    const field = document.body.appendChild(document.createElement('textarea'));
    key('keydown', 'KeyW', {}, field);
    const menu = document.body.appendChild(document.createElement('div'));
    menu.setAttribute('role', 'menu');
    const arrow = key('keydown', 'ArrowDown', {}, menu);
    expect(controls.read()).toEqual(still);
    expect(arrow.defaultPrevented).toBe(false);
});

it('leaves the mouse alone and zooms only a little with a fixed camera', () => {
    disconnect();
    canvas.requestPointerLock = vi.fn();
    controls = createControls(0, { pitch: 0.8, zoom: 10, near: 8, far: 12 });
    disconnect = controls.connect(canvas);
    canvas.click();
    move({ buttons: 1, movementX: 50, movementY: 50 }, canvas);
    expect(canvas.requestPointerLock).not.toHaveBeenCalled();
    expect(controls.look).toMatchObject({ yaw: 0, pitch: 0.8, zoom: 10 });
    const wheel = (deltaY: number) => {
        for (let i = 0; i < 20; i++)
            canvas.dispatchEvent(new WheelEvent('wheel', { deltaY }));
        return controls.look.zoom;
    };
    expect(wheel(1)).toBe(12);
    expect(wheel(-1)).toBe(8);
});
