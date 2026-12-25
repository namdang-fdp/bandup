'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { IconTile, skillLooks } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { PlacementPart } from '../api/attempts';
import { useTests } from '../hooks/use-attempts';
import {
    useChoosePaper,
    usePlacement,
    useStartPlacement,
} from '../hooks/use-placement';

const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** One short test for each skill that has a paper. Nothing at all without one. */
export function QuickTest() {
    const t = useTranslations('placement.test');
    const { targetExam } = useAccount().profile;
    const message = useErrorMessage();
    const placement = usePlacement();
    const start = useStartPlacement();
    // Its score is one of VSTEP, which says little about IELTS.
    if (targetExam === 'IELTS') return null;
    if (placement.data?.parts.length === 0) return null;
    return (
        <ListState query={placement} rows={2}>
            {({ parts }) => (
                <Card
                    role="region"
                    aria-labelledby="quick-test"
                    className="gap-4 px-5 py-5 md:px-7 md:py-6"
                >
                    <div>
                        <h2 id="quick-test" className="text-2xl">
                            {t('title')}
                        </h2>
                        <p className="text-muted-foreground font-semibold text-pretty">
                            {t('text', {
                                minutes: minutes(
                                    parts.reduce(
                                        (sum, part) =>
                                            sum + part.durationSeconds,
                                        0,
                                    ),
                                ),
                            })}
                        </p>
                    </div>
                    <ul className="divide-y">
                        {parts.map((part) => (
                            <Part key={part.skill} part={part} start={start} />
                        ))}
                    </ul>
                    <FormError>{start.error && message(start.error)}</FormError>
                </Card>
            )}
        </ListState>
    );
}

function Part({
    part: { skill, status, score, attemptId, questionCount, durationSeconds },
    start,
}: {
    part: PlacementPart;
    start: ReturnType<typeof useStartPlacement>;
}) {
    const t = useTranslations('placement.test');
    const content = useTranslations('content');
    const name = content(`skill.${skill}`);
    const opening = start.isPending || start.isSuccess;
    const open = status === 'IN_PROGRESS';
    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 last:pb-0">
            <IconTile {...skillLooks[skill]} />
            <div className="min-w-0 flex-1 basis-40">
                <h3 className="text-lg font-bold">{name}</h3>
                <p className="text-muted-foreground text-sm font-semibold text-pretty">
                    {status === 'SEEN'
                        ? t('seen')
                        : t('about', {
                              count: questionCount,
                              minutes: minutes(durationSeconds),
                          })}
                </p>
            </div>
            {status === 'DONE' && (
                <>
                    <p className="font-extrabold tabular-nums">
                        {score !== null &&
                            t('score', { score: score.toFixed(1) })}
                    </p>
                    <Button asChild variant="outline">
                        <Link
                            href={`/attempts/${attemptId}/result`}
                            aria-label={t('lookOne', { skill: name })}
                        >
                            {t('look')}
                        </Link>
                    </Button>
                </>
            )}
            {(open || status === 'READY') && (
                <MorphButton
                    className="max-sm:w-full"
                    phase={
                        opening && start.variables === skill ? 'busy' : 'idle'
                    }
                    busyLabel={t('starting')}
                    aria-label={t(open ? 'resumeOne' : 'startOne', {
                        skill: name,
                    })}
                    onClick={() => !opening && start.mutate(skill)}
                >
                    {t(open ? 'resume' : 'start')}
                </MorphButton>
            )}
        </li>
    );
}

/** Which tests are used, for those who may publish. */
export function PlacementPapers() {
    const t = useTranslations('placement.papers');
    const { permissions } = useAccount().session;
    if (!permissions.includes('content:publish')) return null;
    return (
        <Card
            role="region"
            aria-labelledby="placement-papers"
            className="gap-5 px-5 py-5 md:px-7 md:py-6"
        >
            <div>
                <h2 id="placement-papers" className="text-2xl">
                    {t('title')}
                </h2>
                <p className="text-muted-foreground font-semibold text-pretty">
                    {t('text')}
                </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
                <Paper skill="LISTENING" />
                <Paper skill="READING" />
            </div>
        </Card>
    );
}

const none = 'NONE';

function Paper({ skill }: { skill: PlacementPart['skill'] }) {
    const t = useTranslations('placement.papers');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const placement = usePlacement();
    // shortcut: the newest 50 fit, search by title once there are more.
    const tests = useTests({
        examCode: 'VSTEP',
        kind: 'PART',
        skill,
        size: 50,
    });
    const choose = useChoosePaper();
    const used = placement.data?.parts.find((part) => part.skill === skill);
    const error = choose.error ?? tests.error ?? placement.error;
    return (
        <div className="grid min-w-0 content-start gap-2">
            <Label htmlFor={`paper-${skill}`}>
                {content(`skill.${skill}`)}
            </Label>
            <Select
                value={
                    choose.isPending
                        ? (choose.variables.testId ?? none)
                        : (used?.testId ?? none)
                }
                onValueChange={(value) =>
                    choose.mutate({
                        skill,
                        testId: value === none ? null : value,
                    })
                }
            >
                <SelectTrigger id={`paper-${skill}`} className="w-full min-w-0">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={none}>{t('none')}</SelectItem>
                    {tests.data?.data.map(({ id, title }) => (
                        <SelectItem key={id} value={id}>
                            {title}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <FormError>{error && message(error)}</FormError>
        </div>
    );
}
