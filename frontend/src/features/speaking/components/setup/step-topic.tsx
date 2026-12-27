import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { TestCover } from '@/components/covers/test-cover';
import { chip, useExamText } from '@/components/exam/exam-labels';
import { HelpTip } from '@/components/help-tip';
import { Segments } from '@/components/segments';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import type { TestSummary } from '../../api/speaking';
import { useSessions, useSpeakingTest } from '../../hooks/use-sessions';
import { topicOf } from '../../utils/topic';
import { useSpeakingUses } from '../uses-note';
import type { Choices } from './choices';

/** What to talk about. Only the topic: who has read the questions practises reading. */
export function StepTopic({
    tests,
    choices,
    onChange,
}: {
    tests: TestSummary[];
    choices: Choices;
    onChange: (changes: Partial<Choices>) => void;
}) {
    const t = useTranslations('speaking.setup');
    const { mode, testId } = choices;
    const exams = [...new Set(tests.map(({ examCode }) => examCode))];
    const [exam, setExam] = useState(
        () => tests.find(({ id }) => id === testId)?.examCode ?? exams[0],
    );
    const best = useBestScores();
    const shown = tests.filter(({ examCode }) => examCode === exam);
    return (
        <div className="grid gap-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex items-center gap-1.5">
                    <Segments
                        label={t('mode')}
                        value={mode}
                        items={[
                            { value: 'PRACTICE', text: t('practice') },
                            { value: 'EXAM', text: t('exam') },
                        ]}
                        onChange={(next) => onChange({ mode: next })}
                    />
                    <HelpTip about={t('mode')}>
                        <p>
                            <b>{t('practice')}:</b> {t('practiceText')}
                        </p>
                        <p className="mt-2">
                            <b>{t('exam')}:</b> {t('examText')}
                        </p>
                    </HelpTip>
                </div>
                {exams.length > 1 && (
                    <Segments
                        label={t('examCode')}
                        value={exam}
                        items={exams.map((code) => ({
                            value: code,
                            text: code,
                        }))}
                        onChange={(next) => {
                            setExam(next);
                            const first = tests.find(
                                ({ examCode }) => examCode === next,
                            )!;
                            onChange({ testId: first.id, sectionId: '' });
                        }}
                    />
                )}
            </div>
            <RadioGroup
                value={testId}
                onValueChange={(next) =>
                    onChange({ testId: next, sectionId: '' })
                }
                aria-label={t('test')}
                className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
            >
                {shown.map((test) => (
                    <Topic
                        key={test.id}
                        test={test}
                        on={test.id === testId}
                        best={best.get(test.id)}
                    />
                ))}
            </RadioGroup>
            <Parts choices={choices} onChange={onChange} />
        </div>
    );
}

function useBestScores() {
    const { data } = useSessions(0, 50);
    return useMemo(() => {
        const best = new Map<string, number>();
        for (const { testId, score } of data?.data ?? [])
            if (score !== null)
                best.set(testId, Math.max(score, best.get(testId) ?? 0));
        return best;
    }, [data]);
}

function Topic({
    test,
    on,
    best,
}: {
    test: TestSummary;
    on: boolean;
    best?: number;
}) {
    const t = useTranslations('speaking.setup');
    return (
        <label
            className={cn(
                'group bg-card has-focus-visible:ring-ring/50 relative grid cursor-pointer content-start overflow-hidden rounded-3xl border-[3px] border-transparent shadow-sm transition-[border-color,translate,box-shadow] duration-200 has-focus-visible:ring-[3px] motion-safe:hover:-translate-y-0.5',
                on && 'border-skill-speaking shadow-lg',
            )}
        >
            <span className="relative block aspect-[16/10] overflow-hidden">
                <TestCover test={{ ...test, skills: ['SPEAKING'] }} />
            </span>
            <span className="grid gap-1 px-4 py-3.5">
                <span className="line-clamp-3 leading-snug font-extrabold text-pretty">
                    {topicOf(test.title)}
                </span>
                {best !== undefined && (
                    <span className="text-skill-speaking text-sm font-bold tabular-nums">
                        {t('best', { score: best.toFixed(1) })}
                    </span>
                )}
            </span>
            <RadioGroupItem
                value={test.id}
                aria-label={topicOf(test.title)}
                className="sr-only"
            />
            <Tick on={on} />
        </label>
    );
}

/** Marks the card that is chosen. */
export function Tick({ on }: { on: boolean }) {
    return (
        <span
            aria-hidden
            className={cn(
                'bg-skill-speaking absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full text-white shadow-sm transition-[scale,opacity] duration-200',
                on ? 'scale-100' : 'scale-50 opacity-0',
            )}
        >
            <Check strokeWidth={3.5} className="size-4" />
        </span>
    );
}

function Parts({
    choices: { testId, sectionId },
    onChange,
}: {
    choices: Choices;
    onChange: (changes: Partial<Choices>) => void;
}) {
    const t = useTranslations('speaking.setup');
    const text = useExamText();
    const { trying } = useSpeakingUses();
    const { data } = useSpeakingTest(testId);
    if (!data) return <Skeleton className="h-10 w-72 rounded-full" />;
    const sections = data.sections.filter(({ skill }) => skill === 'SPEAKING');
    if (sections.length < 2) return null;
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p id="speaking-parts" className="font-extrabold">
                {t('parts')}
            </p>
            <ToggleGroup
                type="single"
                value={sectionId || (trying ? sections[0].id : 'ALL')}
                onValueChange={(next) =>
                    next && onChange({ sectionId: next === 'ALL' ? '' : next })
                }
                aria-labelledby="speaking-parts"
                className="flex-wrap justify-start gap-2"
            >
                {!trying && (
                    <ToggleGroupItem value="ALL" className={chip}>
                        {t('allParts')}
                    </ToggleGroupItem>
                )}
                {sections.map(({ id, partCode }) => (
                    <ToggleGroupItem key={id} value={id} className={chip}>
                        {text.part(partCode, false)}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
        </div>
    );
}
