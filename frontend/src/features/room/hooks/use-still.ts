import { useEffect, useState } from 'react';

const signs = ['pointermove', 'pointerdown', 'keydown', 'focusin', 'wheel'];

/** Whether nobody has touched the page for a while. Only looks while it is asked to. */
export function useStill(enabled: boolean, after = 4_000) {
    const [still, setStill] = useState(false);
    useEffect(() => {
        if (!enabled) return;
        const wait = () => setTimeout(() => setStill(true), after);
        let timer = wait();
        const wake = (event: Event) => {
            // Browsers also send this when the page moves under a resting mouse.
            if (
                event instanceof PointerEvent &&
                event.type === 'pointermove' &&
                !event.movementX &&
                !event.movementY
            )
                return;
            setStill(false);
            clearTimeout(timer);
            timer = wait();
        };
        signs.forEach((sign) =>
            window.addEventListener(sign, wake, { passive: true }),
        );
        return () => {
            signs.forEach((sign) => window.removeEventListener(sign, wake));
            clearTimeout(timer);
            setStill(false);
        };
    }, [enabled, after]);
    return enabled && still;
}
