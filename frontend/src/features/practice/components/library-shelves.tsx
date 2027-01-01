import { useQueries } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Shelf, ShelfItem, shelfSize } from '@/components/shelf';
import { SuggestionCard } from '@/components/suggestion-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Clip } from '../api/library';
import { libraryQuery } from '../hooks/use-library';
import { clipNames } from '../utils/clip-names';
import {
    ClipArt,
    ClipCard,
    ClipDialog,
    subjects,
    useTopicName,
} from './clip-card';

const tabs = ['short', 'ielts', 'vstep'] as const;
export type Tab = (typeof tabs)[number];

const page = { page: 0, size: shelfSize };

const unfinished = ({ sentenceCount, dictationDone, shadowingDone }: Clip) =>
    !sentenceCount || Math.max(dictationDone, shadowingDone) < sentenceCount;

export function EmptyLibrary() {
    const t = useTranslations('practice.library');
    return (
        <Card className="enter items-center gap-4 px-6 py-14 text-center">
            <Image src="/bu-writing.svg" width={150} height={150} alt="" />
            <h2 className="text-2xl">{t('emptyTitle')}</h2>
            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                {t('emptyText')}
            </p>
        </Card>
    );
}

/** One clip to go on with, then a row of clips for each kind. */
export function LibraryShelves({
    tab,
    onTab,
}: {
    tab: Tab | undefined;
    onTab: (tab: Tab | undefined) => void;
}) {
    const t = useTranslations('practice.library');
    const topicName = useTopicName();
    const rows = [
        ...(['IDIOM', 'GRAMMAR'] as const).map((topic) => ({
            tab: 'short',
            name: topicName(topic)!,
            filter: { topic },
        })),
        // Only listening parts of IELTS have a subject.
        ...subjects.map((topic) => ({
            tab: 'ielts',
            name: topicName(topic)!,
            filter: { topic },
        })),
        // Also what has no subject yet.
        ...(['IELTS', 'VSTEP'] as const).map((source) => ({
            tab: source.toLowerCase(),
            name: t('exam', { exam: source }),
            filter: { source },
        })),
    ];
    const queries = useQueries({
        queries: [{ practised: true }, ...rows.map((row) => row.filter)].map(
            (filter) => libraryQuery({ ...filter, ...page }),
        ),
    });
    const waiting =
        queries.find((query) => query.isError) ??
        queries.find((query) => !query.data);
    if (waiting) return <ListState query={waiting}>{() => null}</ListState>;
    const [practised, ...lists] = queries.map((query) => query.data!);
    // A part of a test is in the row of its subject and in that of its exam.
    const all = [
        ...new Map(
            lists.flatMap(({ data }) => data).map((clip) => [clip.id, clip]),
        ).values(),
    ];
    if (!all.length) return <EmptyLibrary />;
    return (
        <div className="grid min-w-0 gap-8">
            <Segments
                className="justify-self-start"
                label={t('tabLabel')}
                value={tab ?? 'all'}
                items={(['all', ...tabs] as const).map((value) => ({
                    value,
                    text: t(`tabs.${value}`),
                }))}
                onChange={(next) => onTab(next === 'all' ? undefined : next)}
            />
            <Suggested practised={practised.data} fresh={all} />
            {rows.map((row, index) => {
                if (tab && row.tab !== tab) return null;
                const href = `/listening?${new URLSearchParams(row.filter)}`;
                return (
                    <Row
                        key={href}
                        name={row.name}
                        href={href}
                        clips={lists[index].data}
                        total={lists[index].meta.total}
                    />
                );
            })}
        </div>
    );
}

function Row({
    name,
    href,
    clips,
    total,
}: {
    name: string;
    href: string;
    clips: Clip[];
    total: number;
}) {
    const t = useTranslations('practice.library');
    const seeAll = useTranslations('shelf')('seeAll');
    if (!clips.length) return null;
    return (
        <Shelf
            name={name}
            count={t('count', { count: total })}
            action={
                <Button variant="link" className="px-2" asChild>
                    <Link href={href} aria-label={`${seeAll}: ${name}`}>
                        {seeAll}
                    </Link>
                </Button>
            }
        >
            {clips.map((clip) => (
                <ShelfItem key={clip.id}>
                    <ClipCard clip={clip} />
                </ShelfItem>
            ))}
        </Shelf>
    );
}

/** What was left half done comes first, then something new. */
function Suggested({ practised, fresh }: { practised: Clip[]; fresh: Clip[] }) {
    const t = useTranslations('practice.library');
    const { part } = useExamText();
    const topicName = useTopicName();
    const [step, setStep] = useState(0);
    const list = [
        // The previous backend ignores `practised`.
        ...practised.filter((c) => c.lastPractisedAt && unfinished(c)),
        ...fresh.filter((c) => !c.lastPractisedAt && unfinished(c)),
    ];
    const clip = list[step % (list.length || 1)];
    if (!clip) return null;
    const names = clipNames(clip, part);
    const title = names.title ?? t('untitled');
    const { id, dictationDone, shadowingDone, sentenceCount: total } = clip;
    const resume = [
        {
            done: dictationDone,
            href: `/listening/${id}`,
            button: t('resumeDictation'),
            note: t('dictationProgress', { done: dictationDone, total }),
        },
        {
            done: shadowingDone,
            href: `/listening/${id}?mode=shadowing`,
            button: t('resumeShadowing'),
            note: t('shadowingProgress', { done: shadowingDone, total }),
        },
    ].find(({ done }) => done > 0 && done < total);
    return (
        <SuggestionCard
            heading={clip.lastPractisedAt ? t('continue') : t('begin')}
            art={<ClipArt clip={clip} />}
            title={title}
            meta={
                names.from ??
                [clip.level, topicName(clip.topic)].filter(Boolean).join(' · ')
            }
            note={resume?.note}
            action={
                resume ? (
                    <Button size="lg" asChild>
                        <Link href={resume.href}>{resume.button}</Link>
                    </Button>
                ) : (
                    <ClipDialog
                        clip={clip}
                        trigger={<Button size="lg">{t('start')}</Button>}
                    />
                )
            }
            another={list.length > 1 ? () => setStep(step + 1) : undefined}
            anotherText={t('another')}
        />
    );
}
