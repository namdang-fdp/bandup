// Calls made by the Next.js server itself, over the internal network.
import { readSessionCookie } from '@/lib/auth/session';
import type { Session } from './identity';

/**
 * Sign-in providers the auth service has credentials for. Its environment is the one place that
 * turns a provider on, so the web app never needs its own list.
 */
export async function getProviders(): Promise<string[]> {
    const origin = process.env.AUTH_INTERNAL_URL ?? 'http://auth:3001';
    const response = await fetch(`${origin}/api/auth/providers`, {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(2000),
    }).catch(() => null);
    const body = response?.ok ? await response.json().catch(() => null) : null;
    return Array.isArray(body?.providers) ? body.providers : [];
}

/** Who is asking, before a page is rendered. Status is undefined when Spring is unreachable. */
export async function getPrincipal() {
    const cookie = await readSessionCookie();
    if (!cookie) return { status: 401 };
    const origin = process.env.SPRING_INTERNAL_URL ?? 'http://backend:8080';
    const response = await fetch(`${origin}/api/v1/auth/me`, {
        headers: { cookie: `${cookie.name}=${cookie.value}` },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
    }).catch(() => null);
    const body = response?.ok ? await response.json().catch(() => null) : null;
    return {
        status: response?.status,
        principal: body?.data as Session | undefined,
    };
}
