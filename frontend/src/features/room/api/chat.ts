import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { unwrap } from './rooms';

type Schemas = components['schemas'];
export type Message = Schemas['MessageResponse'];
export type Reaction = Schemas['MessageReactionResponse']['kind'];
export type MessageDraft = {
    clientId: string;
    content: string;
    replyToId: string | null;
};

const path = (roomId: string, id = '') =>
    `/rooms/${roomId}/messages${id && `/${id}`}`;

/** Newest first. A page that is not full is the last one. */
export const pageSize = 50;
export const getMessages = (roomId: string, before?: string) =>
    apiClient
        .get<{ data: Message[] }>(path(roomId), { params: { before } })
        .then(unwrap);

export const sendMessage = (roomId: string, draft: MessageDraft) =>
    apiClient.post<{ data: Message }>(path(roomId), draft).then(unwrap);

export const editMessage = (roomId: string, id: string, content: string) =>
    apiClient
        .put<{ data: Message }>(path(roomId, id), { content })
        .then(unwrap);

export const deleteMessage = (roomId: string, id: string) =>
    apiClient.delete(path(roomId, id));

export const react = (roomId: string, id: string, kind: Reaction | null) =>
    apiClient
        .put<{ data: Message }>(`${path(roomId, id)}/reaction`, { kind })
        .then(unwrap);

export const markRead = (roomId: string, messageId: string) =>
    apiClient.put(`/rooms/${roomId}/read`, { messageId });
