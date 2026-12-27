import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';
import { MediaPlayer } from '@/components/exam/media-player';
import { Segments } from '@/components/segments';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { PreviousTest, TestDraft, TestReview } from '../api/tests';
import {
    compare,
    diffText,
    type Change,
    type Field,
    type FieldName,
    type Media,
    type Names,
    type Place,
} from '../utils/test-diff';
import { useTestText } from './test-labels';
import { TestView, type Spot } from './test-view';

type Renew = { renew: () => void };

const tones = {
    ADDED: 'bg-success-soft text-success',
    REMOVED: 'bg-destructive-soft text-destructive',
    CHANGED: 'bg-warning-soft text-warning',
    MOVED: 'bg-info-soft text-info',
};
/** Read better as a whole than word by word. */
const short: FieldName[] = [
    'title',
    'minutes',
    'exam',
    'source',
    'type',
    'answers',
];

/** A submitted test: what changed since an earlier version, or all of it. */
export function ComparedTest({
    test,
    previous,
    reviews,
    renew,
}: {
    test: TestDraft;
    previous: PreviousTest;
    reviews: TestReview[];
} & Renew) {
    const t = useTranslations('content.changes');
    const text = useTestText();
    const names = useNames();
    const { submission, original } = previous;
    const [view, setView] = useState<'changes' | 'whole'>('changes');
    const [start, setStart] = useState<Spot>();
    const [chosen, choose] = useState<'submission' | 'original'>('submission');
    const since =
        (submission && chosen === 'submission') || !original
            ? 'submission'
            : 'original';
    const base = previous[since];
    const changes = useMemo(
        () => (base ? compare(base, test, names) : []),
        [base, test, names],
    );
    const again =
        reviews.filter(({ action }) => action === 'SUBMIT').length > 1;
    const reason =
        since === 'submission' &&
        base &&
        reviews.findLast(
            ({ action, createdAt }) =>
                action === 'REQUEST_CHANGES' &&
                Date.parse(createdAt) > Date.parse(base.at),
        );
    return (
        <div className="grid min-w-0 gap-4">
            {again && !submission && (
                <Alert className="bg-info-soft border-transparent">
                    <AlertDescription className="text-foreground">
                        {t('notKept')}
                    </AlertDescription>
                </Alert>
            )}
            {base && (
                <Segments
                    label={t('views')}
                    value={view}
                    onChange={(next) => {
                        setStart(undefined);
                        setView(next);
                    }}
                    items={[
                        {
                            value: 'changes',
                            text: t('tab', { count: changes.length }),
                        },
                        { value: 'whole', text: t('whole') },
                    ]}
                    className="justify-self-start"
                />
            )}
            {!base || view === 'whole' ? (
                <TestView test={test} renew={renew} start={start} />
            ) : (
                <>
                    <Card className="gap-3 px-5 py-5 md:px-7">
                        {submission && original && (
                            <Segments
                                label={t('compareWith')}
                                value={since}
                                onChange={choose}
                                items={[
                                    {
                                        value: 'submission',
                                        text: t('submission'),
                                    },
                                    { value: 'original', text: t('original') },
                                ]}
                                className="justify-self-start"
                            />
                        )}
                        <p className="font-semibold">
                            {t(
                                changes.length
                                    ? `since.${since}`
                                    : `none.${since}`,
                                {
                                    count: changes.length,
                                    date: text.date(base.at),
                                    time: text.time(base.at),
                                },
                            )}
                        </p>
                        {reason && (
                            <p className="bg-warning-soft rounded-2xl px-4 py-2.5 break-words whitespace-pre-line">
                                <strong className="font-extrabold">
                                    {t('reason')}
                                </strong>{' '}
                                {reason.note}
                            </p>
                        )}
                    </Card>
                    <Changes
                        // Cards of another comparison are other cards.
                        key={since}
                        test={test}
                        changes={changes}
                        renew={renew}
                        open={(place) => {
                            setStart(place);
                            setView('whole');
                        }}
                    />
                </>
            )}
        </div>
    );
}

function Changes({
    test,
    changes,
    renew,
    open,
}: {
    test: TestDraft;
    changes: Change[];
    open: (place: Spot) => void;
} & Renew) {
    const t = useTranslations('content.changes');
    const page = useId();
    const nameOf = usePlace(test);
    const jump = (i: number) => {
        const card = document.getElementById(`${page}-${i}`);
        card?.focus({ preventScroll: true });
        card?.scrollIntoView();
    };
    return (
        <>
            {changes.length > 1 && (
                <nav aria-label={t('jump')}>
                    <ul className="flex max-h-44 flex-wrap gap-2 overflow-y-auto p-1">
                        {changes.map((change, i) => (
                            <li key={i}>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-auto min-h-9 py-1.5 text-left whitespace-normal"
                                    onClick={() => jump(i)}
                                >
                                    {nameOf(
                                        change,
                                        (change.after ?? change.before)!,
                                    )}
                                </Button>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
            {changes.map((change, i) => {
                const { kind, unit, before, after, fields } = change;
                const name = nameOf(change, (after ?? before)!);
                const was = before && after && nameOf(change, before);
                return (
                    <Card
                        key={i}
                        role="article"
                        id={`${page}-${i}`}
                        tabIndex={-1}
                        aria-labelledby={`${page}-${i}-name`}
                        className="scroll-mt-6 gap-4 px-5 py-6 focus-visible:outline-2 md:px-7"
                    >
                        <div className="flex flex-wrap items-center gap-3">
                            <Badge className={tones[kind]}>
                                {t(`kind.${kind}`)}
                            </Badge>
                            <h2
                                id={`${page}-${i}-name`}
                                className="min-w-0 flex-1 basis-40 font-sans text-base font-extrabold break-words"
                            >
                                {name}
                            </h2>
                            {after && unit !== 'TEST' && (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    aria-label={t('openAt', { place: name })}
                                    onClick={() => open(after)}
                                >
                                    {t('open')}
                                </Button>
                            )}
                        </div>
                        {was && was !== name && (
                            <p className="text-muted-foreground font-semibold">
                                {t('movedFrom', { place: was })}
                            </p>
                        )}
                        {fields.length > 0 && (
                            <dl className="grid gap-4">
                                {fields.map((field) => (
                                    <div
                                        key={field.name}
                                        className="grid min-w-0 gap-1.5"
                                    >
                                        <dt className="text-muted-foreground text-sm font-extrabold">
                                            {t(`field.${field.name}`)}
                                        </dt>
                                        <dd className="min-w-0">
                                            <Compared
                                                field={field}
                                                renew={renew}
                                            />
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </Card>
                );
            })}
        </>
    );
}

/** One field in both versions. Always plain text: no Markdown and no HTML of the author runs. */
function Compared({ field, renew }: { field: Field } & Renew) {
    const t = useTranslations('content.changes');
    if (typeof field.before !== 'string' || typeof field.after !== 'string') {
        const files = (media: Media[] | string, label: string) => (
            <div className="grid min-w-0 content-start gap-2">
                <p className="text-sm font-bold">{label}</p>
                {typeof media !== 'string' &&
                    media.map(({ id, kind, url }) => (
                        <MediaPlayer
                            key={id}
                            kind={kind}
                            url={url}
                            label={label}
                            renew={renew}
                        />
                    ))}
                {!media.length && (
                    <p className="text-muted-foreground">{t('noFile')}</p>
                )}
            </div>
        );
        return (
            <div className="grid gap-4 sm:grid-cols-2">
                {files(field.before, t('before'))}
                {files(field.after, t('after'))}
            </div>
        );
    }
    const { name, before, after } = field;
    if (short.includes(name))
        return (
            <div className="grid justify-items-start gap-1.5">
                {before && <Removed>{before}</Removed>}
                {after && <Added>{after}</Added>}
            </div>
        );
    const pieces = diffText(before, after);
    return (
        <p className="leading-relaxed break-words whitespace-pre-wrap">
            {pieces.map(({ kind, text }, i) =>
                kind === 'removed' ? (
                    <Removed key={i}>{text}</Removed>
                ) : kind === 'added' ? (
                    <Added key={i}>{text}</Added>
                ) : (
                    <span key={i}>
                        {shorten(text, i > 0, i < pieces.length - 1)}
                    </span>
                ),
            )}
        </p>
    );
}

const Removed = ({ children }: { children: string }) => (
    <Mark as="del" className="bg-destructive-soft text-destructive">
        {children}
    </Mark>
);
const Added = ({ children }: { children: string }) => (
    <Mark as="ins" className="bg-success-soft text-success">
        {children}
    </Mark>
);

function Mark({
    as: Tag,
    className,
    children,
}: {
    as: 'del' | 'ins';
    className: string;
    children: string;
}) {
    const t = useTranslations('content.changes');
    return (
        <Tag
            className={`${className} rounded-md box-decoration-clone px-1 break-words whitespace-pre-wrap`}
        >
            <span className="sr-only">
                {t(Tag === 'del' ? 'removed' : 'added')}{' '}
            </span>
            {children}
        </Tag>
    );
}

const context = 80;

/** Keeps the words next to a change and leaves out the rest of what stayed the same. */
function shorten(text: string, after: boolean, before: boolean) {
    if (text.length < context * 4) return text;
    const end = text.indexOf(' ', context);
    const start = text.lastIndexOf(' ', text.length - context);
    if (end < 0 || start <= end) return text;
    return [after && text.slice(0, end), before && text.slice(start)]
        .map((part) => part || '')
        .join(' … ');
}

function useNames(): Names {
    const t = useTranslations('content');
    return useMemo(
        () => ({
            answer: (code) => t(`answer.${code as 'TRUE'}`),
            type: (code) => t(`type.${code as 'MCQ_SINGLE'}`),
            exam: (code) => t(`changes.scope.${code as 'FULL'}`),
            source: (code) => t(`source.${code as 'BOOK'}`),
            topic: (code) => t(`topic.${code as 'OTHER'}`),
            difficulty: (code) => t(`difficulty.${code as 'EASY'}`),
        }),
        [t],
    );
}

/** "Reading · Passage 1, question 3" */
function usePlace(test: TestDraft) {
    const t = useTranslations('content.changes');
    const { part } = useTestText();
    const several = new Set(test.sections.map(({ skill }) => skill)).size > 1;
    return ({ kind, unit }: Change, { partCode, from, to }: Place) => {
        if (unit === 'TEST') return t('info');
        const name = part(partCode, several);
        // A part is known by its name; its numbers only matter when they are what changed.
        if (from === undefined || (unit === 'PART' && kind !== 'MOVED'))
            return name;
        return to! > from
            ? t('range', { part: name, from, to: to! })
            : t('question', { part: name, number: from });
    };
}
