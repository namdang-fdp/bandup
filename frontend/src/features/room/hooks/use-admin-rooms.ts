import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import * as api from '../api/admin';
import { adminKeys } from './keys';
import { useToast } from './use-toast';

export const useTotals = () =>
    useQuery({
        queryKey: adminKeys.of('totals'),
        queryFn: api.getTotals,
        refetchInterval: 60_000,
    });

export const useAdminRooms = (filter: api.RoomFilter) =>
    useQuery({
        queryKey: adminKeys.of('rooms', filter),
        queryFn: () => api.listAdminRooms(filter),
        placeholderData: keepPreviousData,
    });

export const useReports = (filter: api.ReportFilter) =>
    useQuery({
        queryKey: adminKeys.of('reports', filter),
        queryFn: () => api.listReports(filter),
        placeholderData: keepPreviousData,
    });

export const useCallLocks = () =>
    useQuery({ queryKey: adminKeys.of('locks'), queryFn: api.listLocks });

export type Moderation =
    | { type: 'close'; roomId: string }
    | { type: 'handle'; reportId: string; status: api.ReportStatus }
    | { type: 'deleteMessage'; reportId: string }
    | { type: 'lock' | 'unlock'; userId: string };

/** Busy until the screen shows it. */
export function useModeration() {
    const queries = useQueryClient();
    const toast = useToast();
    return useMutation({
        mutationFn: async (action: Moderation) => {
            switch (action.type) {
                case 'close':
                    return api.closeAnyRoom(action.roomId);
                case 'handle':
                    return api.handleReport(action.reportId, action.status);
                case 'deleteMessage':
                    return api.deleteReported(action.reportId);
                case 'lock':
                    return api.lockCalls(action.userId, true);
                case 'unlock':
                    return api.lockCalls(action.userId, false);
            }
        },
        onError: toast.error,
        onSettled: () => queries.invalidateQueries({ queryKey: adminKeys.all }),
    });
}
