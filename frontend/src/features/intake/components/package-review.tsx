'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useKeys } from '@/lib/hooks/use-keys';
import {
    getSolveCost,
    publishItems,
    retractPackage,
    returnItems,
    solveItems,
    type PackageAction,
    type ReviewItem,
    type ReviewPackage,
    type SeenItem,
} from '../api/packages';
import { packagesKey, useReviewPackage } from '../hooks/use-packages';
import { newVersionHref, nextToRead, readingHref } from '../reading';
import { Findings } from './findings';
import { Key } from './key';
import { NewVersion } from './new-version';
import { StateBadge } from './state-badge';

type Kind = PackageAction['kind'];

const groups = [
    'NEEDS_REVIEW',
    'PASSED',
    'PENDING',
    'REJECTED',
    'DONE',
] as const;

/** Decided items have a place of their own, whatever the machine said about them. */
const groupOf = ({ group, revision }: ReviewItem) =>
    revision || group === 'PENDING' || group === 'REJECTED' ? group : 'DONE';

const seen = (items: ReviewItem[]): SeenItem[] =>
    items.map(({ id, revision }) => ({ id, revision: revision! }));

export function PackageReview({ id }: { id: string }) {
    const t = useTranslations('intake.review');
    const query = useReviewPackage(id);
    return (
        <OpenPage
            query={query}
            back={{ href: '/admin/intake', text: t('title') }}
        >
            {(sent) => <Review sent={sent} />}
        </OpenPage>
    );
}

function Review({ sent }: { sent: ReviewPackage }) {
    const t = useTranslations('intake.review');
    const content = useTranslations('content');
    const errors = useTranslations('errors');
    const text = useExamText();
    const router = useRouter();
    const hint = useId();
    const [selected, select] = useState<ReadonlySet<string>>(new Set());
    const [asking, ask] = useState<Kind | null>(null);
    const { id, items, samples, source, own, mayPublish, action } = sent;

    const waiting = items.filter(({ revision }) => revision);
    const passed = waiting.filter(({ group }) => group === 'PASSED');
    const lists: Record<Kind, ReviewItem[]> = {
        PUBLISH: mayPublish ? passed : [],
        SOLVE: sent.solvable ? passed.filter(({ solved }) => !solved) : [],
        // Only what is still there: somebody else may have decided meanwhile.
        RETURN: own ? [] : waiting.filter((item) => selected.has(item.id)),
        RETRACT: sent.mayRetract
            ? items.filter((item) => item.content?.state === 'PUBLISHED')
            : [],
    };
    const busy = sent.processing || action?.status === 'RUNNING';
    const locked = samples.read < samples.needed;
    const next = nextToRead(sent);
    const nextHref = next && readingHref(sent, next);
    const may = (kind: Kind) =>
        !busy && lists[kind].length > 0 && !(kind === 'PUBLISH' && locked);

    useKeys((key) => {
        if (asking) return false;
        const pressed = key.toLowerCase();
        if (pressed === 'j' && nextHref) router.push(nextHref);
        else if (pressed === 'p' && may('PUBLISH')) ask('PUBLISH');
        else if (pressed === 'r' && may('RETURN')) ask('RETURN');
        else return false;
        return true;
    });

    const toggle = (ids: string[], on: boolean) =>
        select((before) => {
            const after = new Set(before);
            for (const one of ids)
                if (on) after.add(one);
                else after.delete(one);
            return after;
        });
    const button = (kind: Kind) => ({
        disabled: !may(kind),
        onClick: () => ask(kind),
        children: t(`do.${kind}`, { count: lists[kind].length }),
    });
    return (
        <Workspace
            title={sent.title}
            description={[
                t('from', {
                    name: sent.senderName ?? content('unknownUser'),
                    token: sent.tokenName,
                }),
                `${text.date(sent.createdAt)} ${text.time(sent.createdAt)}`,
            ].join(' · ')}
            back={{ href: '/admin/intake', text: t('title') }}
        >
            {/* First in the page, so that a phone does not hide it below all items. */}
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
                <Card className="gap-5 px-5 lg:sticky lg:top-6 lg:order-last lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
                    <div className="min-w-0">
                        <p className="text-muted-foreground text-sm font-semibold">
                            {t('source')} · {content(`source.${source.kind}`)}
                        </p>
                        <p className="font-extrabold break-words">
                            {source.url ? (
                                <a
                                    href={source.url}
                                    target="_blank"
                                    rel="noopener noreferrer nofollow"
                                    className="text-brand-text focus-visible:ring-ring/50 rounded-md underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                                >
                                    {source.name}
                                    <ExternalLink
                                        aria-hidden
                                        className="ml-1.5 inline size-4"
                                    />
                                </a>
                            ) : (
                                source.name
                            )}
                        </p>
                    </div>
                    {own && !mayPublish && (
                        <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
                            {errors('OWN_PACKAGE')}
                        </p>
                    )}
                    {sent.processing && (
                        <p
                            role="status"
                            className="bg-info-soft rounded-2xl px-4 py-3 font-semibold"
                        >
                            {t('checking')}
                        </p>
                    )}
                    {samples.needed > 0 && (
                        <div className="grid gap-2">
                            <p className="font-extrabold">
                                {t('samples', samples)}
                            </p>
                            <Progress
                                aria-hidden
                                value={(100 * samples.read) / samples.needed}
                            />
                            <p
                                id={hint}
                                className="text-muted-foreground text-sm font-semibold"
                            >
                                {t('samplesText')}
                            </p>
                        </div>
                    )}
                    <div className="grid gap-2.5">
                        {nextHref && (
                            <Button
                                variant={locked ? 'default' : 'secondary'}
                                asChild
                            >
                                <Link href={nextHref}>
                                    {t(next.sample ? 'nextSample' : 'nextItem')}
                                    <ArrowRight />
                                    <Key name="J" />
                                </Link>
                            </Button>
                        )}
                        {lists.PUBLISH.length > 0 && (
                            <Button
                                {...button('PUBLISH')}
                                variant={locked ? 'secondary' : 'default'}
                                aria-describedby={locked ? hint : undefined}
                            >
                                <Check />
                                {button('PUBLISH').children}
                                <Key name="P" />
                            </Button>
                        )}
                        {lists.SOLVE.length > 0 && (
                            <Button {...button('SOLVE')} variant="outline" />
                        )}
                        {waiting.length > 0 && !own && (
                            <>
                                <Button {...button('RETURN')} variant="outline">
                                    {button('RETURN').children}
                                    <Key name="R" />
                                </Button>
                                {!lists.RETURN.length && (
                                    <p className="text-muted-foreground text-sm font-semibold">
                                        {t('selectHint')}
                                    </p>
                                )}
                            </>
                        )}
                        {lists.RETRACT.length > 0 && (
                            <Button {...button('RETRACT')} variant="outline" />
                        )}
                    </div>
                </Card>
                <div className="grid min-w-0 gap-5">
                    {action && <Report action={action} items={items} />}
                    {groups.map((group) => {
                        const inside = items
                            .filter((item) => groupOf(item) === group)
                            .toSorted(
                                (a, b) => Number(b.sample) - Number(a.sample),
                            );
                        if (!inside.length) return null;
                        const all = inside.every((item) =>
                            selected.has(item.id),
                        );
                        return (
                            <Card
                                key={group}
                                className="block px-5 py-4 md:px-6"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-xl">
                                        {t(`group.${group}`)}{' '}
                                        <span className="text-muted-foreground tabular-nums">
                                            {inside.length}
                                        </span>
                                    </h2>
                                    {!own &&
                                        inside.length > 1 &&
                                        inside[0].revision && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                    toggle(
                                                        inside.map(
                                                            (item) => item.id,
                                                        ),
                                                        !all,
                                                    )
                                                }
                                            >
                                                {t(
                                                    all
                                                        ? 'selectNone'
                                                        : 'selectAll',
                                                )}
                                            </Button>
                                        )}
                                </div>
                                <ul className="divide-y">
                                    {inside.map((item) => (
                                        <Item
                                            key={item.id}
                                            item={item}
                                            href={readingHref(sent, item)}
                                            newHref={
                                                item.content
                                                    ? newVersionHref(
                                                          sent.type,
                                                          item.content,
                                                      )
                                                    : undefined
                                            }
                                            selected={selected.has(item.id)}
                                            onSelect={
                                                item.revision && !own
                                                    ? (on) =>
                                                          toggle([item.id], on)
                                                    : undefined
                                            }
                                        />
                                    ))}
                                </ul>
                            </Card>
                        );
                    })}
                </div>
            </div>
            {asking && (
                <Ask
                    packageId={id}
                    kind={asking}
                    items={lists[asking]}
                    onClose={() => ask(null)}
                />
            )}
        </Workspace>
    );
}

function Item({
    item,
    href,
    newHref,
    selected,
    onSelect,
}: {
    item: ReviewItem;
    href?: string;
    /** The new version of what is published, once it waits for a review. */
    newHref?: string;
    selected: boolean;
    /** Missing when nobody can decide about it, or not this reviewer. */
    onSelect?: (on: boolean) => void;
}) {
    const t = useTranslations('intake.review');
    const { content, ref } = item;
    const title = content?.title ?? ref;
    const notes = [
        item.sample && t('sample'),
        item.read && t('read'),
        item.solved && t('solved'),
        item.edited && t('edited'),
    ].filter(Boolean);
    return (
        <li className="flex gap-2 py-4">
            {onSelect && (
                <label className="-mt-2 -ml-2 grid size-10 shrink-0 cursor-pointer place-items-center">
                    <Checkbox
                        checked={selected}
                        onCheckedChange={(on) => onSelect(on === true)}
                        aria-label={t('select', { title })}
                        className="size-5"
                    />
                </label>
            )}
            <div className="grid min-w-0 flex-1 gap-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <div className="min-w-0 flex-1 basis-48">
                        {content && (
                            <p className="font-extrabold break-words">
                                {href ? (
                                    <Link
                                        href={href}
                                        className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md outline-none focus-visible:ring-[3px]"
                                    >
                                        {title}
                                    </Link>
                                ) : (
                                    title
                                )}
                            </p>
                        )}
                        <p className="text-muted-foreground font-mono text-sm break-all">
                            {ref}
                        </p>
                    </div>
                    {notes.map((note) => (
                        <Badge
                            key={String(note)}
                            variant="outline"
                            className="h-7 px-3 text-[0.8125rem]"
                        >
                            {note}
                        </Badge>
                    ))}
                    {!item.revision && item.group !== 'PENDING' && (
                        <StateBadge
                            state={
                                item.group === 'REJECTED'
                                    ? 'REJECTED'
                                    : (content?.state ?? 'DELETED')
                            }
                        />
                    )}
                </div>
                {content?.newVersion && newHref && (
                    <NewVersion
                        title={title}
                        version={content.newVersion}
                        href={newHref}
                    />
                )}
                <Findings findings={item.findings} />
            </div>
        </li>
    );
}

/** How far the last action is, then what it left behind and why. */
function Report({
    action: { kind, status, total, results },
    items,
}: {
    action: PackageAction;
    items: ReviewItem[];
}) {
    const t = useTranslations('intake.review');
    const reason = useReason();
    const running = status === 'RUNNING';
    const left = results.filter(({ done }) => !done);
    const done = running ? results.length : results.length - left.length;
    const names = new Map(
        items.map(({ id, ref, content }) => [id, content?.title ?? ref]),
    );
    return (
        <Card className="gap-3 px-5 py-4 md:px-6">
            <p role="status" className="font-extrabold">
                {t(`${running ? 'running' : 'done'}.${kind}`, { done, total })}
            </p>
            {running && (
                <Progress aria-hidden value={(100 * results.length) / total} />
            )}
            {status === 'FAILED' && (
                <p className="bg-warning-soft rounded-2xl px-4 py-2.5 font-semibold">
                    {t('stopped')}
                </p>
            )}
            {!running && left.length > 0 && (
                <div data-left className="grid gap-1.5">
                    <h2 className="text-muted-foreground text-sm font-bold">
                        {t('left')}
                    </h2>
                    <ul className="grid gap-1.5">
                        {left.map((result) => (
                            <li
                                key={result.itemId}
                                className="text-[0.9375rem] break-words"
                            >
                                <strong>{names.get(result.itemId)}</strong>:{' '}
                                {reason(result)}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Card>
    );
}

function useReason() {
    const own = useTranslations('intake.reason');
    const errors = useTranslations('errors');
    const { part } = useExamText();
    return ({ reason, text }: PackageAction['results'][number]) => {
        const words = own.has(reason as 'CHANGED')
            ? own(reason as 'CHANGED')
            : errors.has(reason as 'NOT_FOUND')
              ? errors(reason as 'NOT_FOUND')
              : reason;
        const more =
            reason === 'NO_TRANSCRIPT'
                ? text
                      ?.split(', ')
                      .map((code) => part(code))
                      .join(', ')
                : text;
        return more ? `${words} ${more}` : words;
    };
}

/** Asks before something happens to many items at once. */
function Ask({
    packageId,
    kind,
    items,
    onClose,
}: {
    packageId: string;
    kind: Kind;
    items: ReviewItem[];
    onClose: () => void;
}) {
    const t = useTranslations('intake.review');
    const content = useTranslations('content');
    const field = useId();
    const queries = useQueryClient();
    const message = useErrorMessage();
    // As it was when the question opened: the page behind may read the package again.
    const [{ chosen, count }] = useState(() => ({
        chosen: seen(items),
        count: items.length,
    }));
    const [note, write] = useState('');
    const [tried, setTried] = useState(false);
    const needsNote = kind === 'RETURN' || kind === 'RETRACT';
    const missing = needsNote && !note.trim();
    const cost = useQuery({
        queryKey: ['package-cost', packageId, chosen],
        queryFn: () => getSolveCost(packageId, chosen),
        enabled: kind === 'SOLVE',
        staleTime: Infinity,
        gcTime: 0,
    });
    const act = useMutation({
        mutationFn: () =>
            ({
                PUBLISH: () => publishItems(packageId, chosen),
                SOLVE: () => solveItems(packageId, chosen),
                RETURN: () => returnItems(packageId, chosen, note.trim()),
                RETRACT: () => retractPackage(packageId, note.trim()),
            })[kind](),
        onSuccess: async () => {
            await queries.invalidateQueries({ queryKey: [packagesKey] });
            onClose();
        },
    });
    const error = act.error ?? cost.error;
    return (
        <AlertDialog
            open
            onOpenChange={(open) => !open && !act.isPending && onClose()}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t(`ask.${kind}.title`, { count })}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {t(`ask.${kind}.text`)}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {kind === 'SOLVE' && !cost.error && <Cost cost={cost.data} />}
                {needsNote && (
                    <div className="grid gap-2">
                        <Label htmlFor={field}>{t('note')}</Label>
                        <Textarea
                            id={field}
                            value={note}
                            onChange={({ target }) => write(target.value)}
                            maxLength={1000}
                            aria-invalid={tried && missing}
                            aria-describedby={
                                tried && missing ? `${field}-error` : undefined
                            }
                            className="max-h-[40dvh] min-h-28"
                        />
                        {tried && missing && (
                            <p
                                id={`${field}-error`}
                                role="alert"
                                className="text-destructive text-sm font-semibold"
                            >
                                {t('noteRequired')}
                            </p>
                        )}
                    </div>
                )}
                <FormError>{error && message(error)}</FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={act.isPending}>
                        {content('cancel')}
                    </AlertDialogCancel>
                    <MorphButton
                        variant={kind === 'RETRACT' ? 'destructive' : 'default'}
                        phase={act.isPending ? 'busy' : 'idle'}
                        busyLabel={t('working')}
                        disabled={kind === 'SOLVE' && !cost.data}
                        onClick={() => {
                            setTried(true);
                            if (!missing) act.mutate();
                        }}
                    >
                        {t(`ask.${kind}.confirm`)}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function Cost({
    cost,
}: {
    cost?: { expected: number; most: number; left: number };
}) {
    const t = useTranslations('intake.review');
    const locale = useLocale();
    const usd = (value: number) =>
        value.toLocaleString(locale, {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 3,
        });
    return (
        <div className="bg-muted grid gap-1 rounded-2xl px-4 py-3">
            <p aria-live="polite" className="font-semibold">
                {cost
                    ? t('cost', {
                          expected: usd(cost.expected),
                          most: usd(cost.most),
                      })
                    : t('costBusy')}
            </p>
            {cost && (
                <p className="text-muted-foreground text-sm font-semibold">
                    {t('costLeft', { left: usd(cost.left) })}
                </p>
            )}
        </div>
    );
}
