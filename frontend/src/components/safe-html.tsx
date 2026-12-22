'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { sanitizeHtml } from '@/lib/sanitize-html';

const subscribe = () => () => {};

/** The only place that renders user or exam HTML. */
export function SafeHtml({
    html,
    className,
}: {
    html: string;
    className?: string;
}) {
    // Empty until hydrated: React does not repair mismatched inner HTML.
    const hydrated = useSyncExternalStore(
        subscribe,
        () => true,
        () => false,
    );
    const safe = useMemo(
        () => (hydrated ? sanitizeHtml(html) : ''),
        [hydrated, html],
    );
    return (
        <div className={className} dangerouslySetInnerHTML={{ __html: safe }} />
    );
}
