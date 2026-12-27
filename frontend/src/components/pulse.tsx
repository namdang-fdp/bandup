'use client';

import { usePulse } from '@/lib/control/use-pulse';

/** Draws nothing. Below the account, as only signed-in people are counted. */
export function Pulse() {
    usePulse();
    return null;
}
