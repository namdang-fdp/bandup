import { useFormatter, useTranslations } from 'use-intl';

/** "14:05 hôm nay", or "14:05, 03/12/2026". */
export function useWhen() {
    const t = useTranslations('practice');
    const format = useFormatter();
    const day = (moment: Date) =>
        format.dateTime(moment, {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    return (moment: string) => {
        const at = new Date(moment);
        const time = format.dateTime(at, {
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        });
        const date = day(at);
        return date === day(new Date())
            ? t('today', { time })
            : t('onDay', { time, date });
    };
}
