import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { unwrap } from './rooms';

type Schemas = components['schemas'];
export type StudyStats = Schemas['StudyStatsResponse'];
export type RoomRank = Schemas['RoomRankResponse'];

export const getStats = () =>
    apiClient.get<{ data: StudyStats }>('/study/stats').then(unwrap);

export const getRanking = (roomId: string) =>
    apiClient
        .get<{ data: RoomRank[] }>(`/rooms/${roomId}/ranking`)
        .then(unwrap);
