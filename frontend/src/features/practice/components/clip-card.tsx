import { Mic, PencilLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, type ReactElement } from 'react';
import { Picture } from '@/components/covers/picture';
import { useExamText } from '@/components/exam/exam-labels';
import { known } from '@/components/list-filters';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { topics } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { Clip } from '../api/library';
import { clipNames } from '../utils/clip-names';
import { ClipCover } from './clip-cover';

/** What a part of a test is about. "OTHER" tells a learner nothing. */
export const subjects = topics.filter((code) => code !== 'OTHER');
const lessonKinds = ['IDIOM', 'DAILY_LIFE', 'FILM', 'GRAMMAR'] as const;

/** The name of a clip's topic: a kind of lesson, or the subject of a part. */
export function useTopicName() {
    const lesson = useTranslations('practice.library.topic');
    const subject = useTranslations('content.topic');
    return (value: string | null) => {
        const about = known(value, subjects);
        const kind = known(value, lessonKinds);
        return about ? subject(about) : kind && lesson(kind);
    };
}

const clock = (ms: number) => {
    const seconds = Math.round(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** The picture of a clip, with its part and length. Fills its parent. */
export function ClipArt({ clip }: { clip: Clip }) {
    const t = useTranslations('practice.library');
    const { part } = useExamText();
    return (
        <>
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
            <Picture url={clip.posterUrl} />
            {clip.durationMs !== null && (
                <span className="bg-card text-foreground absolute bottom-4 left-5 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums">
                    <span className="sr-only">{t('duration')} </span>
                    {clock(clip.durationMs)}
                </span>
            )}
        </>
    );
}

export function ClipCard({ clip }: { clip: Clip }) {
    const t = useTranslations('practice.library');
    const { part } = useExamText();
    const topicName = useTopicName();
    const names = clipNames(clip, part);
    const title = names.title ?? t('untitled');
    const begun = [
        { name: t('dictation'), done: clip.dictationDone, bar: '' },
        {
            name: t('shadowing'),
            done: clip.shadowingDone,
            bar: 'bg-skill-speaking-soft [&>*]:bg-skill-speaking',
        },
    ].filter(({ done }) => done > 0);
    return (
        <ClipDialog
            clip={clip}
            trigger={
                <button
                    type="button"
                    className="group focus-visible:ring-ring/50 bg-card flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-3xl text-left shadow-sm transition-shadow outline-none hover:shadow-lg focus-visible:ring-[3px]"
                >
                    <span className="relative block aspect-video w-full overflow-hidden">
                        <ClipArt clip={clip} />
                    </span>
                    <span className="flex w-full flex-1 flex-col gap-1 px-5 pt-4 pb-5">
                        <span className="group-hover:text-brand-text text-lg leading-snug font-extrabold break-words">
                            {title}
                        </span>
                        <span className="text-muted-foreground text-sm font-semibold">
                            {names.from ??
                                [clip.level, topicName(clip.topic)]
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
                </button>
            }
        />
    );
}

/** Asks what to practise, so that the clip itself has one task. */
export function ClipDialog({
    clip,
    trigger,
}: {
    clip: Clip;
    trigger: ReactElement;
}) {
    const t = useTranslations('practice.library');
    const { part } = useExamText();
    // The clip's page needs them for the way back.
    const filters = useSearchParams();
    const address = (mode?: string) => {
        const params = new URLSearchParams(filters);
        if (mode) params.set('mode', mode);
        return `/listening/${clip.id}${params.size ? '?' : ''}${params}`;
    };
    const title = clipNames(clip, part).title ?? t('untitled');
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
    return (
        <Dialog>
            <DialogTrigger asChild>{trigger}</DialogTrigger>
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
