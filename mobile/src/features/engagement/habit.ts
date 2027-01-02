import type { Habit, SaveHabit } from './api';

/** The choices of habit-fields.tsx of the site, which are those the server takes. */
export const goals = [10, 20, 40] as const;
/** Every half hour from 05:00 to 23:00. */
export const times = Array.from({ length: 37 }, (_, step) => {
    const minutes = 5 * 60 + step * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`;
});

export const toHabitForm = (habit: Habit): SaveHabit => ({
    goalMinutes: habit.goalMinutes ?? 20,
    reminderEnabled: habit.reminderEnabled,
    reminderTime: habit.reminderTime ?? '20:00',
});
