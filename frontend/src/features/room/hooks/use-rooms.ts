import {
    keepPreviousData,
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';
import * as api from '../api/rooms';
import { roomKeys } from './keys';
import { useToast } from './use-toast';

/** Clocks go on in rooms this page has no line to. */
const everyMinute = 60_000;

export const useRoomList = (view: 'MINE' | 'INVITED') =>
    useQuery({
        queryKey: roomKeys.list(view),
        queryFn: () => api.listRooms(view),
        refetchInterval: everyMinute,
    });

export const useDiscover = (q: string) =>
    useInfiniteQuery({
        queryKey: roomKeys.list('DISCOVER', q),
        queryFn: ({ pageParam }) => api.discoverRooms(q, pageParam),
        initialPageParam: 0,
        getNextPageParam: ({ page, size, total }) =>
            (page + 1) * size < total ? page + 1 : undefined,
        placeholderData: keepPreviousData,
        refetchInterval: everyMinute,
    });

export const useRoomByCode = (code: string) =>
    useQuery({
        queryKey: roomKeys.list('CODE', code),
        queryFn: () => api.findRoom(code),
        retry: false,
    });

export const useRoom = (id: string) =>
    useQuery({
        queryKey: roomKeys.detail(id),
        queryFn: () => api.getRoom(id),
        retry: (count, error) =>
            !(error instanceof ApiError && error.status === 404) && count < 2,
    });

export const usePeople = (id: string) =>
    useQuery({
        queryKey: roomKeys.people(id),
        queryFn: () => api.getPeople(id),
    });

export const useInvites = (id: string) =>
    useQuery({
        queryKey: roomKeys.invites(id),
        queryFn: () => api.getInvites(id),
    });

export const useBans = (id: string, enabled: boolean) =>
    useQuery({
        queryKey: roomKeys.bans(id),
        queryFn: () => api.getBans(id),
        enabled,
    });

/** The same list the friends page reads. */
export const useMyFriends = () =>
    useQuery({ queryKey: ['friends', 'list'], queryFn: api.getFriends });

export function useJoinRoom() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: api.joinRoom,
        onSuccess: (room) => {
            queries.setQueryData(roomKeys.detail(room.id), room);
            void queries.invalidateQueries({ queryKey: roomKeys.lists });
        },
    });
}

/** Opens a room, or changes the one with this id. */
export function useSaveRoom(id?: string) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: (draft: api.RoomDraft) =>
            id ? api.changeRoom(id, draft) : api.openRoom(draft),
        onSuccess: (room) => {
            queries.setQueryData(roomKeys.detail(room.id), room);
            void queries.invalidateQueries({ queryKey: roomKeys.lists });
        },
    });
}

/** What a host does to the room and its people. Busy until the screen shows it. */
export function useRoomAction(id: string) {
    const queries = useQueryClient();
    const toast = useToast();
    return useMutation({
        mutationFn: async (
            action:
                | { type: 'renewCode' | 'close' }
                | {
                      type:
                          | 'remove'
                          | 'ban'
                          | 'liftBan'
                          | 'handOver'
                          | 'invite'
                          | 'dropInvite';
                      userId: string;
                  },
        ) => {
            switch (action.type) {
                case 'renewCode':
                    return api.renewCode(id);
                case 'close':
                    return api.closeRoom(id);
                case 'remove':
                    return api.removePerson(id, action.userId);
                case 'ban':
                    return api.removePerson(id, action.userId, true);
                case 'liftBan':
                    return api.liftBan(id, action.userId);
                case 'handOver':
                    return api.handOver(id, action.userId);
                case 'invite':
                    return api.invite(id, action.userId);
                case 'dropInvite':
                    return api.dropInvite(id, action.userId);
            }
        },
        onError: toast.error,
        onSettled: (_, __, { type }) =>
            Promise.all([
                type !== 'close' &&
                    queries.invalidateQueries({ queryKey: roomKeys.room(id) }),
                queries.invalidateQueries({ queryKey: roomKeys.lists }),
            ]),
    });
}
