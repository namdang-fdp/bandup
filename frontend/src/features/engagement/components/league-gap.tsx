import { useTranslations } from 'next-intl';
import type { LeagueRow } from '../api/league';

/** What it takes to pass the learner right above. Equal XP is an equal rank, so one more is needed. */
export function Gap({ board }: { board: LeagueRow[] }) {
    const t = useTranslations('league');
    const me = board.find((row) => row.me);
    if (!me) return null;
    const above = board.findLast(({ xp }) => xp > me.xp);
    return (
        <p className="text-brand-text font-semibold text-pretty">
            {above
                ? t('gap', {
                      xp: above.xp - me.xp + 1,
                      name: above.displayName,
                  })
                : me.xp > 0
                  ? t('lead')
                  : t('begin')}
        </p>
    );
}
