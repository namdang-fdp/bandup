import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { sendToStorage } from '@/lib/api/storage';
import { unwrap, type Page } from './feedback';

type Schemas = components['schemas'];
export type PostDraft = Schemas['PostDraftResponse'];
export type MyPost = Schemas['MyPostResponse'];
export type PostStatus = PostDraft['status'];
export type Picture = Schemas['PostPictureResponse'];
export type Problem = PostDraft['problems'][number];
export type Step = Schemas['PostStepResponse'];
export type Stats = Schemas['PostStatsResponse'];
export type Tag = Schemas['TagResponse'];
export type Report = Schemas['ReportResponse'];
/** Without the raw type of the text, which the generated one names after its response. */
export type SavePost = Schemas['SavePostRequest'];
/** `my`: the author's own. `admin`: what reviewers may see. */
export type Scope = 'my' | 'admin';

const roots = { my: '/my/posts', admin: '/admin/blog/posts' } as const;

export const listPosts = (
    scope: Scope,
    params: { status?: PostStatus; title?: string; page: number; size: number },
) =>
    apiClient
        .get<Page<MyPost>>(roots[scope], { params })
        .then(({ data }) => data);

export const getPost = (scope: Scope, id: string) =>
    apiClient.get<{ data: PostDraft }>(`${roots[scope]}/${id}`).then(unwrap);

export const createPost = () =>
    apiClient.post<{ data: PostDraft }>('/my/posts').then(unwrap);

export const savePost = (id: string, editVersion: number, body: SavePost) =>
    apiClient
        .put<{ data: PostDraft }>(`/my/posts/${id}`, body, {
            params: { editVersion },
        })
        .then(unwrap);

export const deletePost = (id: string) => apiClient.delete(`/my/posts/${id}`);

const step = (name: 'submit' | 'withdraw' | 'discard') => (id: string) =>
    apiClient.post<{ data: PostDraft }>(`/my/posts/${id}/${name}`).then(unwrap);
export const submitPost = step('submit');
export const withdrawPost = step('withdraw');
export const discardPost = step('discard');

/** The file goes straight to storage; Spring then takes out what the camera wrote. */
export async function addPicture(postId: string, file: Blob) {
    const form = await apiClient
        .post<{
            data: Schemas['PostUploadResponse'];
        }>(`/my/posts/${postId}/images/uploads`)
        .then(unwrap);
    await sendToStorage(form, file);
    return apiClient
        .post<{ data: Picture }>(`/my/posts/${postId}/images`, {
            uploadKey: form.key,
        })
        .then(unwrap);
}

export const getStats = (id: string) =>
    apiClient.get<{ data: Stats }>(`/my/posts/${id}/stats`).then(unwrap);

export const getTags = () =>
    apiClient.get<{ data: Tag[] }>('/blog/tags').then(unwrap);

export const publishPost = ({
    id,
    submissionId,
}: {
    id: string;
    submissionId: string;
}) => apiClient.post(`/admin/blog/posts/${id}/publish`, { submissionId });

export const returnPost = ({ id, note }: { id: string; note: string }) =>
    apiClient.post(`/admin/blog/posts/${id}/return`, { note });

export const removePost = ({ id, note }: { id: string; note: string }) =>
    apiClient.post(`/admin/blog/posts/${id}/remove`, { note });

export const switchPost = ({
    id,
    name,
    on,
}: {
    id: string;
    name: 'featured' | 'comments-locked';
    on: boolean;
}) => apiClient.put(`/admin/blog/posts/${id}/${name}`, { on });

export const createTag = (name: string) =>
    apiClient.post('/admin/blog/tags', { name });
export const renameTag = ({ id, name }: { id: string; name: string }) =>
    apiClient.put(`/admin/blog/tags/${id}`, { name });
export const deleteTag = (id: string) =>
    apiClient.delete(`/admin/blog/tags/${id}`);

export const getReports = (page: number, size: number) =>
    apiClient
        .get<Page<Report>>('/admin/blog/reports', { params: { page, size } })
        .then(({ data }) => data);
export const closeReport = ({
    id,
    as,
}: {
    id: string;
    as: 'resolve' | 'dismiss';
}) => apiClient.post(`/admin/blog/reports/${id}/${as}`);
