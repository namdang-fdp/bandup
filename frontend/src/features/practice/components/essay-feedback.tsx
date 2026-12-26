import { ArrowUp, Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, type ReactNode } from 'react';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { Grading } from '../api/attempts';
import { markEssay } from '../utils/essay-marks';
import { formatGrade } from '../utils/gradings';
import { countWords } from '../utils/questions';
import { Grade } from './essay-grading';

/** The grading of an essay, once it succeeded. */
export type Graded = Grading & {
    feedback: NonNullable<Grading['feedback']> & {
        /** What spoke to the grader and was left out. Comes with BAND-81. */
        ignored?: string[];
    };
};

// Only one essay is open at a time, so its marks and their explanations find each other by id.
const ids = {
    mark: (number: number) => `essay-mark-${number}`,
    fix: (number: number) => `essay-fix-${number}`,
    passage: 'essay-passage',
    upgrade: 'essay-upgrade',
};

function goTo(id: string) {
    const element = document.getElementById(id);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'center' });
}

/** The essay as it was written, with what the feedback is about marked in it. */
export function MarkedEssay({
    text,
    grading: { feedback },
}: {
    text: string;
    grading: Graded;
}) {
    const t = useTranslations('practice.grading.result');
    const attempt = useTranslations('practice.attempt');
    return (
        <section aria-label={t('essay')} className="grid gap-3">
            <p
                lang="en"
                className="text-[1.0625rem] leading-[1.95] font-medium break-words whitespace-pre-wrap"
            >
                {markEssay(text, feedback).map((piece, i) => {
                    const { correction, upgraded } = piece;
                    const number =
                        correction === undefined ? 0 : correction + 1;
                    return (
                        <Fragment key={i}>
                            <span
                                className={cn(
                                    number &&
                                        'decoration-destructive underline decoration-[2.5px] underline-offset-[5px]',
                                    upgraded &&
                                        'bg-level-b2-soft border-level-b2 border-b-2 border-dotted',
                                )}
                            >
                                {piece.text}
                            </span>
                            {piece.endsCorrection && (
                                <Jump
                                    id={ids.mark(number)}
                                    to={ids.fix(number)}
                                    label={t('toFix', {
                                        number,
                                        quote: feedback.corrections[correction!]
                                            .quote,
                                    })}
                                >
                                    {number}
                                </Jump>
                            )}
                            {piece.endsUpgrade && (
                                <Jump
                                    id={ids.passage}
                                    to={ids.upgrade}
                                    label={t('toUpgrade')}
                                    upgrade
                                >
                                    <ArrowUp aria-hidden="true" />
                                </Jump>
                            )}
                        </Fragment>
                    );
                })}
            </p>
            <p className="font-mono text-sm font-bold tabular-nums">
                {attempt('words', { count: countWords(text) })}
            </p>
        </section>
    );
}

const badge =
    'mx-1 inline-grid h-[1.375rem] min-w-[1.375rem] place-items-center rounded-full border-[1.5px] px-0.5 align-[2px] font-sans text-xs leading-none font-extrabold';
const fixBadge = 'border-destructive bg-destructive-soft text-foreground';

/** A small number that leads to the other place with the same number. */
function Jump({
    id,
    to,
    label,
    upgrade = false,
    children,
}: {
    id?: string;
    to: string;
    label: string;
    upgrade?: boolean;
    children: ReactNode;
}) {
    return (
        <Button
            id={id}
            variant={null}
            size={null}
            lang={useLocale()}
            aria-label={label}
            onClick={() => goTo(to)}
            className={cn(
                badge,
                // Fingers need more room than the number takes.
                'relative after:absolute after:-inset-2 focus:ring-[3px] [&_svg]:size-3.5',
                upgrade
                    ? 'border-level-b2 bg-level-b2 focus:ring-level-b2/40 rounded-md text-white'
                    : cn(
                          fixBadge,
                          'focus:bg-destructive focus:ring-destructive/30 focus:text-white',
                      ),
            )}
        >
            {children}
        </Button>
    );
}

/** What AI says about an essay: first what is good, then what to fix. */
export function EssayFeedback({
    text,
    grading,
    part,
}: {
    text: string;
    grading: Graded;
    /** "Bài 1". */
    part: string;
}) {
    const t = useTranslations('practice.grading.result');
    const { criteria, feedback, maxScore } = grading;
    const {
        corrections,
        ignored = [],
        phrases,
        strengths,
        summary,
        upgrade,
    } = feedback;
    const pieces = markEssay(text, feedback);
    const marked = new Set(pieces.map(({ correction }) => correction));
    const found = pieces.some(({ upgraded }) => upgraded);
    return (
        // Positioned, or the text for screen readers in it makes the whole page scroll.
        <div className="relative grid min-w-0 gap-7 font-medium break-words">
            <div className="grid gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Grade value={formatGrade(grading)} className="text-5xl" />
                    <p className="text-muted-foreground text-sm font-semibold">
                        <span className="block">{t('score', { part })}</span>
                        {t('estimate')}
                    </p>
                </div>
                <p>{summary}</p>
                {ignored.length > 0 && (
                    <Note title={t('ignoredTitle')}>
                        <ul lang="en" className="grid gap-1">
                            {ignored.map((passage, i) => (
                                <li
                                    key={i}
                                    className="min-w-0 [overflow-wrap:anywhere] whitespace-pre-wrap"
                                >
                                    “{passage}”
                                </li>
                            ))}
                        </ul>
                        <p>{t('ignoredText')}</p>
                    </Note>
                )}
            </div>

            {strengths.length > 0 && (
                <Part title={t('strengths')}>
                    <ul className="grid gap-2">
                        {strengths.map((strength, i) => (
                            <li key={i} className="flex gap-2.5">
                                <Check
                                    aria-hidden="true"
                                    strokeWidth={3}
                                    className="text-success mt-1 size-4 shrink-0"
                                />
                                <span className="min-w-0">{strength}</span>
                            </li>
                        ))}
                    </ul>
                </Part>
            )}

            <Part title={t('criteria')}>
                <ul className="divide-y">
                    {criteria.map(({ code, score, comment }) => (
                        <li
                            key={code}
                            className="grid gap-1.5 py-3 first:pt-0 last:pb-0"
                        >
                            <div className="flex justify-between gap-4 font-extrabold">
                                <h4 className="font-sans text-base">
                                    {t(code)}
                                </h4>
                                <span className="tabular-nums">
                                    {score.toFixed(1)}
                                </span>
                            </div>
                            <Progress
                                // The number above says the same.
                                aria-hidden="true"
                                value={(score / maxScore) * 100}
                                className="bg-muted *:bg-skill-writing h-2"
                            />
                            <p>{comment}</p>
                        </li>
                    ))}
                </ul>
            </Part>

            {corrections.length > 0 && (
                <Part title={t('corrections', { count: corrections.length })}>
                    <ol className="grid gap-2.5">
                        {corrections.map((correction, i) => {
                            const number = i + 1;
                            return (
                                <li
                                    key={i}
                                    id={ids.fix(number)}
                                    tabIndex={-1}
                                    className="focus:border-ring focus:bg-accent grid grid-cols-[auto_minmax(0,1fr)] gap-x-1.5 rounded-2xl border-2 px-3 py-3 transition-colors outline-none"
                                >
                                    {marked.has(i) ? (
                                        <Jump
                                            to={ids.mark(number)}
                                            label={t('toEssay', { number })}
                                        >
                                            {number}
                                        </Jump>
                                    ) : (
                                        <span
                                            aria-label={t('number', { number })}
                                            role="img"
                                            className={cn(badge, fixBadge)}
                                        >
                                            {number}
                                        </span>
                                    )}
                                    <div className="grid gap-1">
                                        <p lang="en">
                                            <span className="sr-only">
                                                {t('was')}:{' '}
                                            </span>
                                            <del className="text-muted-foreground decoration-destructive decoration-2">
                                                {correction.quote}
                                            </del>
                                            <span aria-hidden="true"> → </span>
                                            <span className="sr-only">
                                                . {t('better')}:{' '}
                                            </span>
                                            <ins className="font-extrabold no-underline">
                                                {correction.replacement}
                                            </ins>
                                        </p>
                                        <p className="text-muted-foreground text-[0.9375rem]">
                                            {correction.explanation}
                                        </p>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </Part>
            )}

            {upgrade && (
                <section
                    id={ids.upgrade}
                    tabIndex={-1}
                    className="bg-level-b2-soft focus:ring-level-b2/40 grid gap-2 rounded-3xl px-5 py-4 outline-none focus:ring-[3px]"
                >
                    <div className="flex items-center gap-1">
                        {found && (
                            <Jump
                                to={ids.passage}
                                label={t('toPassage')}
                                upgrade
                            >
                                <ArrowUp aria-hidden="true" />
                            </Jump>
                        )}
                        <h3 className="font-heading text-xl font-extrabold">
                            {t('upgrade')}
                        </h3>
                    </div>
                    <p
                        lang="en"
                        className="text-[1.0625rem] font-bold whitespace-pre-wrap"
                    >
                        {upgrade.text}
                    </p>
                    <p>{upgrade.explanation}</p>
                </section>
            )}

            {phrases.length > 0 && (
                <Part title={t('phrases')}>
                    <dl className="grid gap-2">
                        {phrases.map(({ phrase, meaning }, i) => (
                            <div
                                key={i}
                                className="grid gap-x-5 sm:grid-cols-[12rem_minmax(0,1fr)]"
                            >
                                <dt lang="en" className="font-extrabold">
                                    {phrase}
                                </dt>
                                <dd lang="vi">{meaning}</dd>
                            </div>
                        ))}
                    </dl>
                </Part>
            )}
        </div>
    );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="grid gap-3">
            <h3 className="font-heading text-xl font-extrabold">{title}</h3>
            {children}
        </section>
    );
}
