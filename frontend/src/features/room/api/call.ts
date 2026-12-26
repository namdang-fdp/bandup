import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { unwrap } from './rooms';

type Schemas = components['schemas'];
export type Call = Schemas['CallResponse'];
export type CallPerson = Schemas['CallPersonResponse'];
export type CallTrack = Schemas['CallTrackResponse'];
export type CallSource = CallTrack['source'];
export type CallQuality = Call['quality'];
export type CallSeat = Schemas['CallSeatResponse'];
export type CallView = Schemas['CallViewResponse'];

/** Where one page sits: every request about its media goes below this. */
export type Place = { roomId: string; seatId: string };

const seat = ({ roomId, seatId }: Place) =>
    `/rooms/${roomId}/call/seats/${seatId}`;

export const getCall = (roomId: string) =>
    apiClient.get<{ data: Call }>(`/rooms/${roomId}/call`).then(unwrap);

export const enterCall = (roomId: string) =>
    apiClient
        .post<{ data: CallSeat }>(`/rooms/${roomId}/call/seats`)
        .then(unwrap);

/** Arrives even when the page closes right after it. */
export const leaveCall = (place: Place) =>
    apiClient.delete(seat(place), {
        adapter: 'fetch',
        fetchOptions: { keepalive: true },
    });

export const keepSeat = (place: Place) => apiClient.post(`${seat(place)}/beat`);

export const sendTracks = (
    place: Place,
    sdp: string,
    tracks: { mid: string; source: CallSource }[],
) =>
    apiClient
        .post<{ data: Schemas['PublishResponse'] }>(`${seat(place)}/tracks`, {
            sdp,
            tracks,
        })
        .then(unwrap);

export const setTrackMuted = (place: Place, trackId: string, muted: boolean) =>
    apiClient.put(`${seat(place)}/tracks/${trackId}`, { muted });

export const getViews = (
    place: Place,
    tracks: { trackId: string; quality: CallQuality }[],
) =>
    apiClient
        .post<{ data: Schemas['SubscribeResponse'] }>(`${seat(place)}/views`, {
            tracks,
        })
        .then(unwrap);

export const setViewQuality = (
    place: Place,
    viewIds: string[],
    quality: CallQuality,
) =>
    apiClient
        .put<{ data: Schemas['ViewQualityResponse'] }>(`${seat(place)}/views`, {
            viewIds,
            quality,
        })
        .then(unwrap);

export const answerViews = (place: Place, sdp: string) =>
    apiClient.post(`${seat(place)}/answer`, { sdp });

export const closeMedia = (
    place: Place,
    sdp: string,
    ids: { trackIds?: string[]; viewIds?: string[] },
) =>
    apiClient
        .post<{ data: Schemas['CloseMediaResponse'] }>(`${seat(place)}/close`, {
            sdp,
            trackIds: [],
            viewIds: [],
            ...ids,
        })
        .then(unwrap);

export const silence = (roomId: string, userId: string, source: CallSource) =>
    apiClient.post(`/rooms/${roomId}/call/people/${userId}/silence`, {
        source,
    });

export const hidePerson = (roomId: string, userId: string) =>
    apiClient.put(`/rooms/${roomId}/call/hidden/${userId}`);

export const showPerson = (roomId: string, userId: string) =>
    apiClient.delete(`/rooms/${roomId}/call/hidden/${userId}`);

/** The same request the friends page sends. */
export const blockPerson = (userId: string) =>
    apiClient.put(`/friends/${userId}/block`);
