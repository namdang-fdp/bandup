import { useEffect } from 'react';
import { useTurn } from '@/features/speaking/queue/use-turn';

/** Lets go of the mouse when the learner is called: the way into the room is a button. */
export function useFreeMouse() {
    const called = useTurn().data?.state === 'CALLED';
    useEffect(() => {
        if (called && document.pointerLockElement) document.exitPointerLock();
    }, [called]);
}
