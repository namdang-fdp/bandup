import { http } from '~/lib/api/client';
import type { components } from '~/lib/api/schema';

type Schemas = components['schemas'];
export type Habit = Schemas['HabitResponse'];
export type HabitDay = Schemas['HabitDay'];
export type SaveHabit = Schemas['UpdateHabitRequest'];
export type Achievements = Schemas['AchievementsResponse'];
export type Badge = Schemas['BadgeProgress'];

export const getHabit = () => http.get<Habit>('/habit');
export const saveHabit = (body: SaveHabit) =>
    http.write<Habit>('PUT', '/habit/settings', body);
export const getAchievements = () => http.get<Achievements>('/achievements');
