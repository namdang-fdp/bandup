import {
    createContext,
    useContext,
    useEffect,
    useEffectEvent,
    type ReactNode,
} from 'react';

/** Where something is read from when that is not its own queue. */
export type Reading = {
    back: { href: string; text: string };
    /** Where to go once it is decided. */
    onward: string;
    /** On top of the page. */
    bar: ReactNode;
    /** The version that waits is on screen. */
    onRead: (version: string) => void;
};

export const ReadingContext = createContext<Reading | null>(null);

/** Says which version that waits is on screen, and answers where the reader came from. */
export function useReading(shown?: string | null) {
    const within = useContext(ReadingContext);
    const onRead = useEffectEvent((version: string) => within?.onRead(version));
    useEffect(() => {
        if (shown) onRead(shown);
    }, [shown]);
    return within;
}
