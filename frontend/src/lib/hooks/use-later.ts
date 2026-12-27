import { useEffect, useState } from 'react';

/** The value once it has not changed for a moment, for a search that asks the server. */
export function useLater<T>(value: T, ms = 300) {
    const [later, set] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => set(value), ms);
        return () => clearTimeout(timer);
    }, [value, ms]);
    return later;
}
