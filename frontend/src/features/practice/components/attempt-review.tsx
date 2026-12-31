'use client';

import { ArrowLeft, TextSearch } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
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
import { useAttemptWords } from '../hooks/use-attempt-words';
import { useKeptSwitch } from '../hooks/use-kept-switch';
import { useSavedMarks } from '../hooks/use-marks';
import { setAddress, usePlace } from '../hooks/use-place';
import { findingsOf } from '../utils/findings';
import { essaysOf, stateOf } from '../utils/gradings';
import { marksOf, plain, totalOf, type Mark } from '../utils/marks';
import { questionsOf } from '../utils/questions';
import { noMarks, takesMarks } from '../utils/reader';
import { AnswerReview, BlankReview, type Locale } from './answer-review';
import { SavedWords } from './attempt-words';
import { WordsOfAnswer, wordsIn } from './deck-word';
import { EssayFeedback, MarkedEssay, type Graded } from './essay-feedback';
import { EssayGrading, GradingNews, GradingUses } from './essay-grading';
import { Folded, PaperSection, QuestionBlock } from './paper-section';
import { QuestionBar } from './question-bar';
import { ReportDialog, ReportQuestion, type About } from './report-dialog';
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
            {(result, paper, renew, offline) => (
                <Reviewing {...{ result, paper, renew, offline, sureWrong }} />
            )}
        </Submitted>
    );
}

function Reviewing({
    result,
    paper,
    renew,
    sureWrong,
    offline,
}: {
    result: AttemptResult;
    paper: Paper;
    renew: () => unknown;
    sureWrong: ReadonlySet<string>;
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
    const [show, setShow] = useState<Show>(
        asked === 'missed' || (asked === 'sure' && sureWrong.size)
            ? asked
            : 'all',
    );

    const [reporting, report] = useState<About | null>(null);

    const { sections } = paper;
    const marks = marksOf(result);
    const missed = (id: string) =>
        !['right', 'ungraded', 'graded'].includes(marks.get(id)!);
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

    const scribbles = useSavedMarks(
        result.attemptId,
        sections.some(takesMarks),
    ).data;
    const content =
        scribbles?.find((one) => one.sectionId === section.id) ?? noMarks;
    const findings = useMemo(
        () => findingsOf(result, paper, scribbles ?? []),
        [result, paper, scribbles],
    );
    /** The sentence to look at, in the part it belongs to. */
    const [looking, look] = useState<{
        part: string;
        spans: ResultQuestion['evidence'];
    }>();
    const looked = looking?.part === section.id ? looking : undefined;

    const { words, late } = useAttemptWords(result.attemptId);
    const saved = words?.saved.filter(
        ({ partCode }) => partCode === section.partCode,
    );
    const deckWords =
        words?.decks.find(({ partCode }) => partCode === section.partCode)
            ?.words ?? [];
    const [vocabulary, setVocabulary] = useKeptSwitch('vocabulary', true);

    const essay = essaysOf(result).find(
        (one) =>
            stateOf(one) === 'graded' &&
            questionsOf(section).some(({ id }) => id === one.questionId),
    );
    const part = text.part(section.partCode, false);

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
                        className="max-md:order-last max-md:mx-2 max-md:w-[calc(100%-1rem)]"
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
                    essay={
                        essay && (
                            <MarkedEssay
                                text={essay.text ?? ''}
                                grading={essay.grading as Graded}
                            />
                        )
                    }
                    reader={
                        takesMarks(section)
                            ? {
                                  content,
                                  show: looked,
                                  deck: {
                                      attempt: result.attemptId,
                                      words: deckWords.filter(
                                          ({ start }) => start !== null,
                                      ),
                                      on: vocabulary,
                                      onChange: setVocabulary,
                                  },
                              }
                            : undefined
                    }
                    after={
                        <>
                            <Transcript text={own?.transcript} />
                            {!!saved?.length && (
                                <div className="bg-card rounded-3xl border px-4 py-4 shadow-xs md:px-5">
                                    <SavedWords
                                        key={section.id}
                                        id={result.attemptId}
                                        title={paper.title}
                                        saved={saved}
                                        late={late}
                                        full={!!words?.deckFull}
                                    />
                                </div>
                            )}
                        </>
                    }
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
                        const written = section.skill === 'WRITING';
                        const finding = findings.get(item.id);
                        const review = (inline: boolean) => (
                            <AnswerReview
                                inline={inline}
                                struck={content.struck[item.id]}
                                group={item.group}
                                question={item.question}
                                result={answer}
                                locale={locale}
                                onLocale={setLocale}
                                below={
                                    missed(item.id) && (
                                        <WordsOfAnswer
                                            attempt={result.attemptId}
                                            words={wordsIn(
                                                deckWords,
                                                answer.evidence,
                                            )}
                                        />
                                    )
                                }
                                feedback={
                                    answer === essay && (
                                        <EssayFeedback
                                            text={answer.text ?? ''}
                                            grading={answer.grading as Graded}
                                            part={part}
                                        />
                                    )
                                }
                            >
                                {answer.evidence.length > 0 &&
                                    section.passage && (
                                        <Evidence
                                            text={
                                                finding &&
                                                t(`finding.${finding}`)
                                            }
                                            onLook={() =>
                                                look({
                                                    part: section.id,
                                                    spans: answer.evidence,
                                                })
                                            }
                                        />
                                    )}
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
                        );
                        return (
                            <QuestionBlock
                                key={item.id}
                                item={item}
                                renew={renew}
                                below={review(true)}
                                title={
                                    answer === essay
                                        ? grading('title')
                                        : undefined
                                }
                                action={
                                    <div className="-mr-3 flex shrink-0 items-start">
                                        <MarkBadge
                                            mark={marks.get(item.id)!}
                                            answer={answer}
                                        />
                                        <ReportQuestion
                                            label={item.label}
                                            onReport={() =>
                                                report({ question: item })
                                            }
                                        />
                                    </div>
                                }
                            >
                                {(_, inline) =>
                                    inline ? (
                                        <BlankReview result={answer} />
                                    ) : (
                                        review(false)
                                    )
                                }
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
            <ReportDialog
                submitted
                attemptId={result.attemptId}
                about={reporting}
                onClose={() => report(null)}
            />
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
            {mark === 'partly' && maxPoints !== null
                ? t('review.partly', {
                      right: plain(points!),
                      total: plain(maxPoints),
                  })
                : t(`result.legend.${mark}`)}
        </span>
    );
}

/** Leads to the sentence that holds the answer. */
function Evidence({ text, onLook }: { text?: string; onLook: () => void }) {
    const t = useTranslations('practice.review');
    const button = (
        <Button variant="outline" size="sm" onClick={onLook}>
            <TextSearch aria-hidden="true" />
            {t('look')}
        </Button>
    );
    if (!text) return <div>{button}</div>;
    return (
        <div className="bg-info-soft flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl px-4 py-3">
            <p className="min-w-0 flex-1 basis-56 font-bold">{text}</p>
            {button}
        </div>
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
