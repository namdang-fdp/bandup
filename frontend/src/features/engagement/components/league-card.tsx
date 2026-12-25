'use client';

import { Trophy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LearnerAvatar } from '@/components/learner-avatar';
import { ListState } from '@/components/list-state';
import { Tile, TileEmpty } from '@/components/tile';
import { cn } from '@/lib/utils';
import type { League } from '../api/league';
import { useLeague } from '../hooks/use-league';

/** The learner's own place this week, with whoever is right above and below. */
export function LeagueCard() {
    const t = useTranslations('league');
    const query = useLeague();
    return (
        <Tile
            look={{ icon: Trophy, color: 'bg-brand-soft text-brand-text' }}
            title={t('title')}
            link={{ href: '/league', text: t('open') }}
        >
            <ListState query={query} rows={1}>
                {(league) => <Place league={league} read={query.refetch} />}
            </ListState>
        </Tile>
    );
}

function Place({
    league: { state, board, missing },
    read,
}: {
    league: League;
    read: ReturnType<typeof useLeague>['refetch'];
}) {
    const t = useTranslations('league');
    const at = board.findIndex(({ me }) => me);
    const me = board[at];
    if (!me?.division)
        return state === 'HIDDEN' || state === 'OUT' ? (
            <TileEmpty
                text={t('invite')}
                href="/league"
                action={t('out.join')}
            />
        ) : (
            <p className="text-muted-foreground font-semibold text-pretty">
                {state === 'WAITING'
                    ? t('waiting.text', { count: missing ?? 0 })
                    : t('placing.title')}
            </p>
        );
    // Three rows, also at both ends of the board.
    const from = Math.max(0, Math.min(at - 1, board.length - 3));
    return (
        <>
            <p>
                <span className="font-heading block text-3xl leading-tight font-extrabold tabular-nums">
                    {t('place', { rank: me.rank, people: board.length })}
                </span>
                <span className="text-muted-foreground text-sm font-semibold">
                    {t('yours', { division: t(`division.${me.division}`) })}
                </span>
            </p>
            <ol className="grid gap-1">
                {board.slice(from, from + 3).map((row) => (
                    <li
                        key={row.id}
                        className={cn(
                            '-mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 font-semibold',
                            row.me && 'bg-brand-soft font-bold',
                        )}
                    >
                        <span className="w-5 text-center tabular-nums">
                            {row.rank}
                        </span>
                        <LearnerAvatar
                            id={row.id}
                            url={row.avatarUrl}
                            read={() =>
                                read().then(
                                    ({ data }) =>
                                        data?.board.find(
                                            ({ id }) => id === row.id,
                                        )?.avatarUrl ?? null,
                                )
                            }
                            size={32}
                            className="shrink-0"
                        />
                        <span className="min-w-0 flex-1 truncate">
                            {row.me ? t('row.me') : row.displayName}
                        </span>
                        <span className="text-sm tabular-nums">
                            {t('row.xp', { xp: row.xp })}
                        </span>
                    </li>
                ))}
            </ol>
        </>
    );
}
