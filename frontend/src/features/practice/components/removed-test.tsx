import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Note } from '@/components/note';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import type { AttemptResult, ResultQuestion } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { formatScore, marksOf, rawScore, writingScore } from '../utils/marks';
import { isAnswered } from '../utils/questions';

/** What stays of an attempt when its test was deleted: the scores and the learner's own answers. */
export function RemovedTest({
    result,
    children,
}: {
    result: AttemptResult;
    /** Scores of its own, for a mock exam. */
    children?: ReactNode;
}) {
    const t = useTranslations('practice.removed');
    const practice = useTranslations('practice.result');
    const identity = useTranslations('identity');
    const text = useAttemptText();
    const marks = marksOf(result);
    const answered = result.sections.map((section) => ({
        ...section,
        questions: section.groups
            .flatMap(({ questions }) => questions)
            .filter((one) =>
                isAnswered({ choices: one.choices, text: one.text ?? '' }),
            ),
    }));
    return (
        <Workspace
            title={t('title')}
            description={[
                result.examCode,
                practice('submitted', { when: text.when(result.submittedAt) }),
            ].join(' · ')}
            back={{ href: '/attempts', text: identity('history') }}
        >
            <Note tone="quiet" title={t('noteTitle')}>
                {t('noteText')}
            </Note>
            {children ?? <Scores result={result} />}
            {answered.map(
                ({ sectionId, partCode, questions }) =>
                    questions.length > 0 && (
                        <Card
                            key={sectionId}
                            className="gap-3 px-5 py-5 md:px-7"
                        >
                            <h2 className="text-xl">
                                {text.part(partCode, false)}
                            </h2>
                            <ul className="flex flex-wrap gap-2">
                                {questions.map((question) => (
                                    <Answer
                                        key={question.questionId}
                                        {...question}
                                        mark={marks.get(question.questionId)}
                                    />
                                ))}
                            </ul>
                        </Card>
                    ),
            )}
        </Workspace>
    );
}

function Scores({ result }: { result: AttemptResult }) {
    const t = useTranslations('practice.result');
    const skill = useTranslations('content');
    const scores = result.scores.filter(({ sectionId }) => !sectionId);
    if (!scores.length) return null;
    return (
        <section
            data-slot="scores"
            aria-label={t('title')}
            className="bg-brand flex flex-wrap gap-x-10 gap-y-4 rounded-3xl p-5 md:px-8"
        >
            {scores.map((score) => (
                <p key={score.skill} className="font-bold">
                    <span className="font-heading block text-4xl leading-tight font-extrabold tabular-nums">
                        {score.skill === 'WRITING'
                            ? writingScore(score)
                            : (formatScore(score) ?? rawScore(score))}
                    </span>
                    {skill(`skill.${score.skill}`)}
                </p>
            ))}
        </section>
    );
}

function Answer({ choices, text, mark }: ResultQuestion & { mark?: string }) {
    const t = useTranslations('practice.result.legend');
    const long = (text?.length ?? 0) > 80;
    return (
        <li
            className={
                long
                    ? 'basis-full leading-relaxed font-medium whitespace-pre-wrap'
                    : 'bg-muted rounded-xl px-3 py-1.5 font-bold break-words'
            }
        >
            {choices.length ? choices.join(', ') : text}
            {(mark === 'right' || mark === 'partly' || mark === 'wrong') && (
                <span className="text-muted-foreground font-semibold">
                    {' '}
                    · {t(mark)}
                </span>
            )}
        </li>
    );
}
