import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { MediaPlayer } from '@/components/exam/media-player';
import { Markdown } from '@/components/markdown';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { choicesOf, fixedKeys, shapeOf } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { TestDraft } from '../api/tests';
import { slots } from '../utils/test-form';
import { useTestText } from './test-labels';

type Section = TestDraft['sections'][number];
type Group = Section['groups'][number];
type Question = Group['questions'][number];
type Renew = { renew: () => void };
/** A part of the test, and the id of a group or question in it. */
export type Spot = { section: number; id: string };

/** Where a question is. Undefined when the test does not have it. */
export function spotOf(test: TestDraft, id: string): Spot | undefined {
    const section = test.sections.findIndex(({ groups }) =>
        groups.some(({ questions }) => questions.some((one) => one.id === id)),
    );
    return section < 0 ? undefined : { section, id };
}

/** The whole test to read, with its answers. For the author and for reviewers. */
export function TestView({
    test,
    renew,
    start,
}: {
    test: TestDraft;
    /** Where to begin reading. */
    start?: Spot;
} & Renew) {
    return (
        <div className="grid min-w-0 gap-4">
            {test.description?.trim() && (
                <Card className="px-5 py-6 md:px-7">
                    <Markdown>{test.description}</Markdown>
                </Card>
            )}
            <Sections test={test} renew={renew} start={start} />
        </div>
    );
}

function Sections({
    test,
    renew,
    start,
}: { test: TestDraft; start?: Spot } & Renew) {
    const t = useTranslations('content');
    const text = useTestText();
    const [chosen, choose] = useState(String(start?.section ?? 0));
    const parts = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!start) return;
        const spot = document.getElementById(start.id) ?? parts.current;
        spot?.focus({ preventScroll: true });
        spot?.scrollIntoView();
    }, [start]);
    const several = new Set(test.sections.map((s) => s.skill)).size > 1;
    if (!test.sections.length)
        return <Card className="px-6">{t('view.empty')}</Card>;
    return (
        <Tabs
            ref={parts}
            tabIndex={-1}
            // A newer version may have fewer parts.
            value={test.sections[Number(chosen)] ? chosen : '0'}
            onValueChange={choose}
            className="min-w-0 gap-4 outline-none"
        >
            {test.sections.length > 1 && (
                <TabsList aria-label={t('editor.parts')}>
                    {test.sections.map((section, i) => (
                        <TabsTrigger key={section.id} value={String(i)}>
                            {text.part(section.partCode, several)}
                        </TabsTrigger>
                    ))}
                </TabsList>
            )}
            {test.sections.map((section, i) => (
                <TabsContent
                    key={section.id}
                    value={String(i)}
                    className="grid min-w-0 gap-4"
                >
                    <SectionView section={section} renew={renew} />
                </TabsContent>
            ))}
        </Tabs>
    );
}

function SectionView({ section, renew }: { section: Section } & Renew) {
    const t = useTranslations('content.view');
    const { title, instructions, content, media, groups } = section;
    return (
        <>
            {(title ||
                instructions ||
                content.passage ||
                content.transcript ||
                media.length > 0) && (
                <Card className="gap-4 px-5 py-6 md:px-7">
                    {title && <h2 className="text-2xl">{title}</h2>}
                    {instructions && <Markdown>{instructions}</Markdown>}
                    <Files media={media} renew={renew} />
                    {content.passage && (
                        <Markdown className="max-w-[70ch] text-[1.0625rem] leading-[1.75]">
                            {content.passage}
                        </Markdown>
                    )}
                    <Aside
                        title={t('transcript')}
                        texts={[content.transcript]}
                    />
                </Card>
            )}
            {groups.map((group) => (
                <GroupView key={group.id} group={group} renew={renew} />
            ))}
        </>
    );
}

function GroupView({ group, renew }: { group: Group } & Renew) {
    const t = useTranslations('content.view');
    const { instructions, content, media, questions } = group;
    return (
        <Card
            id={group.id}
            tabIndex={-1}
            className="scroll-mt-6 gap-5 px-5 py-6 focus-visible:outline-2 md:px-7"
        >
            {(instructions ||
                content.text ||
                content.transcript ||
                media.length > 0 ||
                content.options.length > 0) && (
                <div className="grid gap-4">
                    {instructions && (
                        <Markdown className="font-semibold">
                            {instructions}
                        </Markdown>
                    )}
                    <Files media={media} renew={renew} />
                    {content.text && <Markdown>{content.text}</Markdown>}
                    {content.options.length > 0 && (
                        <ul className="grid gap-1.5">
                            {content.options.map(({ key, text }, i) => (
                                <li key={i} className="flex gap-2">
                                    <strong className="font-extrabold">
                                        {key}
                                    </strong>
                                    {text && <Markdown>{text}</Markdown>}
                                </li>
                            ))}
                        </ul>
                    )}
                    <Aside
                        title={t('transcript')}
                        texts={[content.transcript]}
                    />
                </div>
            )}
            {questions.map((question) => (
                <QuestionView
                    key={question.id}
                    group={group}
                    question={question}
                    renew={renew}
                />
            ))}
        </Card>
    );
}

function QuestionView({
    group,
    question,
    renew,
}: { group: Group; question: Question } & Renew) {
    const t = useTranslations('content');
    const { questionType: type, content } = group;
    const { number, prompt, answers, explanation, media } = question;
    const last = number + slots(type, question) - 1;
    const own = prompt.options;
    const choices = choicesOf(
        type,
        own.map(({ key, text }) => ({ key, text: text ?? '' })),
        content.options.map(({ key, text }) => ({ key, text: text ?? '' })),
    );
    const spelled = (answer: string) => {
        if (fixedKeys(type).includes(answer))
            return t(`answer.${answer as 'TRUE'}`);
        const text = choices.find(({ key }) => key === answer)?.text;
        return text ? `${answer}. ${text}` : answer;
    };
    return (
        <div
            id={question.id}
            tabIndex={-1}
            className="grid min-w-0 scroll-mt-6 gap-3 rounded-lg outline-offset-4 not-first:border-t not-first:pt-5 focus-visible:outline-2"
        >
            <h3 className="sr-only">{t('editor.question', { number })}</h3>
            <div className="flex min-w-0 gap-2 text-[1.0625rem] font-bold">
                <span aria-hidden className="shrink-0 font-extrabold">
                    {last > number
                        ? t('editor.range', { from: number, to: last })
                        : t('editor.question', { number })}
                    .
                </span>
                {prompt.text ? (
                    <Markdown>{prompt.text}</Markdown>
                ) : (
                    !content.text && (
                        <span className="text-muted-foreground">
                            {t('view.noPrompt')}
                        </span>
                    )
                )}
            </div>
            <Files media={media} renew={renew} />
            {own.length > 0 && (
                <ul className="grid gap-2">
                    {own.map(({ key, text }, i) => {
                        const right = answers.includes(key);
                        return (
                            <li
                                key={i}
                                className={cn(
                                    'flex min-h-12 items-center gap-3 rounded-2xl border-2 px-3 py-2',
                                    right && 'border-success bg-success-soft',
                                )}
                            >
                                <span
                                    className={cn(
                                        'grid size-7 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold',
                                        right &&
                                            'border-success bg-success text-white',
                                    )}
                                >
                                    {right ? (
                                        <Check aria-hidden className="size-4" />
                                    ) : (
                                        key.slice(0, 3)
                                    )}
                                </span>
                                <Markdown className="flex-1">
                                    {text ?? ''}
                                </Markdown>
                                {right && (
                                    <span className="text-success shrink-0 text-sm font-extrabold">
                                        {t('view.right')}
                                    </span>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            {!own.length && shapeOf(type) !== 'OPEN' && (
                <p className="bg-success-soft justify-self-start rounded-2xl px-4 py-2 font-semibold break-words">
                    <strong className="text-success font-extrabold">
                        {t('view.answer')}
                    </strong>{' '}
                    {answers.map(spelled).join(' / ')}
                </p>
            )}
            <Aside
                title={t('view.explanation')}
                texts={[explanation.vi, explanation.en]}
            />
        </div>
    );
}

/** What learners do not see while they work. */
function Aside({ title, texts }: { title: string; texts: (string | null)[] }) {
    const filled = texts.filter((text): text is string => !!text?.trim());
    if (!filled.length) return null;
    return (
        <div className="bg-muted grid gap-2 rounded-2xl px-4 py-3">
            <p className="text-sm font-extrabold">{title}</p>
            {filled.map((text, i) => (
                <Markdown key={i}>{text}</Markdown>
            ))}
        </div>
    );
}

const Files = ({ media, renew }: { media: Section['media'] } & Renew) =>
    media.map(({ id, kind, url }) => (
        <MediaPlayer key={id} kind={kind} url={url} renew={renew} />
    ));
