import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useRanking } from '../hooks/use-stats';
import { useStudyTime } from '../hooks/use-study-time';

/** Who has studied the most in this room this week. */
export function RankingCard({ roomId }: { roomId: string }) {
    const t = useTranslations('room.ranking');
    const ranking = useRanking(roomId);
    const time = useStudyTime();
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-xl">{t('title')}</h2>
                </CardTitle>
                <CardDescription>{t('text')}</CardDescription>
            </CardHeader>
            <CardContent>
                <ListState query={ranking} rows={1}>
                    {(list) =>
                        list.length ? (
                            <ol className="grid gap-1">
                                {list.map(
                                    (
                                        { userId, displayName, me, seconds },
                                        i,
                                    ) => (
                                        <li
                                            key={userId}
                                            className={cn(
                                                'flex items-center gap-3 rounded-xl px-3 py-2',
                                                me && 'bg-accent',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'font-heading w-6 shrink-0 text-center font-extrabold tabular-nums',
                                                    i < 3
                                                        ? 'text-brand-text'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {i + 1}
                                            </span>
                                            <span className="min-w-0 flex-1 truncate font-bold">
                                                {me
                                                    ? t('me', {
                                                          name: displayName,
                                                      })
                                                    : displayName}
                                            </span>
                                            <span className="text-muted-foreground shrink-0 text-sm font-semibold tabular-nums">
                                                {time(seconds)}
                                            </span>
                                        </li>
                                    ),
                                )}
                            </ol>
                        ) : (
                            <p className="text-muted-foreground text-sm font-semibold">
                                {t('none')}
                            </p>
                        )
                    }
                </ListState>
            </CardContent>
        </Card>
    );
}
