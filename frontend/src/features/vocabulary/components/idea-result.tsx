'use client';

import { ArrowRight, PartyPopper } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { submitIdea, type Idea, type IdeaFeedback } from '../api/ideas';
import { useDeckAction } from '../hooks/use-decks';
import { useIdea, useIdeas } from '../hooks/use-ideas';
import { draftOf, nextQuestion } from '../utils/ideas';
import { MissingWord } from './missing-word';

/** One submitted answer: waiting, failed, or with what the AI says about it. */
export function IdeaResult({ id }: { id: string }) {
    const t = useTranslations('ideas');
    const idea = useIdea(id);
    return (
        <Workspace
            title={t('resultTitle')}
            back={{ href: '/ideas', text: t('title') }}
        >
            {/* Always there, so a screen reader hears that the wait is over. */}
            <p role="status" className="sr-only">
                {idea.data && t(`status.${idea.data.status}`)}
            </p>
            <ListState query={idea}>
                {(data) => (
                    <>
                        <Card className="gap-2 px-6">
                            <p className="text-muted-foreground text-sm font-semibold">
                                {t(`topic.${data.question.topic}`)} ·{' '}
                                {t(`kind.${data.question.kind}`)}
                            </p>
                            <h2 lang="en" className="text-xl text-pretty">
                                {data.question.promptEn}
                            </h2>
                        </Card>
                        {data.feedback ? (
                            <Feedback idea={data} feedback={data.feedback} />
                        ) : data.status === 'FAILED' ? (
                            <Failed idea={data} />
                        ) : (
                            <Waiting idea={data} />
                        )}
                    </>
                )}
            </ListState>
        </Workspace>
    );
}

function Written({ answer }: { answer: string }) {
    const t = useTranslations('ideas');
    return (
        <Card className="gap-2 px-6">
            <h2 className="text-lg">{t('yours')}</h2>
            <p className="break-words whitespace-pre-wrap">{answer}</p>
        </Card>
    );
}

function Waiting({ idea }: { idea: Idea }) {
    const t = useTranslations('ideas');
    return (
        <>
            <Card className="items-center gap-3 px-6 py-10 text-center">
                <Image src="/bu-writing.svg" width={130} height={130} alt="" />
                <h2 className="text-2xl">{t('status.SUBMITTED')}</h2>
                <p className="text-muted-foreground max-w-[52ch] text-pretty">
                    {t('waitingText')}
                </p>
            </Card>
            <Written answer={idea.answer} />
        </>
    );
}

function Failed({ idea }: { idea: Idea }) {
    const t = useTranslations('ideas');
    const message = useErrorMessage();
    const router = useRouter();
    const { session } = useAccount();
    const again = useDeckAction(submitIdea, ['vocabulary', 'ideas']);
    const busy = again.isPending || again.isSuccess;
    return (
        <>
            <Card className="items-center gap-3 px-6 py-10 text-center">
                <Image src="/bu-sad.svg" width={130} height={130} alt="" />
                <h2 className="text-2xl">{t('status.FAILED')}</h2>
                <p className="text-muted-foreground max-w-[52ch] text-pretty">
                    {t('failedText')}
                </p>
                <FormError>{again.error && message(again.error)}</FormError>
                <div className="flex flex-wrap justify-center gap-3">
                    <Button
                        variant="outline"
                        onClick={() => {
                            draftOf(session.id, idea.question.id).write(
                                idea.answer,
                            );
                            router.push(`/ideas/questions/${idea.question.id}`);
                        }}
                    >
                        {t('edit')}
                    </Button>
                    <MorphButton
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('submitting')}
                        onClick={() =>
                            again.mutate(
                                {
                                    questionId: idea.question.id,
                                    targetLevel: idea.targetLevel,
                                    answer: idea.answer,
                                },
                                {
                                    onSuccess: ({ id }) =>
                                        router.replace(`/ideas/${id}`),
                                },
                            )
                        }
                    >
                        {t('retry')}
                    </MorphButton>
                </div>
            </Card>
            <Written answer={idea.answer} />
        </>
    );
}

function Feedback({
    idea,
    feedback: { praise, segments, sample, upgrade },
}: {
    idea: Idea;
    feedback: IdeaFeedback;
}) {
    const t = useTranslations('ideas');
    const ideas = useIdeas();
    const next = nextQuestion(ideas.data?.questions ?? [], idea.question.id);
    const changes = segments.filter(({ replacement }) => replacement !== null);
    return (
        <>
            <div className="bg-success-soft enter flex items-center gap-4 rounded-3xl px-6 py-4">
                <Image
                    src="/bu-celebrate.svg"
                    width={72}
                    height={72}
                    alt=""
                    className="shrink-0"
                />
                <p className="min-w-0 font-bold break-words">{praise}</p>
            </div>
            {idea.reused.length > 0 && (
                <div className="bg-brand-soft flex items-start gap-3 rounded-2xl px-5 py-4">
                    <PartyPopper
                        aria-hidden
                        className="text-brand-text mt-0.5 size-5 shrink-0"
                    />
                    <p className="min-w-0 break-words">
                        <strong>{t('reused')}</strong>{' '}
                        <span lang="en">{idea.reused.join(', ')}</span>
                    </p>
                </div>
            )}
            <Card className="gap-4 px-6">
                <h2 className="text-lg">{t('yours')}</h2>
                <p
                    lang="en"
                    className="leading-loose break-words whitespace-pre-wrap"
                >
                    {segments.map((segment, at) => (
                        <Segment key={at} segment={segment} />
                    ))}
                </p>
                {changes.length > 0 && (
                    <ul className="grid gap-3 border-t pt-4">
                        {changes.map(({ text, replacement, note }, at) => (
                            <li key={at} className="min-w-0 break-words">
                                <span className="font-bold">
                                    {text}{' '}
                                    <ArrowRight
                                        aria-hidden
                                        className="inline size-4"
                                    />{' '}
                                    <span lang="en">{replacement}</span>
                                </span>
                                {note && (
                                    <span className="text-muted-foreground block text-sm">
                                        {note}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>
            <div className="grid items-start gap-5 md:grid-cols-2">
                <Version
                    title={t('sample', { level: idea.targetLevel })}
                    version={sample}
                />
                <Version
                    title={t('upgrade', { level: idea.upgradeLevel })}
                    version={upgrade}
                />
            </div>
            <Card className="gap-2 px-6">
                <h2 className="text-lg">{t('missing')}</h2>
                {idea.terms.length ? (
                    <ul className="divide-y">
                        {idea.terms.map((term) => (
                            <MissingWord key={term.id} term={term} />
                        ))}
                    </ul>
                ) : (
                    <p className="text-muted-foreground">{t('noneMissing')}</p>
                )}
            </Card>
            <div className="flex flex-wrap justify-end gap-3">
                <Button variant="outline" asChild>
                    <Link href={`/ideas/questions/${idea.question.id}`}>
                        {t('again')}
                    </Link>
                </Button>
                <Button asChild>
                    <Link
                        href={next ? `/ideas/questions/${next.id}` : '/ideas'}
                    >
                        {t(next ? 'next' : 'all')}
                    </Link>
                </Button>
            </div>
        </>
    );
}

/** A piece of the answer. What it is shows in its shape and is read out, not only in a colour. */
function Segment({
    segment: { text, kind, replacement },
}: {
    segment: IdeaFeedback['segments'][number];
}) {
    const t = useTranslations('ideas.mark');
    if (!kind) return text;
    if (kind === 'KEEP')
        return (
            <span className="decoration-success underline decoration-2 underline-offset-4">
                <Spoken>{t('KEEP')}</Spoken>
                {text}
            </span>
        );
    return (
        <>
            <del
                lang={kind === 'GAP' ? 'vi' : undefined}
                className="text-muted-foreground"
            >
                <Spoken>{t(kind)}</Spoken>
                {text}
            </del>{' '}
            <ins
                className={
                    kind === 'GAP'
                        ? 'bg-brand-soft text-brand-text rounded-md px-1.5 py-0.5 font-bold no-underline'
                        : 'bg-warning-soft rounded-md px-1.5 py-0.5 font-bold no-underline'
                }
            >
                <Spoken>{t('new')}</Spoken>
                {replacement}
            </ins>
        </>
    );
}

const Spoken = ({ children }: { children: string }) => (
    <span className="sr-only">{children}: </span>
);

function Version({
    title,
    version: { text, translation, note },
}: {
    title: string;
    version: IdeaFeedback['sample'];
}) {
    return (
        <Card className="min-w-0 gap-3 px-6 break-words">
            <h2 className="text-lg">{title}</h2>
            <p lang="en" className="font-semibold whitespace-pre-wrap">
                {text}
            </p>
            <p lang="vi" className="text-muted-foreground whitespace-pre-wrap">
                {translation}
            </p>
            <p className="border-t pt-3 text-sm">{note}</p>
        </Card>
    );
}
