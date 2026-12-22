import { cookies } from 'next/headers';

/**
 * Whether the browser holds a session cookie. Only a hint that asking for the profile is worth it:
 * the session may have ended, and Spring alone decides.
 */
export async function hasSessionCookie() {
    const store = await cookies();
    return ['bandup.session_token', '__Secure-bandup.session_token'].some(
        (name) => store.has(name),
    );
}
