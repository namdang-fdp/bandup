import { useFormatter, useLocale, useTranslations } from 'next-intl';

/** Numbers and times of the admin area, said the same way on every page. */
export function useFormats() {
    const t = useTranslations('admin.unit');
    const format = useFormatter();
    const locale = useLocale();
    const number = (value: number) =>
        format.number(value, { maximumFractionDigits: 1 });
    const short = (value: number) =>
        format.number(value, { notation: 'compact', maximumFractionDigits: 1 });
    return {
        number,
        short,
        usd: (value: number) =>
            `$${format.number(value, {
                minimumFractionDigits: value && value < 1000 ? 2 : 0,
                // A call costs less than a cent.
                maximumFractionDigits: value && value < 0.01 ? 4 : 2,
            })}`,
        vnd: (value: number) =>
            `${format.number(Math.round(value))}${locale === 'vi' ? '₫' : ' VND'}`,
        percent: (part: number, whole: number) =>
            whole
                ? format.number(part / whole, {
                      style: 'percent',
                      maximumFractionDigits: part / whole < 0.1 ? 1 : 0,
                  })
                : '0%',
        ms: (value: number) =>
            value < 1000
                ? t('ms', { count: value })
                : t('seconds', { count: number(value / 1000) }),
        /** How long, in the two largest units. */
        span: (seconds: number) => {
            const minutes = Math.round(seconds / 60);
            if (minutes < 1) return t('underMinute');
            if (minutes < 60) return t('minutes', { count: minutes });
            const hours = Math.floor(minutes / 60);
            return minutes % 60 && hours < 10
                ? t('hoursMinutes', { hours, minutes: minutes % 60 })
                : t('hours', { count: hours });
        },
        bytes: (value: number) =>
            value >= 1e9
                ? `${number(value / 1e9)} GB`
                : `${number(value / 1e6)} MB`,
        /** A calendar day of the server, which has no time of its own. */
        day: (day: string, long = false) =>
            format.dateTime(
                new Date(`${day}T00:00:00+07:00`),
                long
                    ? { weekday: 'long', day: 'numeric', month: 'long' }
                    : { day: 'numeric', month: 'numeric' },
            ),
        date: (time: string) =>
            format.dateTime(new Date(time), {
                day: 'numeric',
                month: 'numeric',
                year: 'numeric',
            }),
        time: (time: string) =>
            format.dateTime(new Date(time), {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
            }),
        ago: (time: string, now: Date) =>
            now.getTime() - Date.parse(time) < 60_000
                ? t('now')
                : format.relativeTime(new Date(time), now),
    };
}
