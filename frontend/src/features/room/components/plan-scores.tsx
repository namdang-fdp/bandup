import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import type { Plan, PlanScore } from '../api/plans';
import { usePlanActions, useScores, useSharable } from '../hooks/use-plans';

/** Only who chose to be here. Everybody takes their own score back whenever they like. */
export function PlanScores({ roomId, plan }: { roomId: string; plan: Plan }) {
    const t = useTranslations('room.plans');
    const scores = useScores(roomId, plan.id);
    const { data: attempt } = useSharable(roomId, plan);
    const { share } = usePlanActions(roomId);
    const shown = scores.data?.find(({ me }) => me);
    const newer = attempt && attempt.id !== shown?.attemptId;
    return (
        <section className="grid gap-2 border-t pt-3">
            <h4 className="text-sm font-bold">{t('scores')}</h4>
            <ListState query={scores} rows={1}>
                {(list) =>
                    list.length ? (
                        <ol className="grid gap-1.5">
                            {list.map((row) => (
                                <li
                                    key={row.userId}
                                    className="flex items-baseline gap-3 text-sm"
                                >
                                    <span className="min-w-0 flex-1 truncate font-semibold">
                                        {row.me ? t('me') : row.displayName}
                                    </span>
                                    <Score scores={row.scores} />
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="text-muted-foreground text-sm">
                            {t('noScores')}
                        </p>
                    )
                }
            </ListState>
            <div className="flex flex-wrap gap-2">
                {newer && (
                    <Button
                        size="sm"
                        disabled={share.isPending}
                        onClick={() =>
                            share.mutate({ id: plan.id, attemptId: attempt.id })
                        }
                    >
                        {t(shown ? 'shareNewer' : 'share')}
                    </Button>
                )}
                {shown && (
                    <Button
                        size="sm"
                        variant="ghost"
                        className="-ml-3"
                        disabled={share.isPending}
                        onClick={() =>
                            share.mutate({ id: plan.id, attemptId: null })
                        }
                    >
                        {t('unshare')}
                    </Button>
                )}
            </div>
            {!newer && !shown && attempt === null && (
                <p className="text-muted-foreground text-xs">
                    {t('shareLater')}
                </p>
            )}
        </section>
    );
}

function Score({ scores }: { scores: PlanScore['scores'] }) {
    const t = useTranslations('room.plans');
    const skills = useTranslations('content.skill');
    if (!scores.length)
        return <span className="text-muted-foreground">{t('grading')}</span>;
    return (
        <span className="text-right tabular-nums">
            {scores.map(({ skill, rawScore, maxScore, scaledScore }) => (
                <span key={skill} className="ml-3 inline-block">
                    <span className="text-muted-foreground">
                        {skills(skill as 'READING')}{' '}
                    </span>
                    <b>
                        {scaledScore !== null
                            ? scaledScore.toFixed(1)
                            : `${rawScore}/${maxScore}`}
                    </b>
                </span>
            ))}
        </span>
    );
}
