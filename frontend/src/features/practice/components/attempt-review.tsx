'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Markdown } from '@/components/markdown';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAccount } from '@/lib/auth/use-account';
import { cn } from '@/lib/utils';
import type {
    AttemptResult,
    Paper,
    PaperSection as Section,
    ResultQuestion,
} from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { setAddress, usePlace } from '../hooks/use-place';
import { essaysOf, stateOf } from '../utils/gradings';
import { marksOf, plain, totalOf, type Mark } from '../utils/marks';
import { questionsOf } from '../utils/questions';
import { AnswerReview, type Locale } from './answer-review';
import { EssayFeedback, MarkedEssay, type Graded } from './essay-feedback';
import { EssayGrading, GradingNews, GradingUses } from './essay-grading';
import { Folded, PaperSection, QuestionBlock } from './paper-section';
import { QuestionBar } from './question-bar';
import { RetakeButton } from './retake-button';
import { Submitted } from './submitted';

/** A submitted attempt, question by question. */
export function AttemptReview({ id }: { id: string }) {
    return (
        <Submitted bare id={id}>
            {(result, paper, renew, offline) => (
                <Reviewing {...{ result, paper, renew, offline }} />
            )}
        </Submitted>
    );
}

function Reviewing({
    result,
    paper,
    renew,
    offline,
}: {
    result: AttemptResult;
    paper: Paper;
    renew: () => unknown;
    offline: boolean;
}) {
    const t = useTranslations('practice.review');
    const attempt = useTranslations('practice.attempt');
    const practice = useTranslations('practice');
    const grading = useTranslations('practice.grading.result');
    const text = useAttemptText();
    const { profile } = useAccount();
    const [locale, setLocale] = useState<Locale>(
        profile?.explanationLocale === 'en' ? 'en' : 'vi',
    );
    const asked = useSearchParams().get('show');
    const [onlyMissed, setOnlyMissed] = useState(asked === 'missed');

    const { sections } = paper;
    const marks = marksOf(result);
    const missed = (id: string) =>
        !['right', 'ungraded', 'graded'].includes(marks.get(id)!);
    const place = usePlace(
        sections,
        onlyMissed
            ? sections.find((part) =>
                  questionsOf(part).some(({ id }) => missed(id)),
              )
            : undefined,
    );
    const { section, current } = place;
    const answers = new Map<string, ResultQuestion>(
        result.sections
            .flatMap(({ groups }) => groups)
            .flatMap(({ questions }) => questions)
            .map((question) => [question.questionId, question]),
    );
    const own = result.sections.find((part) => part.sectionId === section.id);

    const essay = essaysOf(result).find(
        (one) =>
            stateOf(one) === 'graded' &&
            questionsOf(section).some(({ id }) => id === one.questionId),
    );
    const part = text.part(section.partCode, false);

    function filter(missedOnly: boolean) {
        setOnlyMissed(missedOnly);
        setAddress('show', missedOnly ? 'missed' : null);
        const next = questionsOf(section).find(({ id }) => missed(id));
        if (missedOnly && next && !missed(current)) place.setCurrent(next.id);
    }
    function openQuestion(id: string) {
        if (!missed(id)) filter(false);
        place.openQuestion(id);
    }

    const { right, total, missed: count } = totalOf(result);
    const several = new Set(sections.map(({ skill }) => skill)).size > 1;
    const partCodes = sections.map(({ partCode }) => partCode);
    const progress = total !== '0' && t('rightOf', { right, total });

    return (
        <div className="flex h-dvh flex-col">
            <header className="bg-card flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-2 py-2 md:gap-x-4 md:px-4">
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-brand-text shrink-0"
                    asChild
                >
                    <Link
                        href={`/attempts/${result.attemptId}/result`}
                        aria-label={practice('result.title')}
                    >
                        <ArrowLeft aria-hidden="true" className="size-5" />
                    </Link>
                </Button>
                <div className="min-w-0 flex-1">
                    <h1 className="truncate font-sans text-base font-extrabold">
                        {t('titleOf', { title: paper.title })}
                    </h1>
                    <p className="text-muted-foreground truncate text-sm font-semibold">
                        <span className="max-lg:hidden">
                            {paper.examCode} ·{' '}
                            {text.parts({ ...paper, partCodes })}
                        </span>
                        <span className="lg:hidden">
                            {text.part(section.partCode)}
                        </span>
                        {progress && ` · ${progress}`}
                    </p>
                </div>
                {count > 0 && (
                    <Segments
                        label={t('filter')}
                        value={onlyMissed ? 'missed' : 'all'}
                        onChange={(value) => filter(value === 'missed')}
                        items={[
                            { value: 'all', text: t('all') },
                            {
                                value: 'missed',
                                text: t('missed', { count: plain(count) }),
                            },
                        ]}
                        className="max-md:order-last max-md:mx-2 max-md:w-[calc(100%-1rem)] max-md:*:flex-1"
                    />
                )}
                <div className="flex flex-wrap justify-end gap-2 max-md:hidden">
                    <RetakeButton
                        id={result.attemptId}
                        label={attempt('again')}
                    />
                </div>
            </header>
            <GradingNews result={result} />
            <main
                className="flex min-h-0 flex-1 flex-col"
                onFocus={({ target }) => {
                    const question = target.closest('[id^="q-"]');
                    if (question) place.setCurrent(question.id.slice(2));
                }}
            >
                <PaperSection
                    section={onlyMissed ? keep(section, missed) : section}
                    renew={renew}
                    target={place.target}
                    header={
                        sections.length > 1 && (
                            <Tabs
                                value={section.partCode}
                                onValueChange={(code) => place.openPart(code)}
                            >
                                <TabsList aria-label={attempt('parts')}>
                                    {partCodes.map((code) => (
                                        <TabsTrigger key={code} value={code}>
                                            {text.part(code, several)}
                                        </TabsTrigger>
                                    ))}
                                </TabsList>
                            </Tabs>
                        )
                    }
                    essay={
                        essay && (
                            <MarkedEssay
                                text={essay.text ?? ''}
                                grading={essay.grading as Graded}
                            />
                        )
                    }
                    after={<Transcript text={own?.transcript} />}
                    afterGroup={({ id }) => (
                        <Transcript
                            text={
                                own?.groups.find((one) => one.groupId === id)
                                    ?.transcript
                            }
                        />
                    )}
                    empty={
                        <div className="grid justify-items-start gap-3 font-semibold">
                            <p>{t('nothing')}</p>
                            <Button
                                variant="outline"
                                onClick={() => filter(false)}
                            >
                                {t('showAll')}
                            </Button>
                        </div>
                    }
                    renderQuestion={(item) => {
                        const answer = answers.get(item.id)!;
                        const written = section.skill === 'WRITING';
                        return (
                            <QuestionBlock
                                key={item.id}
                                item={item}
                                renew={renew}
                                title={
                                    answer === essay
                                        ? grading('title')
                                        : undefined
                                }
                                action={
                                    <MarkBadge
                                        mark={marks.get(item.id)!}
                                        answer={answer}
                                    />
                                }
                            >
                                {() => (
                                    <AnswerReview
                                        group={item.group}
                                        question={item.question}
                                        result={answer}
                                        locale={locale}
                                        onLocale={setLocale}
                                        feedback={
                                            answer === essay && (
                                                <EssayFeedback
                                                    text={answer.text ?? ''}
                                                    grading={
                                                        answer.grading as Graded
                                                    }
                                                    part={part}
                                                />
                                            )
                                        }
                                    >
                                        {written && answer !== essay && (
                                            <div className="grid gap-3">
                                                <EssayGrading
                                                    key={item.id}
                                                    result={result}
                                                    question={answer}
                                                    offline={offline}
                                                />
                                                <GradingUses result={result} />
                                            </div>
                                        )}
                                    </AnswerReview>
                                )}
                            </QuestionBlock>
                        );
                    }}
                />
            </main>
            <QuestionBar
                sections={sections}
                section={section}
                current={current}
                looks={marks}
                skips={onlyMissed ? (id) => !missed(id) : undefined}
                onOpen={openQuestion}
            >
                {progress}
            </QuestionBar>
        </div>
    );
}

/** The part with only some of its questions. */
const keep = (section: Section, wanted: (id: string) => boolean): Section => ({
    ...section,
    groups: section.groups
        .map((group) => ({
            ...group,
            questions: group.questions.filter(({ id }) => wanted(id)),
        }))
        .filter(({ questions }) => questions.length > 0),
});

const badges: Record<Exclude<Mark, 'ungraded' | 'graded'>, string> = {
    right: 'bg-success-soft text-success',
    partly: 'bg-warning-soft text-warning',
    wrong: 'bg-destructive-soft text-foreground',
    blank: 'bg-muted text-muted-foreground',
};

function MarkBadge({
    mark,
    answer: { points, maxPoints },
}: {
    mark: Mark;
    answer: ResultQuestion;
}) {
    const t = useTranslations('practice');
    if (mark === 'ungraded' || mark === 'graded') return null;
    return (
        <span
            className={cn(
                'mt-1.5 shrink-0 rounded-full px-3 py-1 text-sm font-extrabold',
                badges[mark],
            )}
        >
            {mark === 'partly'
                ? t('review.partly', {
                      right: plain(points!),
                      total: plain(maxPoints),
                  })
                : t(`result.legend.${mark}`)}
        </span>
    );
}

function Transcript({ text }: { text?: string | null }) {
    const t = useTranslations('practice.review');
    if (!text?.trim()) return null;
    return (
        <Folded label={t('transcript')}>
            <Markdown>{text}</Markdown>
        </Folded>
    );
}
