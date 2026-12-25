import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type DictationClip = Schemas['DictationClipResponse'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

/** Empty when no audio of the test has a transcript. */
export const listClips = (testId: string) =>
    apiClient
        .get<{ data: DictationClip[] }>(
            `/dictations/${encodeURIComponent(testId)}`,
        )
        .then(unwrap);
