import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AudioPlayer } from '@/components/exam/audio-player';
import { Picture } from '@/components/exam/picture';
import { Markdown } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { hasGap } from '@/lib/exam/marked-text';
import { shapeOf } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type {
    PaperGroup,
    PaperSection as Section,
    PaperQuestion,
} from '../api/attempts';
import { questionsOf, type Item } from '../utils/questions';
import { MarkedPassage, type Reader } from './marked-passage';
import { Outline, OutlineSheet } from './outline';
import { CaretButton, ReadingTools } from './reading-tools';

const titleId = (id: string) => `title-${id}`;
/**
 * One column that scrolls by itself. Relative, or the text for screen readers in it is measured
 * against the page, which then scrolls as well.
 */
const pane = 'relative min-h-0 min-w-0 overflow-y-auto overscroll-contain';
const focusable =
    'focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px] focus-visible:ring-inset';
const room = 'px-4 py-5 md:px-8 md:py-6';

/**
 * One part of a test: what is read or heard, and its questions. While it is taken and while it
 * is reviewed, only the questions differ.
 */
export function PaperSection({
    section,
    renew,
    renderQuestion,
    header,
    progress,
    target,
    after,
    afterGroup,
    empty,
    essay,
    reader,
}: {
    section: Section;
    /** Asks for new links to the files. */
    renew: () => unknown;
    renderQuestion: (item: Item) => ReactNode;
    /** Above the text, such as the tabs of the parts. Phones have no room for it. */
    header?: ReactNode;
    /** "3/10", beside the name of the questions on a phone. */
    progress?: string;
    /** The question to go to. A new object goes there again. */
    target?: { id: string };
    /** Under the recording or the text, such as its transcript. */
    after?: ReactNode;
    /** The same for what only one group heard. */
    afterGroup?: (group: PaperGroup) => ReactNode;
    /** Instead of the questions, when there are none to show. */
    empty?: ReactNode;
    /** Beside the feedback on it. Folds the task of a letter or an essay away. */
    essay?: ReactNode;
    /** The tools for a passage or a writing task, and what was marked with them. */
    reader?: Reader;
}) {
    const t = useTranslations('practice.attempt');
    const [view, setView] = useState(target ? 'questions' : 'text');
    const [gone, setGone] = useState(target);
    if (target !== gone) {
        setGone(target);
        if (target) setView('questions');
    }
    const [seen, setSeen] = useState(reader?.show);
    if (reader?.show !== seen) {
        setSeen(reader?.show);
        if (reader?.show) setView('text');
    }
    const [caret, setCaret] = useState(false);
    // A player leaves with its part, and starts here when the part comes back.
    const [places, setPlaces] = useState<Record<string, number>>({});
    const box = useRef<HTMLDivElement>(null);
    const shown = useRef(section.id);
    useEffect(() => {
        const moved = shown.current !== section.id;
        shown.current = section.id;
        // The tabs of the parts are drawn again with every part, which drops the focus on them.
        if (moved && !target && document.activeElement === document.body)
            box.current
                ?.querySelector<HTMLElement>('[role=tab][data-state=active]')
                ?.focus({ preventScroll: true });
        const element =
            target &&
            box.current?.querySelector<HTMLElement>(`#q-${target.id}`);
        if (!element) return;
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'start' });
    }, [target, section.id]);

    const files = (media: Section['media']) =>
        media.map(({ id, kind, url }) =>
            kind === 'AUDIO' ? (
                <AudioPlayer
                    key={id}
                    url={url}
                    label={t('audio')}
                    renew={renew}
                    startAt={places[id]}
                    onLeave={(seconds) =>
                        setPlaces((all) => ({ ...all, [id]: seconds }))
                    }
                />
            ) : (
                <Picture
                    key={id}
                    url={url}
                    renew={renew}
                    tall={section.skill === 'WRITING'}
                />
            ),
        );
    const items = questionsOf(section);
    const sounds = section.media.filter(({ kind }) => kind === 'AUDIO');
    const pictures = section.media.filter(({ kind }) => kind !== 'AUDIO');
    const tabs = header && <div className="max-lg:hidden">{header}</div>;
    const about = (
        <>
            {section.title && (
                <h2 className="text-2xl text-balance">{section.title}</h2>
            )}
            {section.instructions && (
                <Markdown className="font-semibold">
                    {section.instructions}
                </Markdown>
            )}
        </>
    );
    const top = (
        <>
            {tabs}
            {about}
        </>
    );
    const groups = section.groups.map((group) => {
        const own = items.filter((item) => item.group === group);
        return (
            <GroupIntro
                key={group.id}
                group={group}
                files={files}
                range={
                    section.groups.length > 1 && own.length
                        ? `${own[0].numbers[0]}–${own.at(-1)!.numbers.at(-1)}`
                        : undefined
                }
            >
                {afterGroup?.(group)}
                {own.map(renderQuestion)}
            </GroupIntro>
        );
    });

    if (section.skill === 'WRITING') {
        // Places are counted in one text, so there has to be only one.
        const marker = items.length === 1 ? reader : undefined;
        const task = (
            <>
                {section.groups.map((group) => (
                    <GroupIntro
                        key={group.id}
                        // A chart belongs below the words that tell what to do with it.
                        group={{ ...group, media: [] }}
                        files={files}
                    >
                        {group.questions.map((question) => (
                            <Prompt
                                key={question.id}
                                question={question}
                                files={files}
                                reader={marker}
                                caret={caret}
                            />
                        ))}
                        {files(group.media)}
                    </GroupIntro>
                ))}
                {files(section.media)}
                {after}
                {reader && <Outline reader={reader} />}
            </>
        );
        const heading = (
            <>
                {tabs}
                {marker?.change ? (
                    <div className="flex items-start justify-between gap-3">
                        <div className="grid min-w-0 flex-1 gap-5">{about}</div>
                        <CaretButton caret={caret} onCaret={setCaret} />
                    </div>
                ) : (
                    about
                )}
            </>
        );
        return (
            <div
                ref={box}
                key={section.id}
                className="relative flex min-h-0 flex-1 flex-col overflow-y-auto max-lg:scroll-pt-18 lg:grid lg:grid-cols-2 lg:overflow-hidden"
            >
                {essay ? (
                    <section
                        aria-label={t('write')}
                        tabIndex={0}
                        className={cn(
                            focusable,
                            'relative max-lg:border-b lg:min-h-0 lg:overflow-y-auto',
                            room,
                        )}
                    >
                        <div className="mx-auto grid max-w-[44rem] gap-5">
                            {tabs}
                            <Folded label={t('task')}>
                                {about}
                                {task}
                            </Folded>
                            {essay}
                        </div>
                    </section>
                ) : (
                    <Task
                        top={heading}
                        tools={reader && <OutlineSheet reader={reader} />}
                        onShow={() => {
                            if (box.current) box.current.scrollTop = 0;
                        }}
                    >
                        {task}
                    </Task>
                )}
                <div
                    className={cn(
                        'bg-card relative flex flex-1 scroll-pt-6 flex-col gap-6 lg:min-h-0 lg:overflow-y-auto lg:border-l',
                        room,
                    )}
                >
                    {items.length ? items.map(renderQuestion) : empty}
                </div>
            </div>
        );
    }

    if (section.skill === 'LISTENING')
        return (
            <div
                ref={box}
                key={section.id}
                className={cn(pane, 'flex-1 scroll-pt-40 sm:scroll-pt-28')}
            >
                <div className={cn('mx-auto grid max-w-3xl gap-5', room)}>
                    {top}
                    {sounds.length > 0 && (
                        <div className="bg-background sticky top-0 z-10 -my-2 grid gap-2 py-2">
                            {files(sounds)}
                        </div>
                    )}
                    {files(pictures)}
                    {after}
                    <div className="bg-card grid gap-8 rounded-3xl border px-4 py-5 shadow-xs md:px-7 md:py-6">
                        {groups.length ? groups : empty}
                    </div>
                </div>
            </div>
        );

    return (
        <Tabs
            value={view}
            onValueChange={setView}
            className="relative flex min-h-0 flex-1 flex-col gap-0"
        >
            <div className="mx-4 mt-3 flex items-center gap-2 lg:absolute lg:right-1/2 lg:bottom-4 lg:z-10 lg:mx-0 lg:mt-0 lg:-translate-x-6">
                <TabsList className="grid w-auto flex-1 grid-cols-2 lg:hidden">
                    <TabsTrigger value="text" className="h-10">
                        {t('passage')}
                    </TabsTrigger>
                    <TabsTrigger value="questions" className="h-10">
                        {t('questions')}
                        {progress && ` · ${progress}`}
                    </TabsTrigger>
                </TabsList>
                {reader && section.passage && (
                    <ReadingTools
                        reader={reader}
                        caret={caret}
                        onCaret={setCaret}
                    />
                )}
            </div>
            {/* Both stay in place on a phone, so neither forgets how far it was read. */}
            <div
                ref={box}
                key={section.id}
                className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1 lg:grid-cols-2"
            >
                <section
                    aria-label={t('passage')}
                    tabIndex={0}
                    className={cn(
                        pane,
                        focusable,
                        'col-start-1 row-start-1',
                        view !== 'text' && 'max-lg:invisible',
                    )}
                >
                    <div
                        className={cn(
                            'mx-auto grid max-w-[44rem] gap-5',
                            room,
                            // The tools float over the end of it.
                            reader && 'lg:pb-20',
                        )}
                    >
                        {top}
                        {files(section.media)}
                        {section.passage &&
                            (reader ? (
                                <MarkedPassage
                                    text={section.passage}
                                    reader={reader}
                                    caret={caret}
                                />
                            ) : (
                                <Markdown className="gap-4 text-[1.0625rem] leading-[1.75]">
                                    {section.passage}
                                </Markdown>
                            ))}
                        {after}
                    </div>
                </section>
                <section
                    aria-label={t('questions')}
                    className={cn(
                        pane,
                        'bg-card col-start-1 row-start-1 scroll-pt-4 lg:col-start-2 lg:border-l',
                        view !== 'questions' && 'max-lg:invisible',
                    )}
                >
                    <div
                        className={cn('mx-auto grid max-w-[44rem] gap-8', room)}
                    >
                        {groups.length ? groups : empty}
                    </div>
                </section>
            </div>
        </Tabs>
    );
}

type Files = (media: Section['media']) => ReactNode;

/** What the questions of a group share. */
function GroupIntro({
    group,
    files,
    range,
    children,
}: {
    group: PaperGroup;
    files: Files;
    range?: string;
    children: ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    const { instructions, text, options, media } = group;
    // Bare letters stand for the paragraphs of the passage.
    const box = options.filter((option) => option.text);
    return (
        <div
            data-group
            className="grid min-w-0 gap-6 [[data-group]+&]:border-t [[data-group]+&]:pt-8"
        >
            {(range ||
                instructions ||
                text ||
                media.length > 0 ||
                box.length > 0) && (
                <div className="grid min-w-0 gap-3">
                    {range && (
                        <h3 className="font-heading text-lg font-extrabold">
                            {t('range', { range })}
                        </h3>
                    )}
                    {instructions && (
                        <Markdown className="font-semibold">
                            {instructions}
                        </Markdown>
                    )}
                    {files(media)}
                    {text && <Markdown>{text}</Markdown>}
                    {box.length > 0 && (
                        <ul className="bg-muted grid gap-1.5 rounded-2xl px-4 py-3">
                            {box.map(({ key, text }, i) => (
                                <li key={i} className="flex min-w-0 gap-2">
                                    <strong className="font-extrabold">
                                        {key}
                                    </strong>
                                    <Markdown>{text!}</Markdown>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
            {children}
        </div>
    );
}

/** A box that opens to show more. */
export function Folded({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <Collapsible className="bg-muted rounded-2xl">
            <CollapsibleTrigger className="group focus-visible:ring-ring/50 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 font-extrabold outline-none focus-visible:ring-[3px]">
                {label}
                <ChevronDown
                    aria-hidden="true"
                    className="size-5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                />
            </CollapsibleTrigger>
            <CollapsibleContent className="grid gap-4 px-4 pb-4">
                {children}
            </CollapsibleContent>
        </Collapsible>
    );
}

/** The task of a letter or an essay. Phones can fold it away while writing. */
function Task({
    top,
    tools,
    onShow,
    children,
}: {
    top: ReactNode;
    /** Beside the button that folds it, and in sight for as long as somebody writes. */
    tools?: ReactNode;
    onShow: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    const [shown, show] = useState(true);
    return (
        <>
            <div className="bg-background sticky top-0 z-10 flex shrink-0 items-center justify-between gap-2 border-b px-1 py-1 md:px-5 lg:hidden">
                <Button
                    variant="ghost"
                    aria-expanded={shown}
                    onClick={() => {
                        show(!shown);
                        if (!shown) onShow();
                    }}
                    className="text-brand-text px-3"
                >
                    {t(shown ? 'hide' : 'show')}
                    <ChevronDown
                        aria-hidden="true"
                        className={cn(
                            'transition-transform motion-reduce:transition-none',
                            shown && 'rotate-180',
                        )}
                    />
                </Button>
                {tools}
            </div>
            <section
                aria-label={t('task')}
                tabIndex={0}
                className={cn(
                    focusable,
                    'relative max-lg:border-b lg:min-h-0 lg:overflow-y-auto',
                    room,
                    !shown && 'max-lg:hidden',
                )}
            >
                <div className="mx-auto grid max-w-[44rem] gap-5">
                    {top}
                    {children}
                </div>
            </section>
        </>
    );
}

function Prompt({
    question: { id, text, media },
    files,
    reader,
    caret,
}: {
    question: PaperQuestion;
    files: Files;
    reader?: Reader;
    caret: boolean;
}) {
    return (
        <div className="grid min-w-0 gap-5">
            {text && (
                <div id={titleId(id)} className="min-w-0">
                    {reader ? (
                        <MarkedPassage
                            text={text}
                            reader={reader}
                            caret={caret}
                        />
                    ) : (
                        <Markdown className="gap-4 text-[1.0625rem] leading-[1.75]">
                            {text}
                        </Markdown>
                    )}
                </div>
            )}
            {files(media)}
        </div>
    );
}

/** A blank inside a sentence is filled in where it is. */
const isInline = ({ questionType, options }: PaperGroup, own: PaperQuestion) =>
    ['COMPLETION', 'SENTENCE_COMPLETION'].includes(questionType) &&
    shapeOf(questionType) === 'TEXT' &&
    !options.length &&
    !own.options.length &&
    !!own.text &&
    hasGap(own.text);

/** One question with room for its answer, which can say what it is about with `labelledBy`. */
export function QuestionBlock({
    item: { id, label, group, question },
    renew,
    action,
    title,
    below,
    children,
}: {
    item: Item;
    renew: () => unknown;
    action?: ReactNode;
    /** Above an essay, instead of whose it is. */
    title?: string;
    /** Under an answer that stands inside the question. */
    below?: ReactNode;
    /** `inline` when it stands in the blank of the question. */
    children: (labelledBy: string, inline: boolean) => ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    // The task of a letter stands beside it.
    const written = group.questionType.startsWith('WRITING_');
    const inline = useMemo(() => isInline(group, question), [group, question]);
    const answer = children(titleId(id), inline);
    return (
        <section
            id={`q-${id}`}
            tabIndex={-1}
            aria-label={t('question', { label })}
            className={cn(
                'focus-visible:ring-ring/50 grid min-w-0 gap-3 rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-offset-8',
                written && 'flex flex-1 flex-col',
            )}
        >
            <div className="flex min-w-0 items-start justify-between gap-3">
                {written ? (
                    <h3 className="font-heading py-2 text-lg font-extrabold">
                        {title ?? t('write')}
                    </h3>
                ) : (
                    <div
                        id={titleId(id)}
                        className={cn(
                            'flex min-w-0 gap-2 py-2 text-[1.0625rem] leading-snug font-bold',
                            inline && 'items-baseline',
                        )}
                    >
                        <span className="shrink-0 font-extrabold tabular-nums">
                            {label}.
                        </span>
                        {question.text && (
                            <Markdown
                                className="leading-snug"
                                gap={inline ? answer : undefined}
                            >
                                {question.text}
                            </Markdown>
                        )}
                    </div>
                )}
                {action}
            </div>
            {!written &&
                question.media.map(({ id, url }) => (
                    <Picture key={id} url={url} renew={renew} />
                ))}
            {inline ? below : answer}
        </section>
    );
}
