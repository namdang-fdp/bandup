import { useState, useSyncExternalStore } from 'react';
import { moodAt, type Mood } from '../engine/sky';

function everyMinute(onChange: () => void) {
    const timer = setInterval(onChange, 60_000);
    return () => clearInterval(timer);
}

/** The real time of day, until the player picks a sky. */
export function useMood(): [mood: Mood, choose: (mood: Mood) => void] {
    const now = useSyncExternalStore(everyMinute, () =>
        moodAt(new Date().getHours()),
    );
    const [picked, choose] = useState<Mood>();
    return [picked ?? now, choose];
}
