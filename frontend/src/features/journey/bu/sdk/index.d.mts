/** Only what the detective map uses. The API is described in bandup-studio, docs/bu-2d-api.md. */
export type BuAction =
    | 'idle'
    | 'blink'
    | 'wave'
    | 'lookAround'
    | 'talk'
    | 'think'
    | 'confused'
    | 'happy'
    | 'sad'
    | 'surprise'
    | 'jump'
    | 'hop'
    | 'walk'
    | 'celebrate'
    | 'hold'
    | 'listen'
    | 'proud'
    | 'point'
    | 'nod'
    | 'shake';
export function drawBuFull(
    ctx: CanvasRenderingContext2D,
    options: {
        x: number;
        y: number;
        scale: number;
        action?: BuAction;
        t?: number;
        yaw?: number;
        distance?: number;
        travel?: boolean;
        prop?: 'box' | 'card' | 'star';
        shadow?: number;
    },
): { points: Record<'head' | 'headTop' | 'chest', { x: number; y: number }> };
/** Adds a thing Bu can hold. */
export function registerProp(
    name: string,
    draw: (ctx: CanvasRenderingContext2D) => void,
): void;
