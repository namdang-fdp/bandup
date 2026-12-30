/** Two presses within this many milliseconds keep the microphone open. */
const TWICE = 350;

export type Talking = 'no' | 'held' | 'open';

/** The V key: hold it to talk, press it twice to go on talking, and once more to stop. */
export function createTalkKey(onChange: (talking: Talking) => void) {
    let talking: Talking = 'no';
    let pressed = -Infinity;
    const set = (next: Talking) => {
        if (next === talking) return;
        talking = next;
        onChange(next);
    };
    return {
        press(at: number) {
            const twice = at - pressed < TWICE;
            pressed = at;
            if (talking === 'open') {
                // The next press begins anew, however soon it comes.
                pressed = -Infinity;
                set('no');
            } else set(twice ? 'open' : 'held');
        },
        release() {
            if (talking === 'held') set('no');
        },
        /** The button on the screen has no holding. */
        toggle: () => set(talking === 'no' ? 'open' : 'no'),
        stop: () => set('no'),
    };
}
