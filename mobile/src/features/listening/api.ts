import type { components } from '~/lib/api/schema';
import { http } from '~/lib/api/client';

type Schemas = components['schemas'];
export type Clip = Schemas['ClipResponse'];
export type ClipDetail = Schemas['ClipDetailResponse'];
export type OpenSentence = Schemas['OpenSentenceResponse'];
export type WrittenSentence = Schemas['SentenceDictationRequest'];
export type SentenceResult = Schemas['SentenceDictationResponse'];
export type SpokenSentence = Schemas['SentenceShadowingResponse'];
export type Difficulty = WrittenSentence['difficulty'];
export type ClipFilter = {
    source?: Clip['source'];
    topic?: string;
    level?: string;
};

export const pageSize = 24;

export const listClips = (filter: ClipFilter, page: number) =>
    http.list<Clip>('/listening/clips', { ...filter, page, size: pageSize });

const at = (clipId: string) => `/listening/clips/${encodeURIComponent(clipId)}`;

/** Links to the recording work for one hour. Only sentences with a result come with their text. */
export const getClip = (clipId: string) => http.get<ClipDetail>(at(clipId));

/** The text of one sentence, asked for when it is practised and not before. */
export const openSentence = (clipId: string, index: number) =>
    http.write<OpenSentence>(
        'POST',
        `${at(clipId)}/sentences/${index}/open`,
        undefined,
        { timeoutMs: 30_000 },
    );

/** Replaces the last try of this sentence. The best score never goes down. */
export const saveSentence = (
    clipId: string,
    index: number,
    sentence: WrittenSentence,
) =>
    http.write<SentenceResult>(
        'POST',
        `${at(clipId)}/sentences/${index}/dictation`,
        sentence,
    );

export const scoreSpeech = (clipId: string, index: number, wav: Uint8Array) =>
    http.write<SpokenSentence>(
        'POST',
        `${at(clipId)}/sentences/${index}/shadowing`,
        wav,
        // Scoring listens to all of it.
        { timeoutMs: 30_000 },
    );
