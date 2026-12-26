import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Room = Schemas['RoomResponse'];
export type RoomCard = Schemas['RoomCardResponse'];
export type RoomPerson = Schemas['RoomPersonResponse'];
export type RoomGuest = Schemas['RoomGuestResponse'];
export type RoomDraft = Schemas['SaveRoomRequest'];
export type RoomPrivacy = Room['privacy'];
export type Activity = NonNullable<RoomPerson['activity']>;
export type Friend = Schemas['FriendResponse'];

export const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

type Page = { page: number; size: number; total: number };

export const listRooms = (view: 'MINE' | 'INVITED') =>
    apiClient
        .get<{ data: RoomCard[] }>('/rooms', { params: { view } })
        .then(unwrap);

export const discoverRooms = (q: string, page: number) =>
    apiClient
        .get<{ data: RoomCard[]; meta: Page }>('/rooms', {
            params: { view: 'DISCOVER', q: q || undefined, page },
        })
        .then(({ data }) => ({ rooms: data.data, ...data.meta }));

export const getRoom = (id: string) =>
    apiClient.get<{ data: Room }>(`/rooms/${id}`).then(unwrap);

export const findRoom = (code: string) =>
    apiClient
        .get<{ data: RoomCard }>(`/rooms/codes/${encodeURIComponent(code)}`)
        .then(unwrap);

export const openRoom = (draft: RoomDraft) =>
    apiClient.post<{ data: Room }>('/rooms', draft).then(unwrap);

export const changeRoom = (id: string, draft: RoomDraft) =>
    apiClient.put<{ data: Room }>(`/rooms/${id}`, draft).then(unwrap);

export const closeRoom = (id: string) => apiClient.delete(`/rooms/${id}`);

export const joinRoom = ({ id, code }: { id: string; code?: string }) =>
    apiClient
        .post<{ data: Room }>(`/rooms/${id}/join`, { code: code ?? null })
        .then(unwrap);

export const renewCode = (id: string) =>
    apiClient.put<{ data: Room }>(`/rooms/${id}/code`).then(unwrap);

export const getPeople = (id: string) =>
    apiClient.get<{ data: RoomPerson[] }>(`/rooms/${id}/people`).then(unwrap);

/** With the own id this leaves the room. */
export const removePerson = (id: string, userId: string, ban = false) =>
    apiClient.delete(`/rooms/${id}/people/${userId}`, {
        params: ban ? { ban } : undefined,
    });

export const handOver = (id: string, userId: string) =>
    apiClient.put(`/rooms/${id}/host`, { userId });

export const getBans = (id: string) =>
    apiClient.get<{ data: RoomGuest[] }>(`/rooms/${id}/bans`).then(unwrap);

export const liftBan = (id: string, userId: string) =>
    apiClient.delete(`/rooms/${id}/bans/${userId}`);

export const getInvites = (id: string) =>
    apiClient.get<{ data: RoomGuest[] }>(`/rooms/${id}/invites`).then(unwrap);

export const invite = (id: string, userId: string) =>
    apiClient.put(`/rooms/${id}/invites/${userId}`);

/** Declines an own invitation, or takes back one the reader sent. */
export const dropInvite = (id: string, userId: string) =>
    apiClient.delete(`/rooms/${id}/invites/${userId}`);

export const getFriends = () =>
    apiClient.get<{ data: Friend[] }>('/friends').then(unwrap);
