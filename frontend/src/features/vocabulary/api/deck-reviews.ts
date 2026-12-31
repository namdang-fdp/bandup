import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type WaitingDeck = Schemas['WaitingDeckResponse'];
export type TestParts = Schemas['TestPartsResponse'];
export type LinkDeck = Schemas['LinkDeckRequest'];
export type SubmittedDeck = Schemas['SubmittedDeckResponse'];
export type DeckStep = Schemas['DeckReviewResponse'];
export type DeckFlag = Schemas['DeckFlagResponse'];
export type ReportDeck = Schemas['ReportDeckRequest'];

type Page = { page: number; size: number };
type Listed<T> = { data: T[]; meta: { total: number } };

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const mine = (id: string) => `/decks/${encodeURIComponent(id)}`;
const at = (id: string) => `/admin/decks/${encodeURIComponent(id)}`;
const flag = (id: string) => `/admin/deck-flags/${encodeURIComponent(id)}`;

/** Asks for the deck as it is now to be shared. */
export const submitDeck = (id: string) => apiClient.post(`${mine(id)}/submit`);

export const withdrawDeck = (id: string) =>
    apiClient.post(`${mine(id)}/withdraw`);

/** Every step oldest first, without who reviewed. */
export const listSteps = (id: string) =>
    apiClient.get<{ data: DeckStep[] }>(`${mine(id)}/reviews`).then(unwrap);

export const reportDeck = (id: string, body: ReportDeck) =>
    apiClient.post(`/shared-decks/${encodeURIComponent(id)}/flags`, body);

/** Decks that wait for a review, oldest first. */
export const listWaiting = (params: Page) =>
    apiClient
        .get<Listed<WaitingDeck>>('/admin/decks', { params })
        .then(({ data }) => data);

export const getSubmitted = (id: string) =>
    apiClient.get<{ data: SubmittedDeck }>(at(id)).then(unwrap);

/** The published tests a deck can belong to, with their parts. */
export const listTestParts = (examCode: 'IELTS' | 'VSTEP') =>
    apiClient
        .get<{ data: TestParts[] }>('/tests/parts', { params: { examCode } })
        .then(unwrap);

/** The part the words come from. Without one the deck belongs to none. */
export const linkDeck = (id: string, body: LinkDeck) =>
    apiClient
        .put<{ data: SubmittedDeck }>(`${at(id)}/reading`, body)
        .then(unwrap);

/** Fails with DECK_OUTDATED when the owner sent the deck again. */
export const publishDeck = (id: string, submissionId: string) =>
    apiClient.post(`${at(id)}/publish`, { submissionId });

export const returnDeck = (id: string, submissionId: string, note: string) =>
    apiClient.post(`${at(id)}/return`, { submissionId, note });

export const archiveDeck = (id: string, note: string) =>
    apiClient.post(`${at(id)}/archive`, { note });

/** Open reports, the most urgent first. */
export const listFlags = (params: Page) =>
    apiClient
        .get<Listed<DeckFlag>>('/admin/deck-flags', { params })
        .then(({ data }) => data);

export const resolveFlag = (id: string) =>
    apiClient.post(`${flag(id)}/resolve`);

export const dismissFlag = (id: string) =>
    apiClient.post(`${flag(id)}/dismiss`);
