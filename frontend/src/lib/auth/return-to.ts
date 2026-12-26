const key = 'return-to';
const keptMs = 30 * 60_000;

/** Before somebody leaves an open page to sign in. Kept in this tab only. */
export function rememberPlace(hash = '') {
    try {
        sessionStorage.setItem(
            key,
            JSON.stringify([Date.now(), location.pathname + hash]),
        );
    } catch {
        // Without storage they start on the home page.
    }
}

/** Where they were, once. Null when they did not come from an open page, or long ago. */
export function takePlace(): string | null {
    try {
        const [at, path] = JSON.parse(sessionStorage.getItem(key) ?? '[]');
        sessionStorage.removeItem(key);
        // Only a page of this site.
        return Date.now() - at < keptMs && /^\/(?![/\\])/.test(path)
            ? path
            : null;
    } catch {
        return null;
    }
}
