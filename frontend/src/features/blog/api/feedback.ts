import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type PostForMe = Schemas['PostForMeResponse'];
export type Reaction = NonNullable<PostForMe['reaction']>;
export type Reactions = Schemas['PostReactionsResponse'];
export type PostSummary = Schemas['PostSummaryResponse'];
export type ReportReason = Schemas['BlogReportRequest']['reason'];
export type Page<Item> = { data: Item[]; meta: { total: number } };

export const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

export const countView = (postId: string) =>
    apiClient.post(`/blog/posts/${postId}/views`);

export const getPostForMe = (postId: string) =>
    apiClient.get<{ data: PostForMe }>(`/blog/posts/${postId}/me`).then(unwrap);

/** Null takes the reaction back. */
export const react = (postId: string, type: Reaction | null) =>
    type
        ? apiClient.put(`/blog/posts/${postId}/reaction`, { type })
        : apiClient.delete(`/blog/posts/${postId}/reaction`);

export const setSaved = (postId: string, saved: boolean) =>
    saved
        ? apiClient.put(`/blog/posts/${postId}/saved`)
        : apiClient.delete(`/blog/posts/${postId}/saved`);

export const getSavedPosts = (page: number, size: number) =>
    apiClient
        .get<Page<PostSummary>>('/my/saved-posts', { params: { page, size } })
        .then(({ data }) => data);

export const getPostsOf = (authorId: string, size: number) =>
    apiClient
        .get<Page<PostSummary>>('/blog/posts', { params: { authorId, size } })
        .then(({ data }) => data);

export const report = (
    target: { kind: 'post' | 'comment'; id: string },
    body: { reason: ReportReason; note?: string },
) =>
    apiClient.post(
        `${target.kind === 'post' ? '/blog/posts' : '/comments'}/${target.id}/reports`,
        body,
    );
