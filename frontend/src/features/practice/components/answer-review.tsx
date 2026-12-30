import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Markdown } from '@/components/markdown';
import { Segments } from '@/components/segments';
import {
    choicesOf,
    fixedKeys,
    optionsOf,
    shapeOf,
} from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type {
    PaperGroup,
    PaperQuestion,
    ResultQuestion,
} from '../api/attempts';
import { countWords, isAnswered } from '../utils/questions';

export type Locale = 'vi' | 'en';

/** What was answered, what was right, and why. */
export function AnswerReview({
    group,
    question,
    result,
    locale,
    onLocale,
    feedback,
    struck,
    inline = false,
    children,
    below,
}: {
    group: PaperGroup;
    question: PaperQuestion;
    result: ResultQuestion;
    /** The language to explain in, when there are two. */
    locale: Locale;
    onLocale: (locale: Locale) => void;
    /** On an essay that is shown elsewhere. */
    feedback?: ReactNode;
    /** Options that were ruled out. */
    struck?: string[];
    /** The answer already stands in the question. */
    inline?: boolean;
    /** Under the answer. */
    children?: ReactNode;
    /** Under the explanation. */
    below?: ReactNode;
}) {
    const t = useTranslations('practice.review');
    const answered = isAnswered({
        choices: result.choices,
        text: result.text ?? '',
    });
    const written = shapeOf(group.questionType) === 'OPEN';
    return (
        <div className="grid min-w-0 gap-3">
            {/* The note about its grade says so too. */}
            {!answered && result.gradingRefusal !== 'WRITING_EMPTY' && (
                <p className="text-muted-foreground font-semibold">
                    {t('skipped')}
                </p>
            )}
            {written
                ? feedback || (answered && <Written text={result.text!} />)
                : !inline && (
                      <Answers
                          group={group}
                          question={question}
                          result={result}
                          struck={struck}
                      />
                  )}
            {children}
            <Explanation {...{ result, locale, onLocale }} />
            {below}
        </div>
    );
}

function Written({ text }: { text: string }) {
    const t = useTranslations('practice.attempt');
    return (
        <>
            <p
                lang="en"
                className="bg-background rounded-2xl border-2 px-5 py-4 text-[1.0625rem] leading-[1.75] font-medium break-words whitespace-pre-wrap"
            >
                {text}
            </p>
            <p className="font-mono text-sm font-bold tabular-nums">
                {t('words', { count: countWords(text) })}
            </p>
        </>
    );
}

function Answers({
    group,
    question,
    result: { answers, choices, text, correct },
    struck = [],
}: {
    group: PaperGroup;
    question: PaperQuestion;
    result: ResultQuestion;
    struck?: string[];
}) {
    const t = useTranslations('practice.review');
    const content = useTranslations('content.answer');
    const { questionType: type } = group;
    const named = ({ key, text }: { key: string; text: string | null }) => ({
        key,
        text: text ?? '',
    });
    const options = choicesOf(
        type,
        question.options.map(named),
        group.options.map(named),
    );
    const fixed = fixedKeys(type).length > 0;

    if (options.length && ['own', 'fixed'].includes(optionsOf(type)))
        return (
            <ul className="grid gap-2">
                {options.map(({ key, text }, i) => {
                    const right = answers.includes(key);
                    const chosen = choices.includes(key);
                    return (
                        <li
                            key={i}
                            className={cn(
                                'bg-card flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border-2 px-3 py-2',
                                right
                                    ? 'border-success bg-success-soft'
                                    : chosen &&
                                          'border-destructive bg-destructive-soft',
                            )}
                        >
                            <span
                                className={cn(
                                    'grid size-7 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold empty:hidden',
                                    right
                                        ? 'border-success bg-success text-white'
                                        : chosen &&
                                              'border-destructive bg-destructive text-white',
                                )}
                            >
                                {!fixed && key.slice(0, 3)}
                            </span>
                            <div
                                className={cn(
                                    'min-w-0 flex-1 basis-40 font-medium',
                                    struck.includes(key) &&
                                        'text-muted-foreground line-through decoration-2',
                                )}
                            >
                                {fixed ? (
                                    content(key as 'TRUE')
                                ) : (
                                    <Markdown>{text}</Markdown>
                                )}
                            </div>
                            {(right || chosen) && (
                                <Verdict right={right}>
                                    {t(
                                        !right
                                            ? 'chosenWrong'
                                            : chosen
                                              ? 'chosenRight'
                                              : 'answer',
                                    )}
                                </Verdict>
                            )}
                            {right && struck.includes(key) && (
                                <p className="basis-full text-sm font-bold">
                                    {t('struckRight')}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        );

    // Typed, or picked from a list the questions share.
    const spelled = (key: string) => {
        const option = options.find((one) => one.key === key);
        return option?.text ? `${key}. ${option.text}` : key;
    };
    const given = choices.length ? choices.map(spelled).join(', ') : text;
    return (
        <dl className="grid gap-2">
            {given?.trim() && (
                <Given
                    right={!!correct}
                    label={t(correct ? 'chosenRight' : 'chosenWrong')}
                    text={given}
                />
            )}
            {!correct && (
                <Given
                    right
                    label={t('answer')}
                    text={answers.map(spelled).join(' / ')}
                />
            )}
        </dl>
    );
}

/** What was written into the blank of a sentence, and what belongs there. */
export function BlankReview({
    result: { answers, text, correct },
}: {
    result: ResultQuestion;
}) {
    const t = useTranslations('practice.review');
    const given = text?.trim();
    const word = (right: boolean, label: string, value: string) => (
        <span
            className={cn(
                'mx-0.5 my-0.5 inline-flex max-w-full items-baseline gap-1 rounded-xl border-2 px-2.5 py-1 leading-snug [&>svg]:self-center',
                right
                    ? 'border-success bg-success-soft'
                    : 'border-destructive bg-destructive-soft',
            )}
        >
            {right ? (
                <Check
                    aria-hidden="true"
                    className="text-success size-4 shrink-0"
                    strokeWidth={3}
                />
            ) : (
                <X
                    aria-hidden="true"
                    className="text-destructive size-4 shrink-0"
                    strokeWidth={3}
                />
            )}
            <span className="sr-only">{label}: </span>
            <span className="min-w-0 break-words">{value}</span>
        </span>
    );
    return (
        <>
            {given &&
                word(
                    !!correct,
                    t(correct ? 'chosenRight' : 'chosenWrong'),
                    given,
                )}
            {!correct && word(true, t('answer'), answers.join(' / '))}
        </>
    );
}

function Given({
    right,
    label,
    text,
}: {
    right: boolean;
    label: string;
    text: string;
}) {
    return (
        <div
            className={cn(
                'flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border-2 px-4 py-2',
                right
                    ? 'border-success bg-success-soft'
                    : 'border-destructive bg-destructive-soft',
            )}
        >
            <dt className="order-last">
                <Verdict right={right}>{label}</Verdict>
            </dt>
            <dd className="min-w-0 font-semibold break-words">{text}</dd>
        </div>
    );
}

function Verdict({ right, children }: { right: boolean; children: ReactNode }) {
    const Icon = right ? Check : X;
    return (
        <span
            className={cn(
                'flex shrink-0 items-center gap-1 text-sm font-extrabold',
                // Red letters are too faint on the red tint behind them.
                right ? 'text-success' : '[&>svg]:text-destructive',
            )}
        >
            <Icon aria-hidden="true" className="size-4" strokeWidth={3} />
            {children}
        </span>
    );
}

function Explanation({
    result: { explanationVi, explanationEn },
    locale,
    onLocale,
}: {
    result: ResultQuestion;
    locale: Locale;
    onLocale: (locale: Locale) => void;
}) {
    const t = useTranslations('practice.review');
    const vi = explanationVi?.trim();
    const en = explanationEn?.trim();
    const text = locale === 'en' ? en || vi : vi || en;
    if (!text) return null;
    return (
        <div className="bg-muted grid gap-1 rounded-2xl px-4 py-3">
            <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
                <h4 className="font-sans text-base font-extrabold">
                    {t('explanation')}
                </h4>
                {vi && en && (
                    <Segments
                        label={t('language')}
                        value={locale}
                        onChange={onLocale}
                        items={[
                            { value: 'vi', text: 'Tiếng Việt' },
                            { value: 'en', text: 'English' },
                        ]}
                        className="-mr-2 *:h-8"
                    />
                )}
            </div>
            <Markdown>{text}</Markdown>
        </div>
    );
}
