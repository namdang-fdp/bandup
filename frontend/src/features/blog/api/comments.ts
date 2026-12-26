import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { unwrap, type Page } from './feedback';

export type Comment = components['schemas']['CommentResponse'];
export type Thread = components['schemas']['CommentThreadResponse'];
export type Order = 'NEWEST' | 'OLDEST';
/** What the comments are below. */
export type Target = { kind: 'post' | 'test'; id: string };

const pathOf = ({ kind, id }: Target) =>
    kind === 'post' ? `/blog/posts/${id}/comments` : `/tests/${id}/comments`;

export const commentsPerPage = 20;

export const getThread = (target: Target, order: Order, page: number) =>
    apiClient
        .get<{ data: Thread }>(pathOf(target), {
            params: { order, page, size: commentsPerPage },
        })
        .then(unwrap);

export const getAnswers = (commentId: string, page: number) =>
    apiClient
        .get<Page<Comment>>(`/comments/${commentId}/replies`, {
            params: { page, size: commentsPerPage },
        })
        .then(({ data }) => data);

export const addComment = (
    target: Target,
    body: { text: string; parentId?: string; partCode?: string },
) => apiClient.post<{ data: Comment }>(pathOf(target), body).then(unwrap);

export const editComment = (id: string, text: string) =>
    apiClient.put<{ data: Comment }>(`/comments/${id}`, { text }).then(unwrap);

export const deleteComment = (id: string) =>
    apiClient.delete(`/comments/${id}`);

export const hideComment = (id: string, hidden: boolean) =>
    apiClient.put(`/admin/comments/${id}/hidden`, { on: hidden });
