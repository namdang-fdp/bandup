import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { unwrap } from './rooms';

type Schemas = components['schemas'];
export type Timer = Schemas['TimerResponse'];
export type TimerAction = Schemas['TimerActionRequest']['action'];
export type TimerSettings = Required<Schemas['TimerSettingsRequest']>;
export type Study = Schemas['StudyResponse'];
export type Task = Schemas['TaskResponse'];
export type TaskDraft = { title: string; day: string; roomId: string | null };
export type SharedTask = Schemas['SharedTaskResponse'];

export const getTimer = (roomId: string) =>
    apiClient.get<{ data: Timer }>(`/rooms/${roomId}/timer`).then(unwrap);

export const pressTimer = (
    roomId: string,
    action: TimerAction,
    version: number,
) =>
    apiClient
        .post<{ data: Timer }>(`/rooms/${roomId}/timer`, { action, version })
        .then(unwrap);

export const setTimer = (roomId: string, settings: TimerSettings) =>
    apiClient
        .put<{ data: Timer }>(`/rooms/${roomId}/timer`, settings)
        .then(unwrap);

export const getStudy = () =>
    apiClient.get<{ data: Study }>('/study').then(unwrap);

export const pressAlone = (action: TimerAction, version: number) =>
    apiClient
        .post<{ data: Study }>('/study/timer', { action, version })
        .then(unwrap);

export const setAlone = (settings: TimerSettings) =>
    apiClient.put<{ data: Study }>('/study/timer', settings).then(unwrap);

export const getTasks = (day: string) =>
    apiClient
        .get<{ data: Task[] }>('/study/tasks', { params: { day } })
        .then(unwrap);

export const addTask = (draft: TaskDraft) =>
    apiClient.post<{ data: Task }>('/study/tasks', draft).then(unwrap);

export const saveTask = ({ id, ...task }: Task) =>
    apiClient.put<{ data: Task }>(`/study/tasks/${id}`, task).then(unwrap);

export const deleteTask = (id: string) =>
    apiClient.delete(`/study/tasks/${id}`);

export const getSharedTasks = (roomId: string) =>
    apiClient
        .get<{ data: SharedTask[] }>(`/rooms/${roomId}/tasks`)
        .then(unwrap);
