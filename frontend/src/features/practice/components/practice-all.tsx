import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { Shelf, ShelfItem, shelfSize } from '@/components/shelf';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useProgress } from '@/features/analytics/hooks/use-analytics';
import { weakestFirst } from '@/features/analytics/utils/weakest';
import type { ExamCode, Skill } from '@/lib/exam/exam-structure';
import type { TestParts } from '../api/attempts';
import { useReturns } from '../hooks/use-attempt-words';
import { useAttempts } from '../hooks/use-attempts';
import { usePartText } from '../hooks/use-part-text';
import {
    suggestions,
    unitKey,
    unitsOf,
    type Reason,
    type takenBy,
    type Unit,
} from '../utils/parts';
import { OpenAttempt } from './open-attempt';
import { PartCard, UnitCover } from './part-card';

const shelves = ['READING', 'LISTENING', 'WRITING'] satisfies Skill[];

/** Nothing while it loads or fails: the tests below matter more. */
export function Unfinished() {
    const t = useTranslations('practice');
    const { data } = useAttempts({ status: ['IN_PROGRESS'], size: 1 });
    const attempt = data?.data[0];
    if (!attempt) return null;
    const more = data.meta.total - 1;
    return (
        <div className="grid gap-2">
            <OpenAttempt
                attempt={attempt}
                title={t('resumeTitle', { title: attempt.testTitle ?? '' })}
            />
            {more > 0 && (
                <Button
                    variant="link"
                    asChild
                    className="justify-self-start px-2"
                >
                    <Link href="/attempts?status=IN_PROGRESS">
                        {t('moreOpen', { count: more })}
                    </Link>
                </Button>
            )}
        </div>
    );
}

/** When the skill was last handed in: null for never, undefined while it is not known. */
function useLast(skill: Skill) {
    const query = useAttempts({
        status: ['SUBMITTED', 'GRADED'],
        skill,
        size: 1,
    });
    return {
        pending: query.isPending,
        at: query.data && (query.data.data[0]?.submittedAt ?? null),
    };
}

type Props = {
    tests: TestParts[];
    taken: ReturnType<typeof takenBy>;
    examCode: ExamCode;
    onOpen: (unit: Unit) => void;
};

/** One thing to do today, with the reason when there is a real one. */
export function Today({ tests, taken, examCode, onOpen }: Props) {
    const t = useTranslations('practice');
    const content = useTranslations('content');
    const { date } = useExamText();
    const text = usePartText();
    const progress = useProgress({ exam: examCode });
    const last = {
        LISTENING: useLast('LISTENING'),
        READING: useLast('READING'),
        WRITING: useLast('WRITING'),
    };
    const returns = useReturns();
    const [step, setStep] = useState(0);
    // The suggestion must not change under the hand while the rest arrives.
    if (
        progress.isPending ||
        returns.isPending ||
        Object.values(last).some((s) => s.pending)
    )
        return null;
    const list = suggestions(
        tests,
        taken,
        progress.data?.exam === examCode
            ? weakestFirst(progress.data.skills)
            : [],
        Object.fromEntries(
            Object.entries(last).flatMap(([skill, { at }]) =>
                at === undefined ? [] : [[skill, at]],
            ),
        ),
        returns.data,
    );
    const suggested = list[step % (list.length || 1)];
    if (!suggested) return null;
    const { unit, reason } = suggested;
    const { skill } = unit.parts[0];
    const why = (reason: Reason) => {
        if (reason.kind === 'KNOWN') return t('words.ready', reason);
        if (reason.kind === 'WEAK') return t('list.reasonWeak', reason);
        const name = content(`skill.${reason.skill}`);
        return reason.kind === 'NEVER'
            ? t('list.reasonNever', { skill: name })
            : t('list.reasonLongAgo', { skill: name, date: date(reason.at) });
    };
    return (
        <section className="grid gap-3">
            <h2 className="text-2xl">{t('list.today')}</h2>
            <Card className="gap-0 overflow-hidden p-0 md:grid md:grid-cols-[1fr_1.15fr]">
                <UnitCover unit={unit} className="md:aspect-auto md:min-h-56" />
                <div className="grid content-center gap-3 p-6">
                    <div>
                        <h3 className="text-2xl font-extrabold break-words">
                            {text.titles(unit).join(' · ')}
                        </h3>
                        <p className="text-muted-foreground text-sm font-semibold">
                            {[
                                content(`skill.${skill}`),
                                text.minutes(examCode, unit.parts),
                            ].join(' · ')}
                        </p>
                    </div>
                    <p className="bg-accent rounded-2xl px-4 py-2 font-semibold">
                        {why(reason)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button size="lg" onClick={() => onOpen(unit)}>
                            {t('start.start')}
                        </Button>
                        {list.length > 1 && (
                            <Button
                                variant="link"
                                onClick={() => setStep(step + 1)}
                            >
                                {t('list.another')}
                            </Button>
                        )}
                    </div>
                </div>
            </Card>
        </section>
    );
}

/** For each skill a row to scroll of what is not done yet, or of everything once all is done. */
export function Shelves({
    tests,
    taken,
    examCode,
    onOpen,
    onSeeAll,
}: Props & { onSeeAll: (skill: Skill) => void }) {
    const t = useTranslations('practice.list');
    const all = shelves.map((skill) => ({
        skill,
        units: unitsOf(tests, skill, [], taken),
    }));
    const finished = all.every(({ units }) => units.every(({ done }) => done));
    const rows = all.map(({ skill, units: every }) => {
        const units = finished ? every : every.filter(({ done }) => !done);
        return units.length ? (
            <SkillShelf
                key={skill}
                skill={skill}
                units={units}
                examCode={examCode}
                onOpen={onOpen}
                onSeeAll={() => onSeeAll(skill)}
            />
        ) : null;
    });
    return (
        <>
            {finished && (
                <h2 className="text-2xl">{t('allDone', { exam: examCode })}</h2>
            )}
            {rows}
        </>
    );
}

function SkillShelf({
    skill,
    units,
    examCode,
    onOpen,
    onSeeAll,
}: {
    skill: Skill;
    units: Unit[];
    examCode: ExamCode;
    onOpen: (unit: Unit) => void;
    onSeeAll: () => void;
}) {
    const t = useTranslations('practice.list');
    const seeAll = useTranslations('shelf')('seeAll');
    const name = useTranslations('content.skill')(skill);
    return (
        <Shelf
            name={name}
            count={t('count', { count: units.length })}
            action={
                <Button
                    variant="link"
                    className="px-2"
                    aria-label={`${seeAll}: ${name}`}
                    onClick={onSeeAll}
                >
                    {seeAll}
                </Button>
            }
        >
            {units.slice(0, shelfSize).map((unit) => (
                <ShelfItem key={unitKey(unit)}>
                    <PartCard
                        unit={unit}
                        examCode={examCode}
                        onOpen={() => onOpen(unit)}
                    />
                </ShelfItem>
            ))}
        </Shelf>
    );
}
