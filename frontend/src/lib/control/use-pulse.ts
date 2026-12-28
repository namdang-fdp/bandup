import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { featuresKey } from '@/lib/rooms/use-room-features';

type Pulse = components['schemas']['PulseResponse'];
export type Feature = components['schemas']['FeatureResponse']['code'];

export const pulseKey = ['pulse'];

/** "/practice/6f1c…" becomes "/practice/[id]": which test it is, is nobody's business. */
export function pagePattern(
    path: string,
    params: Record<string, string | string[] | undefined>,
) {
    const names = new Map(
        Object.entries(params).flatMap(([name, value]) =>
            [value ?? []].flat().map((part) => [part, `[${name}]`] as const),
        ),
    );
    return path
        .split('/')
        .map((part) => names.get(part) ?? part)
        .join('/');
}

/** Says every 20 seconds which page is open, and hears what is open to this person. Mounted once. */
export function usePulse() {
    const queries = useQueryClient();
    const page = pagePattern(usePathname(), useParams());
    const { data, refetch } = useQuery({
        queryKey: pulseKey,
        queryFn: () =>
            apiClient
                .post<{ data: Pulse }>('/pulse', { page })
                .then(({ data }) => data.data),
        refetchInterval: 20_000,
        // Nobody misses one that failed.
        retry: false,
    });
    const last = useRef(page);
    useEffect(() => {
        if (last.current === page) return;
        last.current = page;
        void refetch({ cancelRefetch: true });
    }, [page, refetch]);
    // Rooms keep their own answer, which is out of date as soon as a switch moves.
    const open = data?.features.join();
    const before = useRef(open);
    useEffect(() => {
        if (before.current !== undefined && before.current !== open)
            void queries.invalidateQueries({ queryKey: featuresKey });
        before.current = open;
    }, [open, queries]);
}

/** What the last pulse said, without asking. */
const useLastPulse = () =>
    useQuery<Pulse>({ queryKey: pulseKey, queryFn: skipToken }).data;

/** What is open to this person, or undefined until it is known. */
export const useFeatures = () => useLastPulse()?.features;

/** Whether a feature is open to this person. Until it is known, it is: Spring refuses anyway. */
export const useOpen = (feature: Feature) =>
    useLastPulse()?.features.includes(feature) ?? true;

export const useAnnouncement = () => useLastPulse()?.announcement ?? null;
