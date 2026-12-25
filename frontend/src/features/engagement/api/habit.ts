import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Habit = Schemas['HabitResponse'];
export type HabitDay = Schemas['HabitDay'];
export type SaveHabit = Schemas['UpdateHabitRequest'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

export const getHabit = () =>
    apiClient.get<{ data: Habit }>('/habit').then(unwrap);

export const saveHabit = (body: SaveHabit) =>
    apiClient.put<{ data: Habit }>('/habit/settings', body).then(unwrap);

/** Works without a session. Spring does not say whether it knew the token. */
export const turnRemindersOff = (token: string) =>
    apiClient.post('/reminders/unsubscribe', null, { params: { token } });
