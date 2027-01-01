import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Clip = components['schemas']['ClipResponse'];

export type ClipFilter = {
    source?: Clip['source'];
    topic?: string;
    level?: string;
    /** Only what I practised, the latest first. */
    practised?: boolean;
    page: number;
    size: number;
};

/** One page of clips with my progress, newest first, with the total next to it. */
export const listClips = (filter: ClipFilter) =>
    apiClient
        .get<{
            data: Clip[];
            meta: { total: number };
        }>('/listening/clips', { params: filter })
        .then(({ data }) => data);
