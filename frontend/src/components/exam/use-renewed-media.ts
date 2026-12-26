import { useEffect, useRef, useState } from 'react';

/** Links to files stop working after an hour. Gets another one, once, when that happens. */
export function useRenewedMedia(url: string, renew: () => unknown) {
    const renewed = useRef(0);
    const [failed, setFailed] = useState<string>();
    const [renewing, setRenewing] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const gone = useRef(false);
    useEffect(() => {
        gone.current = false;
        return () => {
            gone.current = true;
            clearTimeout(timer.current);
        };
    }, []);

    async function retry() {
        renewed.current = Date.now();
        setRenewing(true);
        try {
            await renew();
        } catch {
            // The old link stays, which is reported below.
        }
        // The new link reaches the page a moment after it has arrived.
        if (!gone.current)
            timer.current = setTimeout(() => setRenewing(false), 100);
    }

    return {
        broken: failed === url && !renewing,
        retry,
        onError() {
            setFailed(url);
            // A file that is really broken fails again right away.
            if (Date.now() - renewed.current >= 60_000) void retry();
        },
    };
}
