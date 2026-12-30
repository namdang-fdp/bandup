import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { OpenPage } from '@/components/open-page';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Paper } from '../../api/attempts';
import {
    finishSkill,
    saveExamAnswers,
    type ExamSkill,
    type MockExam,
    type Recording,
} from '../../api/mock-exams';
import { useActivityLog } from '../../hooks/use-activity-log';
import { useKeptAnswers } from '../../hooks/use-answers';
import { useAttemptText } from '../../hooks/use-attempt-text';
import { useIsPast } from '../../hooks/use-countdown';
import { examKey, keepExam, useExamPaper } from '../../hooks/use-mock-exam';
import { useMarks } from '../../hooks/use-marks';
import { useNoFind } from '../../hooks/use-no-find';
import { usePlace } from '../../hooks/use-place';
import { countOf, isAnswered, questionsOf } from '../../utils/questions';
import { strike, takesMarks } from '../../utils/reader';
import { AnswerField } from '../answer-field';
import { MarkButton, SaveState, Unsaved } from '../answer-state';
import { AttemptClock } from '../attempt-clock';
import { PaperSection, QuestionBlock } from '../paper-section';
import { QuestionBar, type Look } from '../question-bar';
import { SubmitDialog } from '../submit-dialog';
import { Recordings } from './recordings';

type Open = MockExam & { skill: ExamSkill; deadlineAt: string };

/** How long after the end the server still takes what was on its way. */
const graceMs = 5_000;
const tryAgainMs = 2_000;

/** One skill of a mock exam, until it is handed in or its time is up. */
export function Section({
    exam,
    onLost,
    appVersion,
}: {
    exam: Open;
    /** Tells how many answers came too late. */
    onLost: (count: number) => void;
    appVersion?: string;
}) {
    const t = useTranslations('mockExam');
    const paper = useExamPaper(exam.id, exam.skill);
    return (
        <OpenPage
            bare
            query={paper}
            back={{ href: '/mock-exams', text: t('title') }}
        >
            {({ paper: data, recordings }) => (
                <Taking
                    exam={exam}
                    paper={data}
                    recordings={recordings}
                    renew={async () => (await paper.refetch()).data?.recordings}
                    onLost={onLost}
                    appVersion={appVersion}
                />
            )}
        </OpenPage>
    );
}

function Taking({
    exam,
    paper,
    recordings,
    renew,
    onLost,
    appVersion,
}: {
    exam: Open;
    paper: Paper;
    recordings: Recording[];
    renew: () => Promise<Recording[] | undefined>;
    onLost: (count: number) => void;
    appVersion?: string;
}) {
    const t = useTranslations('mockExam.room');
    const attempt = useTranslations('practice.attempt');
    const skill = useTranslations('content')(`skill.${exam.skill}`);
    const text = useAttemptText();
    const message = useErrorMessage();
    const queries = useQueryClient();
    const { id, deadlineAt } = exam;
    const { sections } = paper;

    // Links to files are renewed, the questions stay.
    const ids = sections.flatMap(questionsOf).map((item) => item.id);
    const known = ids.join();
    const saving = useKeptAnswers(
        exam as MockExam,
        useMemo(
            () => ({
                key: examKey(id),
                save: (answers) => saveExamAnswers(id, answers),
                keep: (saved) => keepExam(queries, saved),
                questions: new Set(known.split(',')),
            }),
            [id, known, queries],
        ),
    );
    const { answers } = saving;
    const { section, target, current, setCurrent, openPart, ...place } =
        usePlace(sections);
    const activity = useActivityLog(id, paper, section, appVersion);
    useNoFind(id, true);
    const marks = useMarks(id, sections.some(takesMarks));
    const reading = section.skill === 'READING';
    const marked = marks.of(section.id);
    const mark = (update: Parameters<typeof marks.change>[1]) =>
        marks.change(section.id, update);
    function change(
        question: string,
        patch: Parameters<typeof saving.change>[1],
    ) {
        saving.change(question, patch);
        activity.change(question, answers.get(question), patch);
    }
    function openQuestion(question: string) {
        activity.view(question, 'BAR');
        place.openQuestion(question);
    }

    const [asking, ask] = useState(false);
    const timeUp = useIsPast(deadlineAt) || saving.state === 'expired';
    const tooLate = useIsPast(
        new Date(Date.parse(deadlineAt) + graceMs).toISOString(),
    );
    const finish = useMutation({
        mutationFn: async () => {
            // Scribbles get a moment, and the skill is handed in with or without them.
            if (!timeUp) await marks.flush();
            return finishSkill(id, exam.skill, saving.rest());
        },
        // Offline it has to say so, instead of waiting without a word.
        networkMode: 'always',
        onSuccess: (next) => {
            onLost(tooLate ? saving.unsent.length : 0);
            activity.finish();
            keepExam(queries, next);
            saving.clear();
            marks.finish();
        },
        // Closed in another tab, or by the clock.
        onError: () => queries.invalidateQueries({ queryKey: examKey(id) }),
    });
    const busy = finish.isPending || finish.isSuccess;
    const onTimeUp = useEffectEvent(() => {
        if (!busy) finish.mutate();
    });
    useEffect(() => {
        if (!timeUp) return;
        onTimeUp();
        const timer = setInterval(() => onTimeUp(), tryAgainMs);
        return () => clearInterval(timer);
    }, [timeUp]);

    if (timeUp)
        return (
            <TimeUp
                skill={skill}
                offline={finish.isError}
                unsent={saving.unsent.length}
            />
        );

    const items = questionsOf(section);
    const all = sections.flatMap(questionsOf);
    const looks = new Map<string, Look>(
        all.map((item) => [
            item.id,
            isAnswered(answers.get(item.id)) ? 'answered' : 'blank',
        ]),
    );
    const flagged = new Set(
        all
            .map((item) => item.id)
            .filter((question) => answers.get(question)?.markedForReview),
    );
    const done = (list: typeof all) =>
        countOf(list.filter((item) => looks.get(item.id) === 'answered'));
    const at = sections.indexOf(section);
    return (
        <div className="flex h-dvh flex-col">
            <header className="bg-card flex items-center gap-2 border-b px-4 py-2 md:gap-4 md:px-6">
                <div className="min-w-0 flex-1">
                    <h1 className="truncate font-sans text-base font-extrabold">
                        {t('skill', { skill })}
                    </h1>
                    <p className="text-muted-foreground truncate text-sm font-semibold">
                        <span className="max-md:hidden">{paper.title} · </span>
                        {t('part', { number: at + 1, total: sections.length })}
                    </p>
                </div>
                <SaveState {...saving} />
                <AttemptClock deadlineAt={deadlineAt} />
                <Button
                    aria-busy={busy}
                    aria-label={t('handIn', { skill })}
                    disabled={busy}
                    onClick={() => ask(true)}
                    className="shrink-0"
                >
                    <span className="max-sm:hidden">
                        {t('handIn', { skill })}
                    </span>
                    <span className="sm:hidden">{t('handInShort')}</span>
                </Button>
            </header>
            <Unsaved {...saving} />
            {recordings.length > 0 && (
                <Recordings
                    examId={id}
                    recordings={recordings}
                    partName={(sectionId) =>
                        text.part(
                            sections.find((one) => one.id === sectionId)!
                                .partCode,
                            false,
                        )
                    }
                    openPart={section.id}
                    onOpenPart={(sectionId) =>
                        openPart(
                            sections.find((one) => one.id === sectionId)!
                                .partCode,
                        )
                    }
                    renew={renew}
                />
            )}
            <main
                className="flex min-h-0 flex-1 flex-col"
                onFocus={({ target }) => {
                    const question = target.closest('[id^="q-"]')?.id.slice(2);
                    if (!question) return;
                    setCurrent(question);
                    activity.view(question, 'FOCUS');
                }}
                onBlur={activity.settleTyping}
            >
                <PaperSection
                    section={section}
                    renew={renew}
                    target={target}
                    reader={
                        takesMarks(section)
                            ? { content: marked, change: mark }
                            : undefined
                    }
                    progress={`${done(items)}/${countOf(items)}`}
                    header={
                        sections.length > 1 && (
                            <Tabs
                                value={section.partCode}
                                onValueChange={(code) => openPart(code)}
                            >
                                <TabsList aria-label={attempt('parts')}>
                                    {sections.map(({ partCode }) => (
                                        <TabsTrigger
                                            key={partCode}
                                            value={partCode}
                                        >
                                            {text.part(partCode, false)}
                                        </TabsTrigger>
                                    ))}
                                </TabsList>
                            </Tabs>
                        )
                    }
                    renderQuestion={(item) => (
                        <QuestionBlock
                            key={item.id}
                            item={item}
                            renew={renew}
                            action={
                                <div className="-mr-3 flex shrink-0">
                                    <MarkButton
                                        label={item.label}
                                        marked={flagged.has(item.id)}
                                        onChange={(markedForReview) =>
                                            change(item.id, { markedForReview })
                                        }
                                    />
                                </div>
                            }
                        >
                            {(labelledBy, inline) => (
                                <AnswerField
                                    inline={inline}
                                    struck={marked.struck[item.id]}
                                    onStrike={
                                        reading
                                            ? (key) =>
                                                  mark((now) => ({
                                                      ...now,
                                                      struck: strike(
                                                          now.struck,
                                                          item.id,
                                                          key,
                                                      ),
                                                  }))
                                            : undefined
                                    }
                                    group={item.group}
                                    question={item.question}
                                    value={answers.get(item.id)}
                                    labelledBy={labelledBy}
                                    disabled={busy}
                                    onChange={(patch) => change(item.id, patch)}
                                />
                            )}
                        </QuestionBlock>
                    )}
                />
            </main>
            <QuestionBar
                sections={sections}
                section={section}
                current={current}
                looks={looks}
                flagged={flagged}
                onOpen={openQuestion}
            >
                {attempt('ofPart', {
                    done: done(items),
                    total: countOf(items),
                })}
                {sections.length > 1 &&
                    ` · ${t('ofSkill', { done: done(all), total: countOf(all), skill })}`}
            </QuestionBar>
            <SubmitDialog
                open={asking}
                onOpenChange={(next) => {
                    finish.reset();
                    ask(next);
                }}
                title={t('sureTitle', { skill })}
                text={t('sureText', { skill })}
                confirm={t('handIn', { skill })}
                sections={sections}
                looks={looks}
                answers={answers}
                flagged={flagged}
                busy={busy}
                error={finish.error ? message(finish.error) : undefined}
                onOpen={openQuestion}
                onConfirm={() => finish.mutate()}
            />
        </div>
    );
}

/** Nothing can be changed any more. The next page opens by itself. */
function TimeUp({
    skill,
    offline,
    unsent,
}: {
    skill: string;
    offline: boolean;
    unsent: number;
}) {
    const t = useTranslations('mockExam.room');
    const title = useRef<HTMLHeadingElement>(null);
    useEffect(() => title.current?.focus(), []);
    return (
        <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-3 px-5 py-10">
            <h1
                ref={title}
                tabIndex={-1}
                className="text-3xl text-balance outline-none"
            >
                {t('timeUp', { skill })}
            </h1>
            <p role="status" className="text-lg text-pretty">
                {!offline
                    ? t('timeUpSending')
                    : unsent
                      ? t('timeUpUnsent', { count: unsent })
                      : t('timeUpOffline')}
            </p>
        </main>
    );
}
