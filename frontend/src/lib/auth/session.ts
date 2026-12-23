import { cookies } from 'next/headers';

/** The session cookie as the browser sent it. HTTPS adds the prefix. */
export async function readSessionCookie() {
    const store = await cookies();
    return (
        store.get('__Secure-bandup.session_token') ??
        store.get('bandup.session_token')
    );
}

/**
 * Whether the browser holds a session cookie. Only a hint that asking for the profile is worth it:
 * the session may have ended, and Spring alone decides.
 */
export const hasSessionCookie = async () => !!(await readSessionCookie());
