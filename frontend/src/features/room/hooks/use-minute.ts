import { useEffect, useState } from 'react';

/** The time, a little old at most: for what is over, running or still to come. */
export function useMinute() {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 20_000);
        return () => clearInterval(timer);
    }, []);
    return now;
}
