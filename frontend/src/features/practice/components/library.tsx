'use client';

import { Mic, PencilLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { exams, known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { Clip } from '../api/library';
import { useLibrary } from '../hooks/use-library';
import { clipNames } from '../utils/clip-names';
import { ClipCover } from './clip-cover';

/** Fills rows of two and of three. */
const pageSize = 24;
const topics = ['IDIOM', 'DAILY_LIFE', 'FILM', 'SCIENCE', 'GRAMMAR'] as const;
/** Those to filter by. shortcut: a list by hand, add a topic with its first lesson. */
const filledTopics = ['IDIOM', 'GRAMMAR'] as const;
const levels = ['A2', 'B1', 'B2', 'C1'] as const;
/** One part of the bar of filters. */
const filterLook =
    'h-full! rounded-none border-0 bg-transparent py-0 shadow-none first:rounded-l-full last:rounded-r-full focus-visible:ring-[3px]';

/** Short lessons and the listening parts of tests, to practise sentence by sentence. */
export function Library() {
    const t = useTranslations('practice.library');
    const list = useTranslations('content.list');
    const filters = useListFilters();
    const { params, page, filter } = filters;
    const topic = known(params.get('topic'), [...filledTopics]);
    // Tests have no topic and no level, so one choice drops the other.
    const source = topic ? undefined : known(params.get('source'), exams);
    const level = source ? undefined : known(params.get('level'), [...levels]);
    const clips = useLibrary({ source, topic, level, page, size: pageSize });
    const choose = (value: string) => {
        const exam = known(value, exams);
        filter({
            topic: known(value, [...filledTopics]),
            source: exam,
            ...(exam && { level: undefined }),
        });
    };
    return (
        <Workspace
            title={t('title')}
            description={t('text')}
            actions={
                <div className="bg-card flex h-11 items-center rounded-full shadow-sm">
                    <Select
                        value={topic ?? source ?? 'ALL'}
                        onValueChange={choose}
                    >
                        <SelectTrigger
                            aria-label={t('kind')}
                            className={filterLook}
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end">
                            <SelectItem value="ALL">{t('all')}</SelectItem>
                            <SelectGroup>
                                <SelectLabel className="px-3">
                                    {t('topics')}
                                </SelectLabel>
                                {filledTopics.map((code) => (
                                    <SelectItem key={code} value={code}>
                                        {t(`topic.${code}`)}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                            <SelectGroup>
                                <SelectLabel className="px-3">
                                    {t('tests')}
                                </SelectLabel>
                                {exams.map((exam) => (
                                    <SelectItem key={exam} value={exam}>
                                        {t('exam', { exam })}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    {!source && (
                        <Select
                            value={level ?? 'ALL'}
                            onValueChange={(next) =>
                                filter({
                                    level: next === 'ALL' ? undefined : next,
                                })
                            }
                        >
                            <SelectTrigger
                                aria-label={t('level')}
                                className={cn(
                                    filterLook,
                                    'before:bg-border before:mr-2 before:-ml-4 before:h-5 before:w-px',
                                )}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                                <SelectItem value="ALL">
                                    {t('allLevels')}
                                </SelectItem>
                                {levels.map((code) => (
                                    <SelectItem key={code} value={code}>
                                        {code}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>
            }
        >
            <ListState query={clips}>
                {({ data }) =>
                    data.length ? (
                        <ul
                            aria-busy={clips.isPlaceholderData}
                            className="grid gap-5 transition-opacity aria-busy:opacity-60 sm:grid-cols-2 xl:grid-cols-3"
                        >
                            {data.map((clip) => (
                                <li key={clip.id} className="min-w-0">
                                    <ClipCard clip={clip} />
                                </li>
                            ))}
                        </ul>
                    ) : topic || source || level || page ? (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">{t('noMatch')}</p>
                            <Button
                                variant="outline"
                                onClick={() => filters.clear()}
                            >
                                {list('clear')}
                            </Button>
                        </Card>
                    ) : (
                        <Card className="enter items-center gap-4 px-6 py-14 text-center">
                            <Image
                                src="/bu-writing.svg"
                                width={150}
                                height={150}
                                alt=""
                            />
                            <h2 className="text-2xl">{t('emptyTitle')}</h2>
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('emptyText')}
                            </p>
                        </Card>
                    )
                }
            </ListState>
            <Pager
                filters={filters}
                total={clips.data?.meta.total ?? 0}
                size={pageSize}
            />
        </Workspace>
    );
}

const clock = (ms: number) => {
    const seconds = Math.round(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Opens the choice of what to practise, so that the clip itself has one task. */
function ClipCard({ clip }: { clip: Clip }) {
    const t = useTranslations('practice.library');
    const { part } = useExamText();
    // The clip's page needs them for the way back.
    const filters = useSearchParams();
    const address = (mode?: string) => {
        const params = new URLSearchParams(filters);
        if (mode) params.set('mode', mode);
        return `/listening/${clip.id}${params.size ? '?' : ''}${params}`;
    };
    const topic = known(clip.topic, [...topics]);
    const names = clipNames(clip, part);
    const title = names.title ?? t('untitled');
    const modes = [
        {
            name: t('dictation'),
            text: t('dictationText'),
            href: address(),
            done: clip.dictationDone,
            icon: PencilLine,
            look: 'bg-skill-listening-soft text-skill-listening',
            bar: '',
        },
        {
            name: t('shadowing'),
            text: t('shadowingText'),
            href: address('shadowing'),
            done: clip.shadowingDone,
            icon: Mic,
            look: 'bg-skill-speaking-soft text-skill-speaking',
            bar: 'bg-skill-speaking-soft [&>*]:bg-skill-speaking',
        },
    ];
    const choices = useRef<HTMLUListElement>(null);
    const begun = modes.filter(({ done }) => done > 0);
    return (
        <Dialog>
            <DialogTrigger className="group focus-visible:ring-ring/50 bg-card flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-3xl text-left shadow-sm transition-shadow outline-none hover:shadow-lg focus-visible:ring-[3px]">
                <span className="relative block aspect-video w-full overflow-hidden">
                    <ClipCover {...clip} />
                    {clip.partCode && (
                        // Without a title the line below names the part too.
                        <span
                            aria-hidden={!clip.title}
                            className="absolute top-4 left-5 text-3xl font-extrabold text-[#351d2d]"
                        >
                            {part(clip.partCode, false)}
                        </span>
                    )}
                    {/* A link that ran out leaves the drawing. */}
                    {clip.posterUrl && (
                        <Poster key={clip.posterUrl} url={clip.posterUrl} />
                    )}
                    {clip.durationMs !== null && (
                        <span className="bg-card text-foreground absolute bottom-4 left-5 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums">
                            <span className="sr-only">{t('duration')} </span>
                            {clock(clip.durationMs)}
                        </span>
                    )}
                </span>
                <span className="flex w-full flex-1 flex-col gap-1 px-5 pt-4 pb-5">
                    <span className="group-hover:text-brand-text text-lg leading-snug font-extrabold break-words">
                        {title}
                    </span>
                    <span className="text-muted-foreground text-sm font-semibold">
                        {names.from ??
                            [clip.level, topic && t(`topic.${topic}`)]
                                .filter(Boolean)
                                .join(' · ')}
                    </span>
                    {begun.length > 0 && (
                        <span className="mt-auto grid auto-cols-fr grid-flow-col gap-4 pt-3">
                            {begun.map(({ name, done, bar }) => (
                                <Bar
                                    key={name}
                                    name={name}
                                    done={done}
                                    total={clip.sentenceCount}
                                    className={bar}
                                />
                            ))}
                        </span>
                    )}
                </span>
            </DialogTrigger>
            <DialogContent
                closeLabel={t('close')}
                className="sm:max-w-xl"
                onOpenAutoFocus={(event) => {
                    // Radix passes over links and would start at the button to close.
                    event.preventDefault();
                    choices.current?.querySelector('a')?.focus();
                }}
            >
                <DialogHeader>
                    <DialogTitle>{t('choose')}</DialogTitle>
                    <DialogDescription>{title}</DialogDescription>
                </DialogHeader>
                <ul
                    ref={choices}
                    className="grid gap-3 sm:grid-cols-2 sm:gap-4"
                >
                    {modes.map(
                        ({ name, text, href, done, icon: Icon, look, bar }) => (
                            <li key={name}>
                                <Link
                                    href={href}
                                    className="group bg-card focus-visible:ring-ring/50 ease-smooth-out hover:border-ring flex h-full gap-4 rounded-2xl border-2 p-4 transition-[border-color,translate] duration-250 outline-none hover:-translate-y-0.5 focus-visible:ring-[3px] motion-reduce:transition-none max-sm:items-center sm:flex-col sm:p-5"
                                >
                                    <span
                                        className={cn(
                                            'grid size-14 shrink-0 place-items-center rounded-2xl sm:size-16',
                                            look,
                                        )}
                                    >
                                        <Icon aria-hidden className="size-7" />
                                    </span>
                                    <span className="grid min-w-0 flex-1 content-start gap-1">
                                        <span className="text-xl font-extrabold">
                                            {name}
                                        </span>
                                        <span className="text-muted-foreground text-[0.9375rem] font-semibold">
                                            {text}
                                        </span>
                                        {done > 0 && (
                                            <span className="pt-2">
                                                <Bar
                                                    name={t('done')}
                                                    done={done}
                                                    total={clip.sentenceCount}
                                                    className={bar}
                                                />
                                            </span>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        ),
                    )}
                </ul>
            </DialogContent>
        </Dialog>
    );
}

function Poster({ url }: { url: string }) {
    const [broken, setBroken] = useState(false);
    if (broken) return null;
    return (
        <Image
            unoptimized
            fill
            src={url}
            alt=""
            onError={() => setBroken(true)}
            className="object-cover"
        />
    );
}

function Bar({
    name,
    done,
    total,
    className,
}: {
    name: string;
    done: number;
    total: number;
    className?: string;
}) {
    const t = useTranslations('practice.library');
    return (
        <span className="grid gap-1.5 text-sm font-semibold">
            <span className="flex flex-wrap justify-between gap-x-2">
                {name}
                <span className="text-muted-foreground tabular-nums">
                    {t('sentences', { done, total })}
                </span>
            </span>
            {/* The numbers above say it already. */}
            <Progress
                aria-hidden
                value={total ? (done / total) * 100 : 0}
                className={className}
            />
        </span>
    );
}
