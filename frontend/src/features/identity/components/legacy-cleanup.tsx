'use client';

import { useEffect } from 'react';

/** The previous web app kept the signed-in user in localStorage. */
export function LegacyCleanup() {
    useEffect(() => {
        try {
            localStorage.removeItem('user');
        } catch {
            /* Storage disabled */
        }
    }, []);
    return null;
}
