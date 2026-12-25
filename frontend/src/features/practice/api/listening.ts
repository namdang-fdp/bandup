import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type ClipDetail = Schemas['ClipDetailResponse'];
export type OpenSentence = Schemas['OpenSentenceResponse'];
export type WrittenSentence = Schemas['SentenceDictationRequest'];
export type SentenceResult = Schemas['SentenceDictationResponse'];
export type SpokenSentence = Schemas['SentenceShadowingResponse'];
export type Difficulty = WrittenSentence['difficulty'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (clipId: string) => `/listening/clips/${encodeURIComponent(clipId)}`;

/** Links to the recording work for one hour. Only sentences with a result come with their text. */
export const getClip = (clipId: string) =>
    apiClient.get<{ data: ClipDetail }>(at(clipId)).then(unwrap);

/** The text of one sentence, asked for when it is practised and not before. */
export const openSentence = (clipId: string, index: number) =>
    apiClient
        .post<{ data: OpenSentence }>(
            `${at(clipId)}/sentences/${index}/open`,
            undefined,
            { timeout: 30_000 },
        )
        .then(unwrap);

/** Replaces the last try of this sentence. The best score never goes down. */
export const saveSentence = (
    clipId: string,
    index: number,
    sentence: WrittenSentence,
) =>
    apiClient
        .post<{ data: SentenceResult }>(
            `${at(clipId)}/sentences/${index}/dictation`,
            sentence,
            { timeout: 30_000 },
        )
        .then(unwrap);

/** Scores a recording, which nobody keeps. A sentence without speech is not a try. */
export const scoreSpeech = (clipId: string, index: number, wav: Blob) =>
    apiClient
        .post<{ data: SpokenSentence }>(
            `${at(clipId)}/sentences/${index}/shadowing`,
            wav,
            { headers: { 'Content-Type': 'audio/wav' }, timeout: 30_000 },
        )
        .then(unwrap);
