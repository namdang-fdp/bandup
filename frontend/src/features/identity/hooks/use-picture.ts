import { useState } from 'react';

const file = (url: string | null) => url?.split('?')[0];

/**
 * A signed link to show, or null to draw something else. Every read signs a new link to the same
 * file, and following each would load it again. A link that expired is renewed once.
 */
export function usePicture(
    latest: string | null,
    read: () => Promise<string | null>,
) {
    const [url, setUrl] = useState(latest);
    const [failed, setFailed] = useState<string | null>(null);
    if (file(url) !== file(latest)) {
        setUrl(latest);
        setFailed(null);
    }

    async function onError() {
        setFailed(url);
        // When a new link fails as well, the file cannot be reached.
        if (failed) return;
        const next = await read().catch(() => null);
        if (next) setUrl(next);
    }

    return {
        src: url && url !== failed ? url : null,
        onError: () => void onError(),
    };
}
