import { useQuery } from '@tanstack/react-query';
import * as api from '../api/stats';
import { roomKeys, studyKeys } from './keys';

export const useStats = () =>
    useQuery({ queryKey: studyKeys.stats, queryFn: api.getStats });

/** Minutes are added all the time while people study, so it looks again on its own. */
export const useRanking = (roomId: string) =>
    useQuery({
        queryKey: roomKeys.ranking(roomId),
        queryFn: () => api.getRanking(roomId),
        refetchInterval: 60_000,
    });
