// Asked by the Next.js server itself, over the internal network.
import { readSessionCookie } from '@/lib/auth/session';

type Cookie = Awaited<ReturnType<typeof readSessionCookie>>;

/** Nothing is sold as far as the pages know while Spring does not answer. */
const get = (path: string, cookie?: Cookie) =>
    fetch(
        `${process.env.SPRING_INTERNAL_URL ?? 'http://backend:8080'}/api/v1/billing${path}`,
        {
            // What a visitor without a session sees is the same for all of them.
            ...(cookie
                ? {
                      headers: { cookie: `${cookie.name}=${cookie.value}` },
                      cache: 'no-store' as const,
                  }
                : { next: { revalidate: 60 } }),
            redirect: 'error',
            signal: AbortSignal.timeout(3000),
        },
    ).catch(() => null);

const some = async (response: Response | null) => {
    const body = response?.ok ? await response.json().catch(() => null) : null;
    return !!body?.data?.length;
};

/** Whether plans are on sale for whoever is asking. */
export async function isSelling() {
    const cookie = await readSessionCookie();
    const response = await get('/plans', cookie);
    // Spring refuses the cookie of an ended session even on this public list.
    return some(
        cookie && response?.status === 401 ? await get('/plans') : response,
    );
}

/** The purchase policy stays for whoever has an order, also after sales stop. */
export async function showsPolicy() {
    if (await isSelling()) return true;
    const cookie = await readSessionCookie();
    return !!cookie && some(await get('/orders?size=1', cookie));
}
