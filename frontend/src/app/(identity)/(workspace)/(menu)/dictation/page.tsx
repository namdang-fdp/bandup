import { redirect } from 'next/navigation';

/** The list moved to the library. Old links and their filters still work. */
export default async function Page({
    searchParams,
}: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const query = new URLSearchParams(
        Object.entries(await searchParams).flatMap(([name, value]) =>
            [value ?? []].flat().map((one) => [name, one]),
        ),
    );
    redirect(query.size ? `/listening?${query}` : '/listening');
}
