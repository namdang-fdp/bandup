import { authClient } from '@/lib/api/client';
import { toApiError } from '@/lib/api/errors';

const key = 'bandup.return';
/** Longer than anyone needs at the provider. An older note is from a link that was given up. */
const lifeMs = 10 * 60_000;

/** Leaves for the provider. Only the auth service decides where that is. */
export async function continueWith(provider: string, link = false) {
    const { data } = await authClient.post<{ url?: string }>(
        link ? '/link-social' : '/sign-in/social',
        { provider },
    );
    if (!data.url || new URL(data.url).protocol !== 'https:')
        throw toApiError(400);
    window.location.assign(data.url);
}

/** The auth service always comes back to /home, so note which page to go on to from there. */
export const comeBackHere = () =>
    sessionStorage.setItem(
        key,
        JSON.stringify({ path: location.pathname, at: Date.now() }),
    );
export const stayHere = () => sessionStorage.removeItem(key);

/** The noted page, once. */
export function takeReturn() {
    const note = sessionStorage.getItem(key);
    stayHere();
    if (!note) return null;
    try {
        const { path, at } = JSON.parse(note) as { path: string; at: number };
        // One slash: two would be another site.
        return /^\/(?![/\\])/.test(path) && Date.now() - at < lifeMs
            ? path
            : null;
    } catch {
        return null;
    }
}
