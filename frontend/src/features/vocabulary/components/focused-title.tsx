import { useEffect, useRef } from 'react';

/** Takes the focus when it appears: it is read out, and the next Tab reaches what follows. */
export function FocusedTitle({ children }: { children: string }) {
    const title = useRef<HTMLHeadingElement>(null);
    useEffect(() => title.current?.focus({ preventScroll: true }), []);
    return (
        <h2 ref={title} tabIndex={-1} className="enter text-3xl outline-none">
            {children}
        </h2>
    );
}
