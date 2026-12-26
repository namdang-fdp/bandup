/** Today as 2026-12-26, where the learner lives. */
export const today = (timeZone: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());

export function addDays(day: string, days: number) {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

/** For showing a day of the calendar, which has no time zone. */
export const dayText = (day: string, locale: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, {
        timeZone: 'UTC',
        weekday: 'long',
        day: 'numeric',
        month: 'numeric',
    });

/** What an input of the type datetime-local wants, in the time zone of the browser. */
export function toLocalInput(date: Date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
}

/** The next full hour that leaves a quarter to get ready. */
export function nextHour(now: number) {
    const date = new Date(now + 15 * 60_000);
    date.setMinutes(0, 0, 0);
    date.setHours(date.getHours() + 1);
    return date;
}
