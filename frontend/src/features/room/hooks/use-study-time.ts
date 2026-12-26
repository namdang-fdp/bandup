import { useTranslations } from 'next-intl';
import { toSpan } from '../utils/clock';

/** 3 giờ 20 phút, or the short 3h20 for narrow places. */
export function useStudyTime() {
    const t = useTranslations('room.time');
    return (seconds: number) => {
        const { hours, minutes } = toSpan(seconds);
        if (!hours && !minutes && seconds > 0) return t('little');
        if (!hours) return t('minutes', { minutes });
        return minutes ? t('both', { hours, minutes }) : t('hours', { hours });
    };
}
