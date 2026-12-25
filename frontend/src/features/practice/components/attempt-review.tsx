'use client';

import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Markdown } from '@/components/markdown';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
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
import { marksOf, plain, totalOf, type Mark } from '../utils/marks';
import { questionsOf } from '../utils/questions';
import { AnswerReview, type Locale } from './answer-review';
import { PaperSection, QuestionBlock } from './paper-section';
import { QuestionBar } from './question-bar';
import { RetakeButton } from './retake-button';
import { Submitted } from './submitted';

type Show = 'all' | 'missed' | 'sure';

/** A submitted attempt, question by question. */
export function AttemptReview({
    id,
    sureWrong = new Set(),
}: {
    id: string;
    /** Questions the learner was sure of and got wrong, which can be shown alone. */
    sureWrong?: ReadonlySet<string>;
}) {
    return (
        <Submitted bare id={id}>
            {(result, paper, renew) => (
                <Reviewing {...{ result, paper, renew, sureWrong }} />
            )}
        </Submitted>
    );
}

function Reviewing({
    result,
    paper,
    renew,
    sureWrong,
}: {
    result: AttemptResult;
    paper: Paper;
    renew: () => unknown;
    sureWrong: ReadonlySet<string>;
}) {
    const t = useTranslations('practice.review');
    const attempt = useTranslations('practice.attempt');
    const practice = useTranslations('practice');
    const text = useAttemptText();
    const { profile } = useAccount();
    const [locale, setLocale] = useState<Locale>(
        profile?.explanationLocale === 'en' ? 'en' : 'vi',
    );
    const asked = useSearchParams().get('show');
    const [show, setShow] = useState<Show>(
        asked === 'missed' || (asked === 'sure' && sureWrong.size)
            ? asked
            : 'all',
    );

    const { sections } = paper;
    const marks = marksOf(result);
    const missed = (id: string) =>
        !['right', 'ungraded'].includes(marks.get(id)!);
    const shows = (id: string, which = show) =>
        which === 'all' || (which === 'sure' ? sureWrong.has(id) : missed(id));
    const place = usePlace(
        sections,
        sections.find((part) => questionsOf(part).some(({ id }) => shows(id))),
    );
    const { section, current } = place;
    const answers = new Map<string, ResultQuestion>(
        result.sections
            .flatMap(({ groups }) => groups)
            .flatMap(({ questions }) => questions)
            .map((question) => [question.questionId, question]),
    );
    const own = result.sections.find((part) => part.sectionId === section.id);

    function filter(next: Show) {
        setShow(next);
        setAddress('show', next === 'all' ? null : next);
        const first = questionsOf(section).find(({ id }) => shows(id, next));
        if (first && !shows(current, next)) place.setCurrent(first.id);
    }
    function openQuestion(id: string) {
        if (!shows(id)) filter('all');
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
                        value={show}
                        onChange={filter}
                        items={[
                            { value: 'all', text: t('all') },
                            {
                                value: 'missed',
                                text: t('missed', { count: plain(count) }),
                            },
                            ...(sureWrong.size
                                ? [
                                      {
                                          value: 'sure' as const,
                                          text: t('sure', {
                                              count: sureWrong.size,
                                          }),
                                      },
                                  ]
                                : []),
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
            <main
                className="flex min-h-0 flex-1 flex-col"
                onFocus={({ target }) => {
                    const question = target.closest('[id^="q-"]');
                    if (question) place.setCurrent(question.id.slice(2));
                }}
            >
                <PaperSection
                    section={show === 'all' ? section : keep(section, shows)}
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
                            <p>
                                {t(show === 'sure' ? 'nothingSure' : 'nothing')}
                            </p>
                            <Button
                                variant="outline"
                                onClick={() => filter('all')}
                            >
                                {t('showAll')}
                            </Button>
                        </div>
                    }
                    renderQuestion={(item) => {
                        const answer = answers.get(item.id)!;
                        return (
                            <QuestionBlock
                                key={item.id}
                                item={item}
                                renew={renew}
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
                                    />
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
                skips={(id) => !shows(id)}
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

const badges: Record<Exclude<Mark, 'ungraded'>, string> = {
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
    if (mark === 'ungraded') return null;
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
        <Collapsible className="bg-muted rounded-2xl">
            <CollapsibleTrigger className="group focus-visible:ring-ring/50 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 font-extrabold outline-none focus-visible:ring-[3px]">
                {t('transcript')}
                <ChevronDown
                    aria-hidden="true"
                    className="size-5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                />
            </CollapsibleTrigger>
            <CollapsibleContent className="px-4 pb-4">
                <Markdown>{text}</Markdown>
            </CollapsibleContent>
        </Collapsible>
    );
}
