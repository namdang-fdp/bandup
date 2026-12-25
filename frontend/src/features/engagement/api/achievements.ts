import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Achievements = Schemas['AchievementsResponse'];
export type BadgeProgress = Schemas['BadgeProgress'];

export const getAchievements = () =>
    apiClient
        .get<{ data: Achievements }>('/achievements')
        .then(({ data }: AxiosResponse<{ data: Achievements }>) => data.data);
