'use client';

import { useQuery } from '@tanstack/react-query';
import {
    Check,
    ChevronRight,
    CircleCheck,
    ClipboardPaste,
    Ellipsis,
    MessageCircle,
    Plus,
    Send,
    Trash2,
    TriangleAlert,
    X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
    FormProvider,
    useFieldArray,
    useForm,
    useFormContext,
    useWatch,
} from 'react-hook-form';
import { chip } from '@/components/exam/exam-labels';
import { AboutSelect } from '@/components/exam/test-about';
import { FormError } from '@/components/form-error';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { PasteAnswer } from '@/components/paste-answer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import {
    blankGroup,
    blankQuestion,
    blankSection,
    choicesOf,
    fixedKeys,
    optionsOf,
    partsOf,
    shapeOf,
    sources,
    typesOf,
    type OptionText,
    type QuestionType,
} from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useIsMobile, useIsRoomy } from '@/lib/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { getTestSource } from '../api/ai-imports';
import { getGenerationCheck } from '../api/generations';
import {
    getReviews,
    submitTest,
    type Problem,
    type SaveTest,
    type TestDraft,
} from '../api/tests';
import { useAutosave } from '../hooks/use-autosave';
import {
    EditorContext,
    useEditor,
    useValue,
    type Question,
} from '../hooks/use-editor';
import { testsKey, useTestAction } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';
import { titleSchema } from '../schemas/test';
import { aiPrompt } from '../utils/ai-prompt';
import { locate } from '../utils/problems';
import {
    addOption,
    hasWords,
    keepMedia,
    removeOption,
    renumber,
    renumberPasted,
    retype,
    slots,
    toForm,
    toGroup,
    toQuestion,
    toSection,
    type QuestionForm,
    type SectionForm,
    type TestForm,
} from '../utils/test-form';
import { readAnswer } from '../utils/read-answer';
import { MarkdownField } from './markdown-field';
import { MediaField } from './media-field';
import { SourceCheck } from './source-check';
import { SourceView } from './source-view';
import { useTestText } from './test-labels';

const info = 'info';
type SectionPath = `sections.${number}`;
type GroupPath = `${SectionPath}.groups.${number}`;
type QuestionPath = `${GroupPath}.questions.${number}`;

/** Writes one test part by part. Saves by itself. */
export function TestEditor({ test }: { test: TestDraft }) {
    const t = useTranslations('content');
    const text = useTestText();
    const router = useRouter();
    const toast = useToast();
    const mobile = useIsMobile();
    const [start] = useState(() => toForm(test));
    const form = useForm<TestForm>({ defaultValues: start });
    const autosave = useAutosave(form, test);
    const submit = useTestAction(submitTest);
    const reviews = useQuery({
        queryKey: [testsKey, 'my', 'reviews', test.id],
        queryFn: () => getReviews('my', test.id),
    });
    const generated = test.sourceType === 'AI_GENERATED';
    const source = useQuery({
        queryKey: [testsKey, 'my', 'source', test.id],
        queryFn: () =>
            generated
                ? getGenerationCheck(test.id)
                : getTestSource('my', test.id),
        // Every answer brings another link, and the file on screen would load again.
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    const imported = source.data?.files.length ? source.data : null;
    const [comparing, compare] = useState(false);
    const roomy = useIsRoomy();
    const beside = !!imported && comparing && roomy;
    const sections = useFieldArray({
        control: form.control,
        name: 'sections',
        keyName: 'rowKey',
    });
    const title = useWatch({ control: form.control, name: 'title' });
    const outline = useWatch({
        control: form.control,
        compute: (values: TestForm) =>
            values.sections.map(({ partCode, groups }) => ({
                partCode,
                count: groups.reduce(
                    (sum, group) =>
                        group.questions.reduce(
                            (n, q) => n + slots(group.questionType, q),
                            sum,
                        ),
                    0,
                ),
            })),
    });
    const [chosen, choose] = useState(test.sections.length ? '0' : info);
    const [target, aim] = useState<{ path: string }>();
    const [held, setHeld] = useState<string[]>([]);
    const [question, ask] = useState<Question>();
    const [sending, setSending] = useState(false);
    const panels = useRef<HTMLDivElement>(null);
    const active = sections.fields[Number(chosen)] ? chosen : info;
    const problems = locate(autosave.problems, form.getValues());
    const skills = [...new Set(outline.map((s) => s.partCode.split('_')[0]))];
    const goodTitle = titleSchema.safeParse(title).success;
    const lastReview = reviews.data?.at(-1);
    // Places to go to: an empty question breaks three rules but is one thing to do.
    const places = [
        ...new Map(
            problems.map((p) => [p.path + (p.partCode ?? ''), p]),
        ).values(),
    ];
    const problemsOf = (tab: string) =>
        places.filter(({ section }) => String(section ?? info) === tab).length +
        (tab === info && !goodTitle ? 1 : 0);
    const left = places.length + (goodTitle ? 0 : 1);

    function reveal(path: string) {
        choose(path.match(/^sections\.(\d+)/)?.[1] ?? info);
        aim({ path });
    }
    useEffect(() => {
        if (!target) return;
        // Radix puts the part that was just opened on the page one render later.
        const timer = setTimeout(() =>
            (
                document.getElementById(target.path) ??
                document.getElementById(info)
            )?.focus(),
        );
        return () => clearTimeout(timer);
    }, [target]);

    function open(tab: string) {
        choose(tab);
        // Half way down one part is no place to start reading the next.
        if (panels.current!.getBoundingClientRect().top < 80)
            panels.current!.scrollIntoView();
    }

    function countAgain(counted = renumber(form.getValues())) {
        counted.sections.forEach((section, i) =>
            section.groups.forEach((group, j) =>
                group.questions.forEach(({ number }, k) => {
                    const path =
                        `sections.${i}.groups.${j}.questions.${k}.number` as const;
                    if (form.getValues(path) !== number)
                        form.setValue(path, number);
                }),
            ),
        );
    }

    /** False when there is something to fix, which is then on screen. */
    function lead(found: Problem[]) {
        const [first] = locate(found, form.getValues());
        if (first) reveal(first.path || info);
        return !first;
    }

    async function send() {
        if (sending) return;
        if (!goodTitle) return reveal('title');
        setSending(true);
        try {
            const found = await autosave.flush();
            if (!found || !lead(found)) return;
            await submit.mutateAsync(test.id);
            toast.success('submitted');
            router.push('/my/tests');
        } catch (error) {
            if (error instanceof ApiError && error.code === 'TEST_INVALID') {
                const found = (error.details as { problems: Problem[] })
                    .problems;
                autosave.report(found);
                lead(found);
            } else toast.error(error);
        } finally {
            setSending(false);
        }
    }

    const editor = {
        test,
        problems,
        error: autosave.error,
        reveal,
        renumber: countAgain,
        confirm: ask,
    };
    return (
        <Workspace
            title={goodTitle ? title : test.title}
            description={text.scope({
                ...test,
                skills: skills as TestDraft['sections'][number]['skill'][],
                partCode:
                    test.kind === 'PART' ? outline[0]?.partCode : undefined,
            })}
            back={{ href: '/my/tests', text: t('mine.title') }}
            sticky
            wide={beside}
            actions={
                <>
                    <SaveState {...autosave} />
                    <MorphButton
                        phase={sending ? 'busy' : 'idle'}
                        busyLabel={t('editor.submitting')}
                        disabled={
                            // A file on its way would be left out.
                            held.length > 0 ||
                            autosave.state === 'closed' ||
                            autosave.state === 'conflict'
                        }
                        onClick={() => void send()}
                    >
                        <Send />
                        {t('editor.submit')}
                    </MorphButton>
                </>
            }
        >
            <FormProvider {...form}>
                {(autosave.state === 'failed' ||
                    autosave.state === 'closed') && <Unsaved {...autosave} />}
                {lastReview?.action === 'REQUEST_CHANGES' && (
                    <p className="bg-warning-soft flex gap-3 rounded-2xl px-4 py-3 break-words whitespace-pre-line">
                        <MessageCircle
                            aria-hidden
                            className="mt-0.5 size-5 shrink-0"
                        />
                        <span className="min-w-0">
                            <strong className="font-extrabold">
                                {t('editor.returned', {
                                    date: text.date(lastReview.createdAt),
                                })}
                            </strong>{' '}
                            {lastReview.note}
                        </span>
                    </p>
                )}
                {imported && (
                    <SourceCheck
                        source={imported}
                        open={comparing}
                        onToggle={() => compare(!comparing)}
                        reveal={reveal}
                    />
                )}
                {generated && source.data && (
                    <SourceCheck source={source.data} reveal={reveal} />
                )}
                <div
                    className={cn(
                        'min-w-0',
                        beside && 'grid grid-cols-2 items-start gap-5',
                    )}
                >
                    {beside && (
                        <Card
                            role="region"
                            aria-label={t('origin.panel')}
                            className="sticky top-24 h-[calc(100dvh-7rem)] min-w-0 p-4"
                        >
                            <SourceView source={imported} className="flex-1" />
                        </Card>
                    )}
                    <Tabs
                        value={active}
                        onValueChange={open}
                        orientation={
                            mobile || beside ? 'horizontal' : 'vertical'
                        }
                        className={cn(
                            'min-w-0 gap-5',
                            !beside &&
                                'md:grid md:grid-cols-[17rem_minmax(0,1fr)] md:items-start',
                        )}
                    >
                        <Card
                            className={cn(
                                'min-w-0 gap-3 p-2.5 md:p-3.5',
                                !beside &&
                                    'md:sticky md:top-24 md:max-h-[calc(100dvh-7rem)] md:overflow-y-auto',
                            )}
                        >
                            <TabsList
                                aria-label={t('editor.parts')}
                                className={cn(
                                    'w-full rounded-2xl bg-transparent p-0',
                                    !beside &&
                                        'md:flex-col md:items-stretch md:overflow-visible',
                                )}
                            >
                                <Tab
                                    value={info}
                                    name={t('editor.info')}
                                    text={t('editor.infoText')}
                                    problems={problemsOf(info)}
                                />
                                {sections.fields.map(({ rowKey }, i) => (
                                    <Tab
                                        key={rowKey}
                                        value={String(i)}
                                        name={text.part(
                                            outline[i]?.partCode ?? '',
                                            skills.length > 1,
                                        )}
                                        text={t('editor.questions', {
                                            count: outline[i]?.count ?? 0,
                                        })}
                                        problems={problemsOf(String(i))}
                                    />
                                ))}
                            </TabsList>
                            <p className="text-muted-foreground px-2.5 pb-1.5 text-sm font-semibold md:text-base">
                                {left
                                    ? t('editor.left', { count: left })
                                    : t('editor.allReady')}
                            </p>
                        </Card>
                        <div
                            ref={panels}
                            className="min-w-0 scroll-mt-6 md:scroll-mt-24"
                        >
                            <TabsContent value={info}>
                                <EditorContext
                                    value={{ ...editor, hold: () => () => {} }}
                                >
                                    <TestInfo
                                        onAddPart={(code) => {
                                            const parts = partsOf(
                                                test.examCode,
                                            );
                                            const order = (part: string) =>
                                                parts.findIndex(
                                                    (p) => p.code === part,
                                                );
                                            const at = outline.findIndex(
                                                ({ partCode }) =>
                                                    order(partCode) >
                                                    order(code),
                                            );
                                            const added = toSection(
                                                blankSection(
                                                    parts[order(code)],
                                                    1,
                                                ),
                                            );
                                            if (at < 0) sections.append(added);
                                            else sections.insert(at, added);
                                            countAgain();
                                            reveal(
                                                `sections.${at < 0 ? outline.length : at}`,
                                            );
                                        }}
                                    />
                                </EditorContext>
                            </TabsContent>
                            {sections.fields.map(({ rowKey }, i) => (
                                <TabsContent
                                    key={rowKey}
                                    value={String(i)}
                                    // An upload goes on while the author writes another part.
                                    forceMount={
                                        held.includes(rowKey) || undefined
                                    }
                                    hidden={active !== String(i)}
                                >
                                    <EditorContext
                                        value={{
                                            ...editor,
                                            hold: () => {
                                                setHeld((all) => [
                                                    ...all,
                                                    rowKey,
                                                ]);
                                                return () =>
                                                    setHeld((all) =>
                                                        all.toSpliced(
                                                            all.indexOf(rowKey),
                                                            1,
                                                        ),
                                                    );
                                            },
                                        }}
                                    >
                                        <SectionEditor
                                            path={`sections.${i}`}
                                            uploading={held.includes(rowKey)}
                                            onPaste={(pasted) => {
                                                sections.update(i, pasted);
                                                countAgain(
                                                    renumberPasted(
                                                        form.getValues(),
                                                        pasted,
                                                    ),
                                                );
                                                reveal(`sections.${i}`);
                                                toast.success('pasted');
                                            }}
                                            onRemove={() => {
                                                sections.remove(i);
                                                countAgain();
                                                reveal(info);
                                            }}
                                            onSort={() => {
                                                const codes = partsOf(
                                                    test.examCode,
                                                ).map(({ code }) => code);
                                                sections.replace(
                                                    form
                                                        .getValues('sections')
                                                        .toSorted(
                                                            (a, b) =>
                                                                codes.indexOf(
                                                                    a.partCode,
                                                                ) -
                                                                codes.indexOf(
                                                                    b.partCode,
                                                                ),
                                                        ),
                                                );
                                                countAgain();
                                                reveal(info);
                                            }}
                                        />
                                    </EditorContext>
                                </TabsContent>
                            ))}
                        </div>
                    </Tabs>
                </div>
                {imported && !roomy && (
                    <Sheet open={comparing} onOpenChange={compare}>
                        <SheetContent
                            side="bottom"
                            closeLabel={t('close')}
                            className="h-[88dvh] gap-3 rounded-t-3xl p-4"
                        >
                            <SheetTitle className="pr-12">
                                {t('origin.panel')}
                            </SheetTitle>
                            <SheetDescription className="sr-only">
                                {t('origin.text')}
                            </SheetDescription>
                            <SourceView
                                source={imported}
                                text
                                className="flex-1"
                            />
                        </SheetContent>
                    </Sheet>
                )}
            </FormProvider>
            <Conflict {...autosave} />
            <AlertDialog
                open={!!question}
                onOpenChange={(shown) => !shown && ask(undefined)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{question?.title}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {question?.text ?? t('editor.removeText')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                question!.run();
                                ask(undefined);
                            }}
                        >
                            {question?.action ?? t('editor.delete')}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Workspace>
    );
}

type Autosave = ReturnType<typeof useAutosave>;

function SaveState({ state, savedAt }: Autosave) {
    const t = useTranslations('content.editor');
    const text = useTestText();
    if (state === 'dirty' || state === 'saving')
        return (
            <span className="text-muted-foreground text-sm font-bold">
                {t('saving')}
            </span>
        );
    if (state === 'saved')
        return (
            <span className="text-success flex items-center gap-1.5 text-sm font-bold tabular-nums">
                <Check aria-hidden className="size-4" />
                {savedAt
                    ? t('savedAt', { time: text.time(savedAt) })
                    : t('saved')}
            </span>
        );
    return (
        <span className="text-destructive text-sm font-bold">
            {t('failed')}
        </span>
    );
}

/** Stays in sight: the author may be far down the page. */
function Unsaved({ state, error, flush }: Autosave) {
    const t = useTranslations('content');
    const message = useErrorMessage();
    return (
        <div className="sticky top-3 z-20 shadow-md md:top-24">
            <FormError>
                {state === 'closed'
                    ? t('editor.closed')
                    : t('editor.failedText', { reason: message(error) })}
                {state === 'failed' && (
                    <Button
                        variant="outline"
                        size="sm"
                        className="text-foreground mt-1"
                        onClick={() => void flush()}
                    >
                        {t('retry')}
                    </Button>
                )}
            </FormError>
        </div>
    );
}

function Conflict({ state, error, takeLatest, keepMine }: Autosave) {
    const t = useTranslations('content.editor.conflict');
    const message = useErrorMessage();
    const [busy, setBusy] = useState(false);
    const [dropped, setDropped] = useState(0);
    async function run(action: () => Promise<unknown>) {
        if (busy) return;
        setBusy(true);
        await action();
        setBusy(false);
    }
    return (
        <>
            {dropped > 0 && (
                <FormError>{t('dropped', { count: dropped })}</FormError>
            )}
            <AlertDialog open={state === 'conflict' || busy}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('title')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('text')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <FormError>
                        {error instanceof ApiError &&
                            error.code !== 'TEST_CHANGED' &&
                            message(error)}
                    </FormError>
                    <AlertDialogFooter>
                        <AlertDialogCancel
                            disabled={busy}
                            onClick={() => void run(takeLatest)}
                        >
                            {t('take')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={busy}
                            onClick={() =>
                                void run(async () =>
                                    setDropped(await keepMine()),
                                )
                            }
                        >
                            {t('keep')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

function Tab({
    value,
    name,
    text,
    problems,
}: {
    value: string;
    name: string;
    text: string;
    problems: number;
}) {
    const t = useTranslations('content.editor');
    return (
        <TabsTrigger
            value={value}
            className="hover:bg-accent data-[state=active]:bg-accent h-auto justify-between gap-3 rounded-2xl px-3 py-2 text-left data-[state=active]:shadow-none md:px-4 md:py-3.5"
        >
            <span className="grid">
                <span className="text-[0.9375rem] font-extrabold md:text-lg">
                    {name}
                </span>
                <span className="text-muted-foreground text-[0.8125rem] font-semibold md:text-[0.9375rem]">
                    {text}
                </span>
            </span>
            {problems ? (
                <span className="bg-warning-soft text-warning grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[0.8125rem] tabular-nums">
                    <span aria-hidden>{problems}</span>
                    <span className="sr-only">
                        {t('toFix', { count: problems })}
                    </span>
                </span>
            ) : (
                <span className="text-success">
                    <CircleCheck aria-hidden className="size-5 md:size-6" />
                    <span className="sr-only">{t('ready')}</span>
                </span>
            )}
        </TabsTrigger>
    );
}

/** What the last save found wrong at exactly this place. */
function Problems({ path }: { path: string }) {
    const t = useTranslations('content.problem');
    const { problems } = useEditor();
    const codes = problems
        .filter((p) => p.path === path && p.code !== 'PART_MISSING')
        .map(({ code }) => (t.has(code as 'OTHER') ? code : 'OTHER'));
    if (!codes.length) return null;
    return (
        <p className="text-warning flex gap-2 text-sm font-bold">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {[...new Set(codes)].map((code) => t(code as 'OTHER')).join(' ')}
        </p>
    );
}

/** What most tests leave empty stays closed, unless there is something in it. */
function Extras({
    label,
    filled,
    children,
}: {
    label: string;
    filled: boolean;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(filled);
    return (
        <Collapsible open={open} onOpenChange={setOpen} className="grid gap-3">
            <CollapsibleTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-brand-text -ml-3 h-auto min-h-9 justify-self-start px-3 py-1.5 text-left whitespace-normal"
                >
                    <ChevronRight
                        className={cn(
                            'transition-transform duration-150 motion-reduce:transition-none',
                            open && 'rotate-90',
                        )}
                    />
                    {label}
                </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="data-[state=open]:animate-in data-[state=open]:fade-in-0 grid gap-4 motion-reduce:animate-none">
                {children}
            </CollapsibleContent>
        </Collapsible>
    );
}

const heading =
    'focus-visible:ring-ring/50 scroll-mt-6 md:scroll-mt-24 rounded-md outline-none focus-visible:ring-[3px]';

function TestInfo({ onAddPart }: { onAddPart: (code: string) => void }) {
    const t = useTranslations('content');
    const text = useTestText();
    const id = useId();
    const { test, problems } = useEditor();
    const [title, setTitle] = useValue('title');
    const [seconds, setSeconds] = useValue('durationSeconds');
    const [source, setSource] = useValue('sourceType');
    const [sourceRef, setSourceRef] = useValue('sourceRef');
    const [book, setBook] = useValue('book');
    const [bookTest, setBookTest] = useValue('bookTest');
    const [topic, setTopic] = useValue('topic');
    const [difficulty, setDifficulty] = useValue('difficulty');
    const wrong = !titleSchema.safeParse(title).success;
    const missing = problems.filter(({ code }) => code === 'PART_MISSING');
    // Without a code no part is known yet, so any can be the first.
    const parts = missing.every(({ partCode }) => partCode)
        ? missing.map(({ partCode }) => partCode!)
        : partsOf(test.examCode).map(({ code }) => code);
    return (
        <div className="grid gap-4">
            <h2 id={info} tabIndex={-1} className={cn('text-2xl', heading)}>
                {t('editor.info')}
            </h2>
            <Problems path="" />
            {parts.length > 0 && (
                <Card className="gap-3 px-5 py-5 md:px-6">
                    <h3 className="text-lg font-extrabold">
                        {t('editor.missingParts')}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {parts.map((code) => (
                            <Button
                                key={code}
                                variant="outline"
                                size="sm"
                                onClick={() => onAddPart(code)}
                            >
                                <Plus />
                                {text.part(code, test.kind !== 'SKILL')}
                            </Button>
                        ))}
                    </div>
                </Card>
            )}
            <Card className="gap-5 px-5 py-6 md:px-6">
                <div className="grid gap-2">
                    <Label htmlFor="title">{t('field.title')}</Label>
                    <Input
                        id="title"
                        value={title}
                        maxLength={200}
                        aria-invalid={wrong}
                        aria-describedby={wrong ? `${id}-title` : undefined}
                        onChange={({ target }) => setTitle(target.value)}
                    />
                    {wrong && (
                        <p
                            id={`${id}-title`}
                            role="alert"
                            className="text-destructive text-sm font-semibold"
                        >
                            {t('validation.title')}
                        </p>
                    )}
                </div>
                <div className="grid gap-2">
                    <Label htmlFor={`${id}-minutes`}>
                        {t('editor.minutes')}
                    </Label>
                    <NumberInput
                        id={`${id}-minutes`}
                        value={seconds && Math.round(seconds / 60)}
                        max={1440}
                        onChange={(minutes) =>
                            setSeconds(minutes && minutes * 60)
                        }
                    />
                </div>
                {test.sourceType === 'AI_GENERATED' ? (
                    <div className="grid gap-1">
                        <p className="text-sm font-bold">
                            {t('field.sourceType')}
                        </p>
                        <p>{t('generate.locked')}</p>
                    </div>
                ) : (
                    <div className="grid gap-2">
                        <Label id={`${id}-source`}>
                            {t('field.sourceType')}
                        </Label>
                        <ToggleGroup
                            type="single"
                            aria-labelledby={`${id}-source`}
                            value={source}
                            onValueChange={(next) =>
                                next && setSource(next as typeof source)
                            }
                            className="flex-wrap gap-2"
                        >
                            {[...new Set([...sources, test.sourceType])].map(
                                (code) => (
                                    <ToggleGroupItem
                                        key={code}
                                        value={code}
                                        className={chip}
                                    >
                                        {t(`source.${code}`)}
                                    </ToggleGroupItem>
                                ),
                            )}
                        </ToggleGroup>
                    </div>
                )}
                <div className="grid gap-2">
                    <Label htmlFor={`${id}-ref`}>{t('field.sourceRef')}</Label>
                    <Input
                        id={`${id}-ref`}
                        value={sourceRef}
                        maxLength={1000}
                        placeholder={t('field.sourceRefExample')}
                        onChange={({ target }) => setSourceRef(target.value)}
                    />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                    <div className="grid gap-2">
                        <Label htmlFor={`${id}-book`}>{t('field.book')}</Label>
                        <Input
                            id={`${id}-book`}
                            value={book}
                            maxLength={200}
                            placeholder="Cambridge IELTS 18"
                            onChange={({ target }) => setBook(target.value)}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor={`${id}-book-test`}>
                            {t('field.bookTest')}
                        </Label>
                        <NumberInput
                            id={`${id}-book-test`}
                            value={bookTest}
                            max={999}
                            onChange={setBookTest}
                        />
                    </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                    <div className="grid gap-2">
                        <Label htmlFor={`${id}-topic`}>
                            {t('field.topic')}
                        </Label>
                        <AboutSelect
                            name="topic"
                            id={`${id}-topic`}
                            className="w-full"
                            value={topic}
                            none={t('field.unsaid')}
                            onChange={(next) => setTopic(next ?? null)}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor={`${id}-difficulty`}>
                            {t('field.difficulty')}
                        </Label>
                        <AboutSelect
                            name="difficulty"
                            id={`${id}-difficulty`}
                            className="w-full"
                            value={difficulty}
                            none={t('field.unsaid')}
                            onChange={(next) => setDifficulty(next ?? null)}
                        />
                    </div>
                </div>
                <MarkdownField
                    name="description"
                    label={t('editor.description')}
                    className="min-h-24"
                />
            </Card>
        </div>
    );
}

/** Keeps an empty box empty while the author types another number. */
function NumberInput({
    value,
    max,
    onChange,
    ...props
}: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> & {
    value: number | null;
    max: number;
    onChange: (value: number | null) => void;
}) {
    return (
        <Input
            {...props}
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            className="w-28 tabular-nums"
            value={value ?? ''}
            onChange={({ target }) => {
                const next = Math.floor(Number(target.value));
                onChange(next > 0 ? Math.min(next, max) : null);
            }}
        />
    );
}

function SectionEditor({
    path,
    uploading,
    onPaste,
    onRemove,
    onSort,
}: {
    path: SectionPath;
    /** A file is on its way to this part. */
    uploading: boolean;
    onPaste: (section: SectionForm) => void;
    onRemove: () => void;
    onSort: () => void;
}) {
    const t = useTranslations('content.editor');
    const media = useTranslations('content.media');
    const text = useTestText();
    const { test, problems, confirm, renumber, reveal } = useEditor();
    const { control, getValues } = useFormContext<TestForm>();
    const [title, setTitle] = useValue(`${path}.title`);
    const id = useId();
    const groups = useFieldArray({
        control,
        name: `${path}.groups`,
        keyName: 'rowKey',
    });
    const [initial] = useState(() => getValues(path));
    const { partCode } = initial;
    const skill = partCode.split('_')[0];
    const codes = problems.filter((p) => p.path === path).map((p) => p.code);
    const misplaced = codes.some((code) =>
        ['PART_UNKNOWN', 'PART_DUPLICATED', 'PART_EXTRA'].includes(code),
    );
    return (
        <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id={path} tabIndex={-1} className={cn('text-2xl', heading)}>
                    {text.part(partCode)}
                </h2>
                {typesOf(test.examCode, partCode).length > 0 && (
                    <PastePart
                        path={path}
                        partCode={partCode}
                        uploading={uploading}
                        onPaste={onPaste}
                    />
                )}
            </div>
            <Problems path={path} />
            {(misplaced || codes.includes('PART_ORDER')) && (
                <div className="flex flex-wrap gap-2">
                    {codes.includes('PART_ORDER') && (
                        <Button variant="outline" size="sm" onClick={onSort}>
                            {t('sortParts')}
                        </Button>
                    )}
                    {misplaced && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                confirm({
                                    title: t('removePartTitle'),
                                    run: onRemove,
                                })
                            }
                        >
                            <Trash2 />
                            {t('removePart')}
                        </Button>
                    )}
                </div>
            )}
            <Card className="gap-4 px-5 py-5 md:px-6">
                {skill === 'LISTENING' && (
                    <>
                        <MediaField
                            name={`${path}.media`}
                            kind="AUDIO"
                            label={media('audio')}
                        />
                        <Extras
                            label={t('transcript')}
                            filled={!!initial.content.transcript}
                        >
                            <MarkdownField
                                name={`${path}.content.transcript`}
                                label="Transcript"
                                className="min-h-40"
                            />
                        </Extras>
                    </>
                )}
                {skill === 'READING' && (
                    <>
                        <div className="grid gap-2">
                            <Label htmlFor={`${id}-title`}>
                                {t('partTitle')}
                            </Label>
                            <Input
                                id={`${id}-title`}
                                value={title}
                                maxLength={200}
                                onChange={({ target }) =>
                                    setTitle(target.value)
                                }
                            />
                        </div>
                        <MarkdownField
                            name={`${path}.content.passage`}
                            label={t('passage')}
                            className="min-h-60"
                        />
                    </>
                )}
                {test.kind === 'PART' && path === 'sections.0' && (
                    <FirstNumber />
                )}
                <Extras
                    label={t('partExtras')}
                    filled={
                        !!initial.instructions ||
                        initial.media.some(({ kind }) => kind === 'IMAGE')
                    }
                >
                    <MarkdownField
                        name={`${path}.instructions`}
                        label={t('instructions')}
                        className="min-h-20"
                    />
                    <MediaField
                        name={`${path}.media`}
                        kind="IMAGE"
                        label={media('image')}
                    />
                </Extras>
            </Card>
            <Card className="px-5 py-5 md:px-6">
                <MediaField
                    name={`${path}.media`}
                    kind="COVER"
                    label={media('cover')}
                />
            </Card>
            {groups.fields.map(({ rowKey }, i) => (
                <GroupEditor
                    key={rowKey}
                    path={`${path}.groups.${i}`}
                    number={groups.fields.length > 1 ? i + 1 : undefined}
                    partCode={partCode}
                    onType={(type) => {
                        groups.update(
                            i,
                            retype(getValues(`${path}.groups.${i}`), type),
                        );
                        renumber();
                        reveal(`${path}.groups.${i}`);
                    }}
                    onRemove={() => {
                        groups.remove(i);
                        renumber();
                        reveal(path);
                    }}
                />
            ))}
            <Button
                variant="outline"
                className="justify-self-start"
                disabled={groups.fields.length >= 20}
                onClick={() => {
                    const type =
                        typesOf(test.examCode, partCode)[0] ??
                        getValues(`${path}.groups.0.questionType`) ??
                        'MCQ_SINGLE';
                    groups.append(toGroup(blankGroup(type, 1, 1)));
                    renumber();
                    reveal(`${path}.groups.${groups.fields.length}`);
                }}
            >
                <Plus />
                {t('addGroup')}
            </Button>
        </div>
    );
}

/** Fills this part with what the author's own AI read from a book. */
function PastePart({
    path,
    partCode,
    uploading,
    onPaste,
}: {
    path: SectionPath;
    partCode: string;
    uploading: boolean;
    onPaste: (section: SectionForm) => void;
}) {
    const t = useTranslations('content');
    const text = useTestText();
    const { test, confirm } = useEditor();
    const { getValues } = useFormContext<TestForm>();
    const [misfit, setMisfit] = useState(false);
    const part = text.part(partCode);

    function take({ examCode, sections = [] }: SaveTest) {
        const found =
            examCode === test.examCode &&
            sections.find((section) => section.partCode === partCode);
        if (!found || !found.groups?.some((group) => group.questions?.length))
            return setMisfit(true);
        const run = () => {
            const old = getValues(path);
            const next = keepMedia(old, toSection(found));
            next.durationSeconds ??= old.durationSeconds;
            onPaste(next);
        };
        if (!hasWords(getValues(path))) run();
        else
            confirm({
                title: t('paste.replaceTitle'),
                text: t('paste.replaceText'),
                action: t('paste.replace'),
                run,
            });
    }

    return (
        <Dialog onOpenChange={() => setMisfit(false)}>
            <DialogTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    // The file would arrive at a place that is gone.
                    disabled={uploading}
                    title={uploading ? t('paste.uploading') : undefined}
                >
                    <ClipboardPaste />
                    {t('paste.open')}
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t('close')} className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t('paste.title', { part })}</DialogTitle>
                    <DialogDescription>{t('paste.text')}</DialogDescription>
                </DialogHeader>
                <PasteAnswer
                    text={t('paste.copyText')}
                    read={readAnswer}
                    prompt={aiPrompt({ ...test, partCode })}
                    action={t('paste.use')}
                    error={misfit && t('paste.otherPart', { part })}
                    onChange={() => setMisfit(false)}
                    onAnswer={take}
                />
            </DialogContent>
        </Dialog>
    );
}

/** Part practice may keep the numbers of the book it comes from. */
function FirstNumber() {
    const t = useTranslations('content.editor');
    const id = useId();
    const { renumber } = useEditor();
    const { setValue, control } = useFormContext<TestForm>();
    const first = useWatch({
        control,
        name: 'sections.0.groups',
        compute: (groups: TestForm['sections'][number]['groups']) => {
            const group = groups.findIndex((g) => g.questions.length);
            return group < 0
                ? null
                : { group, number: groups[group].questions[0].number };
        },
    });
    const [empty, setEmpty] = useState(false);
    if (!first) return null;
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{t('firstNumber')}</Label>
            <NumberInput
                id={id}
                max={160}
                value={empty ? null : first.number}
                onBlur={() => setEmpty(false)}
                onChange={(number) => {
                    setEmpty(!number);
                    if (!number) return;
                    setValue(
                        `sections.0.groups.${first.group}.questions.0.number`,
                        number,
                    );
                    renumber();
                }}
            />
        </div>
    );
}

function GroupEditor({
    path,
    number,
    partCode,
    onType,
    onRemove,
}: {
    path: GroupPath;
    /** Only when the part has several groups. */
    number?: number;
    partCode: string;
    onType: (type: QuestionType) => void;
    onRemove: () => void;
}) {
    const t = useTranslations('content');
    const { test, confirm, renumber, reveal } = useEditor();
    const { control, getValues, setValue } = useFormContext<TestForm>();
    const questions = useFieldArray({
        control,
        name: `${path}.questions`,
        keyName: 'rowKey',
    });
    const [initial] = useState(() => getValues(path));
    const type = initial.questionType;
    const [options, setOptions] = useValue(`${path}.content.options`);
    const range = useWatch({
        control,
        name: `${path}.questions`,
        compute: (list: QuestionForm[]) =>
            list?.length
                ? {
                      from: list[0].number,
                      to: list.at(-1)!.number + slots(type, list.at(-1)!) - 1,
                  }
                : null,
    });
    const name =
        range && questions.fields.length > 1
            ? t('editor.range', range)
            : t(`type.${type}`);
    const title = number ? t('editor.groupTitle', { number, name }) : name;
    const types = typesOf(test.examCode, partCode);
    const listening = partCode.startsWith('LISTENING');
    const has = (kind: string) => initial.media.some((m) => m.kind === kind);
    return (
        <Card
            id={path}
            tabIndex={-1}
            role="group"
            aria-label={title}
            className={cn('gap-4 px-5 py-5 md:px-6', heading, 'rounded-3xl')}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="min-w-0 flex-1 basis-40 text-lg font-extrabold">
                    {title}
                </h3>
                <div className="flex items-center">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-brand-text"
                        disabled={questions.fields.length >= 40}
                        onClick={() => {
                            questions.append(
                                toQuestion(blankQuestion(type, 1)),
                            );
                            renumber();
                            reveal(
                                `${path}.questions.${questions.fields.length}`,
                            );
                        }}
                    >
                        <Plus />
                        {t('editor.addQuestion')}
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('editor.actions', {
                                    name: title,
                                })}
                            >
                                <Ellipsis />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem
                                variant="destructive"
                                onSelect={() =>
                                    confirm({
                                        title: t('editor.removeGroupTitle'),
                                        run: onRemove,
                                    })
                                }
                            >
                                <Trash2 />
                                {t('editor.removeGroup')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
            <Problems path={path} />
            {(types.length > 1 || !types.includes(type)) && (
                <div className="grid gap-2">
                    <Label id={`${path}-type`}>{t('editor.type')}</Label>
                    <Select
                        value={type}
                        onValueChange={(next) => onType(next as QuestionType)}
                    >
                        <SelectTrigger
                            aria-labelledby={`${path}-type`}
                            className="w-full sm:w-80"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {[...new Set([...types, type])].map((code) => (
                                <SelectItem key={code} value={code}>
                                    {t(`type.${code}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            )}
            {type === 'DIAGRAM_LABELING' && (
                <MediaField
                    name={`${path}.media`}
                    kind="IMAGE"
                    label={t('media.image')}
                />
            )}
            {(optionsOf(type) === 'group' || options.length > 0) && (
                <OptionTexts
                    label={t('editor.sharedOptions')}
                    options={options}
                    onChange={setOptions}
                    onRemove={(index) => {
                        const { options: kept, rename } = removeOption(
                            options,
                            index,
                        );
                        setOptions(kept);
                        getValues(`${path}.questions`).forEach(
                            ({ prompt, answers }, i) => {
                                if (!prompt.options.length)
                                    setValue(
                                        `${path}.questions.${i}.answers`,
                                        answers.flatMap((a) => rename(a) ?? []),
                                    );
                            },
                        );
                        renumber();
                    }}
                />
            )}
            <Extras
                label={t('editor.groupExtras')}
                filled={
                    !!initial.instructions ||
                    !!initial.content.text ||
                    !!initial.content.transcript ||
                    has('AUDIO') ||
                    (has('IMAGE') && type !== 'DIAGRAM_LABELING') ||
                    type === 'COMPLETION'
                }
            >
                <MarkdownField
                    name={`${path}.instructions`}
                    label={t('editor.instructions')}
                />
                <MarkdownField
                    name={`${path}.content.text`}
                    label={t('editor.groupText')}
                    className="min-h-24"
                />
                {type !== 'DIAGRAM_LABELING' && (
                    <MediaField
                        name={`${path}.media`}
                        kind="IMAGE"
                        label={t('media.image')}
                    />
                )}
                {listening && (
                    <>
                        <MediaField
                            name={`${path}.media`}
                            kind="AUDIO"
                            label={t('media.groupAudio')}
                        />
                        <MarkdownField
                            name={`${path}.content.transcript`}
                            label={t('editor.groupTranscript')}
                        />
                    </>
                )}
            </Extras>
            {questions.fields.map(({ rowKey }, i) => (
                <QuestionEditor
                    key={rowKey}
                    path={`${path}.questions.${i}`}
                    type={type}
                    shared={options}
                    onRemove={() => {
                        questions.remove(i);
                        renumber();
                        reveal(
                            questions.fields.length > 1
                                ? `${path}.questions.${Math.max(0, i - 1)}`
                                : path,
                        );
                    }}
                />
            ))}
        </Card>
    );
}

function QuestionEditor({
    path,
    type,
    shared,
    onRemove,
}: {
    path: QuestionPath;
    type: QuestionType;
    shared: OptionText[];
    onRemove: () => void;
}) {
    const t = useTranslations('content');
    const { test, problems, renumber, confirm } = useEditor();
    const { getValues } = useFormContext<TestForm>();
    const [number] = useValue(`${path}.number`);
    const [options, setOptions] = useValue(`${path}.prompt.options`);
    const [answers, setAnswers] = useValue(`${path}.answers`);
    const [initial] = useState(() => getValues(path));
    const shape = shapeOf(type);
    const last = number + slots(type, { answers }) - 1;
    const name =
        last > number
            ? t('editor.range', { from: number, to: last })
            : t('editor.question', { number });
    const choices = choicesOf(type, options, shared);
    const answer = (next: string[]) => {
        setAnswers(next);
        if (shape === 'MANY') renumber();
    };
    // VSTEP fixes how many options there are. A file may still bring another number.
    const flexible =
        test.examCode === 'IELTS' ||
        problems.some((p) => p.path === path && p.code === 'OPTIONS');
    const many = shape === 'MANY';
    function remove() {
        const { prompt, answers, explanation, media } = getValues(path);
        const empty =
            !media.length &&
            ![
                prompt.text,
                ...prompt.options.map((option) => option.text),
                ...answers,
                explanation.vi,
                explanation.en,
            ].some((written) => written.trim());
        if (empty) onRemove();
        else confirm({ title: t('editor.removeQuestionTitle'), run: onRemove });
    }
    const pickLabel = many ? t('editor.pickMany') : t('editor.pickOne');
    return (
        <div
            id={path}
            tabIndex={-1}
            role="group"
            aria-label={name}
            className={cn('grid gap-3 border-t pt-5', heading, 'rounded-none')}
        >
            <MarkdownField
                name={`${path}.prompt.text`}
                label={t('editor.prompt')}
                heading={<h4 className="text-base font-extrabold">{name}</h4>}
                actions={
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('editor.actions', { name })}
                            >
                                <Ellipsis />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem
                                variant="destructive"
                                onSelect={remove}
                            >
                                <Trash2 />
                                {t('editor.removeQuestion')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                }
                className={shape === 'OPEN' ? 'min-h-32' : undefined}
            />
            <Problems path={path} />
            {optionsOf(type) === 'own' && options.length > 0 && (
                <OptionTexts
                    label={t('editor.options')}
                    hint={shape === 'OPEN' ? undefined : pickLabel}
                    options={options}
                    onChange={setOptions}
                    answers={shape === 'OPEN' ? undefined : answers}
                    many={many}
                    onAnswer={answer}
                    onRemove={
                        flexible
                            ? (index) => {
                                  const { options: kept, rename } =
                                      removeOption(options, index);
                                  setOptions(kept);
                                  answer(
                                      answers.flatMap((a) => rename(a) ?? []),
                                  );
                              }
                            : undefined
                    }
                />
            )}
            {optionsOf(type) === 'own' && !options.length && flexible && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-brand-text justify-self-start"
                    onClick={() => setOptions(addOption(options))}
                >
                    <Plus />
                    {t('editor.optionAdd')}
                </Button>
            )}
            {shape !== 'OPEN' && !options.length && choices.length > 0 && (
                <div className="grid gap-2">
                    <Label id={`${path}-answer`}>{t('editor.correct')}</Label>
                    <Picker
                        many={many}
                        value={answers}
                        onChange={answer}
                        aria-labelledby={`${path}-answer`}
                        className="flex-wrap gap-2"
                    >
                        {choices.map(({ key }, i) => (
                            <ToggleGroupItem
                                key={i}
                                value={key}
                                disabled={!key}
                                className={cn(chip, 'max-w-full truncate')}
                            >
                                {fixedKeys(type).length
                                    ? t(`answer.${key as 'TRUE'}`)
                                    : key}
                            </ToggleGroupItem>
                        ))}
                    </Picker>
                </div>
            )}
            {shape === 'TEXT' && !choices.length && (
                <Spellings answers={answers} onChange={setAnswers} />
            )}
            <Extras
                label={t('editor.explanation')}
                filled={
                    !!initial.explanation.vi ||
                    !!initial.explanation.en ||
                    initial.media.length > 0
                }
            >
                <MarkdownField
                    name={`${path}.explanation.vi`}
                    label={t('editor.explanationVi')}
                />
                <MarkdownField
                    name={`${path}.explanation.en`}
                    label={t('editor.explanationEn')}
                />
                <MediaField
                    name={`${path}.media`}
                    kind="IMAGE"
                    label={t('media.image')}
                />
            </Extras>
        </div>
    );
}

/** One or several answers. Radix has another component type for each. */
function Picker({
    many,
    value,
    onChange,
    children,
    ...props
}: {
    many: boolean;
    value: string[];
    onChange: (value: string[]) => void;
    children: ReactNode;
    className?: string;
    'aria-labelledby': string;
}) {
    return many ? (
        <ToggleGroup
            {...props}
            type="multiple"
            role="group"
            value={value}
            onValueChange={(next) => onChange(next.toSorted())}
        >
            {children}
        </ToggleGroup>
    ) : (
        <ToggleGroup
            {...props}
            type="single"
            value={value[0] ?? ''}
            onValueChange={(next) => onChange(next ? [next] : [])}
        >
            {children}
        </ToggleGroup>
    );
}

/** The options with their texts. With `answers`, their letters mark the right ones. */
function OptionTexts({
    label,
    hint,
    options,
    onChange,
    answers,
    many = false,
    onAnswer,
    onRemove,
}: {
    label: string;
    hint?: string;
    options: OptionText[];
    onChange: (options: OptionText[]) => void;
    answers?: string[];
    many?: boolean;
    onAnswer?: (answers: string[]) => void;
    /** Without it the number of options is fixed. */
    onRemove?: (index: number) => void;
}) {
    const t = useTranslations('content.editor');
    const id = useId();
    const letter =
        'grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold';
    const rows = options.map(({ key, text }, i) => {
        const right = !!answers?.includes(key);
        return (
            <div
                key={i}
                className={cn(
                    'border-input bg-card focus-within:border-ring flex min-h-12 min-w-0 items-center gap-1 rounded-2xl border-2 pr-1 pl-2.5 transition-colors',
                    right && 'border-success bg-success-soft',
                )}
            >
                {answers ? (
                    <ToggleGroupItem
                        value={key}
                        aria-label={key}
                        className={cn(
                            letter,
                            'hover:border-ring hover:text-foreground data-[state=on]:border-success data-[state=on]:bg-success min-w-8 flex-none rounded-full p-0 first:rounded-full last:rounded-full data-[state=on]:text-white',
                        )}
                    >
                        {right ? <Check aria-hidden /> : key.slice(0, 3)}
                    </ToggleGroupItem>
                ) : (
                    <span aria-hidden className={letter}>
                        {key.slice(0, 3)}
                    </span>
                )}
                <Input
                    value={text}
                    maxLength={1000}
                    aria-label={t('optionText', { key })}
                    className="h-11 min-w-0 flex-1 border-0 bg-transparent px-2 focus-visible:ring-0"
                    onChange={({ target }) =>
                        onChange(options.with(i, { key, text: target.value }))
                    }
                />
                {onRemove && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground size-9"
                        aria-label={t('optionRemove', { key })}
                        onClick={() => onRemove(i)}
                    >
                        <X />
                    </Button>
                )}
            </div>
        );
    });
    return (
        <div className="grid min-w-0 gap-2">
            <p id={id} className="text-sm font-bold">
                {label}{' '}
                {hint && (
                    <span className="text-muted-foreground font-semibold">
                        {hint}
                    </span>
                )}
            </p>
            {answers && onAnswer ? (
                <Picker
                    many={many}
                    value={answers}
                    onChange={onAnswer}
                    aria-labelledby={id}
                    className="grid w-full gap-2"
                >
                    {rows}
                </Picker>
            ) : (
                rows
            )}
            {onRemove && options.length < 12 && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-brand-text justify-self-start"
                    onClick={() => onChange(addOption(options))}
                >
                    <Plus />
                    {t('optionAdd')}
                </Button>
            )}
        </div>
    );
}

function Spellings({
    answers,
    onChange,
}: {
    answers: string[];
    onChange: (answers: string[]) => void;
}) {
    const t = useTranslations('content.editor');
    const list = answers.length ? answers : [''];
    return (
        <div className="grid gap-2">
            <p className="text-sm font-bold">{t('accepted')}</p>
            {list.map((answer, i) => (
                <div key={i} className="flex items-center gap-1">
                    <Input
                        value={answer}
                        maxLength={1000}
                        aria-label={t('spelling', { number: i + 1 })}
                        onChange={({ target }) =>
                            onChange(list.with(i, target.value))
                        }
                    />
                    {list.length > 1 && (
                        <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground"
                            aria-label={t('spellingRemove', { number: i + 1 })}
                            onClick={() => onChange(list.toSpliced(i, 1))}
                        >
                            <X />
                        </Button>
                    )}
                </div>
            ))}
            {list.length < 20 && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-brand-text justify-self-start"
                    onClick={() => onChange([...list, ''])}
                >
                    <Plus />
                    {t('spellingAdd')}
                </Button>
            )}
        </div>
    );
}
