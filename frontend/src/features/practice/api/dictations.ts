import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type DictationClip = Schemas['DictationClipResponse'];
export type DictationDetail = Schemas['DictationDetailResponse'];
export type DictationCheck = Schemas['DictationCheckResponse'];
export type DictationWord = Schemas['DictationWord'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (testId: string) => `/dictations/${encodeURIComponent(testId)}`;
const atClip = (testId: string, clipId: string) =>
    `${at(testId)}/clips/${encodeURIComponent(clipId)}`;

/** Empty when no audio of the test has a transcript. */
export const listClips = (testId: string) =>
    apiClient.get<{ data: DictationClip[] }>(at(testId)).then(unwrap);

/** Audio links work for one hour. Only sentences that were tried come with their text. */
export const getClip = (testId: string, clipId: string) =>
    apiClient
        .get<{ data: DictationDetail }>(atClip(testId, clipId))
        .then(unwrap);

/** Replaces the last try of this sentence. Blank text gives up and shows it. */
export const checkSentence = (
    testId: string,
    clipId: string,
    index: number,
    text: string,
) =>
    apiClient
        .post<{ data: DictationCheck }>(
            `${atClip(testId, clipId)}/sentences/${index}`,
            { text },
            { timeout: 30_000 },
        )
        .then(unwrap);
