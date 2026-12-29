import { useEffect, useEffectEvent } from 'react';
import { useToast } from './use-toast';

const isFind = ({ key, ctrlKey, metaKey, altKey }: KeyboardEvent) =>
    key === 'F3' ||
    ((ctrlKey || metaKey) && !altKey && ['f', 'g'].includes(key.toLowerCase()));

/** The first search of an attempt, also after the page was loaded again. */
function isFirst(id: string) {
    const key = `bandup.find.${id}`;
    try {
        if (sessionStorage.getItem(key)) return false;
        sessionStorage.setItem(key, '1');
        return true;
    } catch {
        // Not remembered, so better not in the way.
        return false;
    }
}

/**
 * Reminds that an exam room has no search: once while practising, always in a mock exam. The menu
 * of the browser still has it, which is fine.
 */
export function useNoFind(id: string, exam = false) {
    const toast = useToast();
    const onKey = useEffectEvent((event: KeyboardEvent) => {
        if (!isFind(event)) return;
        // A key that is held down would open it a moment later.
        if (exam || event.repeat || isFirst(id)) {
            event.preventDefault();
            if (!event.repeat) toast.stop(exam ? 'noFindInExam' : 'noFind');
        }
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => onKey(event);
        window.addEventListener('keydown', listen, true);
        return () => window.removeEventListener('keydown', listen, true);
    }, []);
}
