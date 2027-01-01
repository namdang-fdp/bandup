import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { CoverCard } from '@/components/cover-card';
import { Shelf, ShelfItem, shelfSize } from '@/components/shelf';
import { SuggestionCard } from '@/components/suggestion-card';
import { Button } from '@/components/ui/button';
import type { IdeaQuestion } from '../api/ideas';
import { kinds, topics } from '../utils/ai-prompt';
import { IdeaCover } from './idea-cover';

const hrefOf = ({ id, latest }: IdeaQuestion) =>
    latest ? `/ideas/${latest.id}` : `/ideas/questions/${id}`;

/** One question to answer next, then a row of questions for each topic. */
export function IdeaShelves({
    questions,
    kind,
    closed,
}: {
    questions: IdeaQuestion[];
    kind: (typeof kinds)[number] | undefined;
    /** No answer can be submitted now, so none is suggested. */
    closed: boolean;
}) {
    const t = useTranslations('ideas');
    const seeAll = useTranslations('shelf')('seeAll');
    const [step, setStep] = useState(0);
    const open = questions.filter(({ latest }) => !latest);
    const next = closed ? undefined : open[step % (open.length || 1)];
    return (
        <>
            {next && (
                <SuggestionCard
                    heading={t('suggested')}
                    art={<IdeaCover topic={next.topic} kind={next.kind} />}
                    title={<span lang="en">{next.promptEn}</span>}
                    meta={`${t(`topic.${next.topic}`)} · ${t(`kind.${next.kind}`)}`}
                    note={next.promptVi}
                    action={
                        <Button size="lg" asChild>
                            <Link href={hrefOf(next)}>{t('start')}</Link>
                        </Button>
                    }
                    another={
                        open.length > 1 ? () => setStep(step + 1) : undefined
                    }
                    anotherText={t('another')}
                />
            )}
            {topics.map((topic) => {
                const own = questions.filter((q) => q.topic === topic);
                if (!own.length) return null;
                const name = t(`topic.${topic}`);
                return (
                    <Shelf
                        key={topic}
                        name={name}
                        count={t('count', { count: own.length })}
                        action={
                            <Button variant="link" className="px-2" asChild>
                                <Link
                                    href={`/ideas?topic=${topic}${kind ? `&kind=${kind}` : ''}`}
                                    aria-label={`${seeAll}: ${name}`}
                                >
                                    {seeAll}
                                </Link>
                            </Button>
                        }
                    >
                        {own
                            // Those still to answer first.
                            .toSorted(
                                (a, b) =>
                                    Number(!!a.latest) - Number(!!b.latest),
                            )
                            .slice(0, shelfSize)
                            .map((question) => (
                                <ShelfItem key={question.id}>
                                    <Question question={question} />
                                </ShelfItem>
                            ))}
                    </Shelf>
                );
            })}
        </>
    );
}

function Question({ question }: { question: IdeaQuestion }) {
    const t = useTranslations('ideas');
    const { topic, kind, promptEn, latest } = question;
    return (
        <CoverCard
            href={hrefOf(question)}
            art={<IdeaCover topic={topic} kind={kind} />}
            pill={t(`kind.${kind}`)}
            badge={
                latest
                    ? {
                          text: latest.missingCount
                              ? t('state.missing', {
                                    count: latest.missingCount,
                                })
                              : t(`state.${latest.status}`),
                          done: latest.status === 'FEEDBACK_READY',
                      }
                    : undefined
            }
            title={<span lang="en">{promptEn}</span>}
        />
    );
}
