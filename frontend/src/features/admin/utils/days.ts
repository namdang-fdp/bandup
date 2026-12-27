import type { Days } from '../api/admin';

/** Days here are those of Vietnam, like everywhere in Spring. */
const today = () =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
        new Date(),
    );

export const shift = (day: string, by: number) => {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + by);
    return date.toISOString().slice(0, 10);
};

export const ranges = ['month', '7', '30', '90'] as const;
export type Range = (typeof ranges)[number];

/** The last days with today, or this month until today. */
export function daysOf(range: Range): Days {
    const to = today();
    return {
        from:
            range === 'month'
                ? `${to.slice(0, 8)}01`
                : shift(to, 1 - Number(range)),
        to,
    };
}

/** Every day from the first to the last. */
export function eachDay({ from, to }: Days) {
    const days = [];
    for (let day = from; day <= to; day = shift(day, 1)) days.push(day);
    return days;
}

/** The whole chosen day in Vietnam. Nothing for no day. */
export const endOfDay = (day: string) =>
    day ? `${day}T23:59:59+07:00` : undefined;
