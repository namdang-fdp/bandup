'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AudioPlayer } from '@/components/exam/audio-player';
import { useExamText } from '@/components/exam/exam-labels';
import { MediaScreen } from '@/components/exam/media-screen';
import { SentenceControls } from '@/components/exam/sentence-controls';
import {
    spanOf,
    useSentencePlayer,
} from '@/components/exam/use-sentence-player';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { Segments } from '@/components/segments';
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
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EyeIcon } from '@/components/ui/eye';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type {
    ClipDetail,
    OpenSentence,
    SentenceResult,
} from '../api/listening';
import {
    useClip,
    useDifficulty,
    useSaveSentence,
    useSentence,
} from '../hooks/use-listening';
import { useTakes } from '../hooks/use-takes';
import { isPlain, useKeys, within } from '../hooks/use-keys';
import { clipNames } from '../utils/clip-names';
import { normalize } from '../utils/words';
import { scoreLook, SentenceTitle } from './sentence-title';
import { Shadowing } from './shadowing';
import { ButtonKey, Keycap, Shortcuts } from './shortcuts';
import { WordBoxes, WordTile } from './word-boxes';

/** What is being typed in one sentence, and the words the learner had shown. */
type Draft = { typed: string[]; revealed: number[] };
/** A sentence written down during this visit. */
type Saved = { text: string; typed: string[]; result: SentenceResult };

/** One clip, written down or repeated sentence by sentence. */
export function Dictation({ clipId }: { clipId: string }) {
    const t = useTranslations('practice.dictation');
    const clip = useClip(clipId);
    // The address still holds the filters of the list this was opened from.
    const params = new URLSearchParams(useSearchParams());
    params.delete('mode');
    const filters = String(params);
    const list = `/listening${filters && '?'}${filters}`;
    return (
        <OpenPage bare query={clip} back={{ href: list, text: t('back') }}>
            {(detail) => (
                <Sentences
                    clipId={clipId}
                    detail={detail}
                    list={list}
                    renew={() => clip.refetch()}
                />
            )}
        </OpenPage>
    );
}

function Sentences({
    clipId,
    detail: { clip, mediaUrls, sentences, burnedInCaptions, ...detail },
    list,
    renew,
}: {
    clipId: string;
    detail: ClipDetail;
    list: string;
    renew: () => unknown;
}) {
    const t = useTranslations('practice.dictation');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const { part } = useExamText();
    const speaking = useTranslations('practice.shadowing');
    const save = useSaveSentence(clipId);
    const takes = useTakes(clipId, detail.speechScoring);
    const { phase, cancel } = takes.recorder;
    // Chosen in the library.
    const speaks = useSearchParams().get('mode') === 'shadowing';
    const text = speaks ? speaking : t;

    // What was saved in this visit wins over a clip that was asked for again meanwhile.
    const [saved, setSaved] = useState<Record<number, Saved | undefined>>({});
    /** By sentence. One with a result has a draft only while it is done again. */
    const [drafts, setDrafts] = useState<Record<number, Draft | undefined>>({});
    const isWritten = (i: number) => !!(saved[i] ?? sentences[i].dictation);
    const isSpoken = (i: number) =>
        !!(
            takes.takes[i]?.result?.heard ||
            // Without scores, having said it is all there is.
            (takes.off && takes.takes[i]) ||
            sentences[i].shadowing
        );
    const isDone = speaks ? isSpoken : isWritten;
    const total = sentences.length;
    const done = sentences.filter((_, i) => isDone(i)).length;
    const firstOpen = sentences.findIndex((_, i) => !isDone(i));
    const [wanted, setWanted] = useState(Math.max(0, firstOpen));
    // A clip asked for again may have become shorter.
    const index = Math.min(wanted, total - 1);
    const draft = drafts[index];
    const editing = !isWritten(index) || !!draft;
    const open = useSentence(clipId, index);

    // Not when the page opens on a phone: the keyboard would cover it.
    const [focus, setFocus] = useState(
        () => matchMedia('(pointer: fine)').matches,
    );

    const { timed } = clip;
    const player = useSentencePlayer({
        url: mediaUrls[0],
        sentences,
        index,
        renew,
    });
    const setDraft = (value?: Draft) =>
        setDrafts((all) => ({ ...all, [index]: value }));
    function go(next: number) {
        save.reset();
        cancel();
        setFocus(true);
        setWanted(next);
        if (timed) player.play(next);
    }
    function send(sentence: OpenSentence, { typed, revealed }: Draft) {
        if (save.isPending) return;
        const { difficulty } = useDifficulty.getState();
        setFocus(true);
        save.mutate(
            {
                index,
                sentence: {
                    difficulty,
                    revealed: revealed.toSorted((a, b) => a - b),
                    words: typed.map((word) => word.trim()),
                },
            },
            {
                onSuccess: (result) => {
                    setSaved((all) => ({
                        ...all,
                        [index]: { text: sentence.text, typed, result },
                    }));
                    setDraft(undefined);
                },
            },
        );
    }

    const [keysShown, showKeys] = useState(false);
    useKeys((event) => {
        const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
        if (phase !== 'idle' || ctrlKey || metaKey) return;
        const step = (by: number) => () => {
            const next = index + by;
            if (!save.isPending && next >= 0 && next < total) go(next);
        };
        if (altKey) {
            if (shiftKey) return;
            if (key === 'ArrowDown') return step(1);
            if (key === 'ArrowUp') return step(-1);
            return;
        }
        // In a field Shift + Enter types nothing, and neither do screen readers use it.
        if (timed && key === 'Enter' && shiftKey) return () => player.play();
        if (timed && isPlain(event, 'escape')) return player.toggle;
        if (key === '?' && !within(event, 'input')) return () => showKeys(true);
    });

    const names = clipNames(clip, part);
    const busy = save.isPending;
    // The whole recording runs on into sentences that are still to be written.
    // Who repeats a sentence may read it.
    const covered =
        burnedInCaptions && !speaks && (editing || (!timed && done < total));
    const picture = {
        kind: clip.mediaKind,
        poster: clip.posterUrl ?? undefined,
        covered,
    };
    // After the last sentence come the ones that were skipped.
    const after =
        index + 1 < total
            ? index + 1
            : firstOpen >= 0 && firstOpen !== index
              ? firstOpen
              : undefined;

    return (
        <div className="flex min-h-dvh flex-col">
            <header className="bg-card flex flex-wrap items-center gap-2 border-b px-2 py-2 md:gap-4 md:px-4">
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-brand-text"
                    asChild
                >
                    <Link href={list} aria-label={t('back')}>
                        <ArrowLeft aria-hidden="true" className="size-5" />
                    </Link>
                </Button>
                <div className="min-w-0 flex-1">
                    <h1 className="flex items-center gap-2 font-sans text-base font-extrabold">
                        <span className="truncate">
                            {names.title ?? text('title')}
                        </span>
                        {clip.level && (
                            <span className="bg-brand-soft text-brand-text rounded-full px-2 text-xs leading-5">
                                {clip.level}
                            </span>
                        )}
                    </h1>
                    <p className="text-muted-foreground truncate text-sm font-semibold">
                        {text('title')}
                        {detail.sourceName && detail.sourceUrl ? (
                            <>
                                {' · '}
                                <a
                                    href={detail.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline-offset-4 hover:underline"
                                >
                                    {t('source', { name: detail.sourceName })}
                                </a>
                            </>
                        ) : (
                            names.from && ` · ${names.from}`
                        )}
                    </p>
                </div>
                <Shortcuts
                    speaks={speaks}
                    timed={timed}
                    open={keysShown}
                    onOpenChange={showKeys}
                />
                <div className="grid shrink-0 items-center gap-x-4 gap-y-1 pr-2 md:grid-flow-col">
                    <p
                        aria-live="polite"
                        className="text-muted-foreground text-sm font-semibold tabular-nums"
                    >
                        {t('sentenceOf', { number: index + 1, total })}
                    </p>
                    <Progress
                        value={(done / total) * 100}
                        aria-label={text('triedOf', { done, total })}
                        className="md:w-40"
                    />
                </div>
            </header>
            <main className="mx-auto grid w-full max-w-7xl items-start gap-5 px-4 py-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="grid min-w-0 gap-4">
                    {/* The microphone would hear it. */}
                    <div
                        inert={phase !== 'idle'}
                        className="contents inert:*:opacity-50"
                    >
                        {timed ? (
                            <>
                                <MediaScreen {...player.media} {...picture} />
                                {/* Still in reach when the keyboard of a phone takes half the screen. */}
                                <div className="bg-background z-10 -my-2 py-2 max-md:sticky max-md:top-0">
                                    <SentenceControls
                                        player={player}
                                        replayKeys="Shift+Enter"
                                        onPrevious={
                                            index > 0 && !busy
                                                ? () => go(index - 1)
                                                : undefined
                                        }
                                        onNext={
                                            index + 1 < total && !busy
                                                ? () => go(index + 1)
                                                : undefined
                                        }
                                    />
                                </div>
                            </>
                        ) : (
                            mediaUrls.map((url, i) => (
                                <AudioPlayer
                                    // By place: a new link to the same recording goes on where it was.
                                    key={i}
                                    {...picture}
                                    url={url}
                                    label={t('audio', { number: i + 1 })}
                                    renew={renew}
                                />
                            ))
                        )}
                    </div>
                    {done === total && (
                        <p
                            role="status"
                            className="bg-success-soft enter rounded-2xl px-4 py-3 font-bold"
                        >
                            {text('allDone')}
                        </p>
                    )}
                    <Card className="gap-4 px-4 py-5 md:px-6">
                        {open.data ? (
                            speaks ? (
                                <Shadowing
                                    key={index}
                                    sentence={open.data}
                                    earlier={sentences[index].shadowing}
                                    takes={takes}
                                    model={timed ? player : undefined}
                                    sound={{
                                        clipId,
                                        url: mediaUrls[0],
                                        durationMs: clip.durationMs,
                                        ...spanOf(sentences, index),
                                    }}
                                    autoFocus={focus}
                                    onNext={
                                        after === undefined
                                            ? undefined
                                            : () => go(after)
                                    }
                                    list={list}
                                />
                            ) : editing ? (
                                <Sentence
                                    // The boxes of another sentence start afresh.
                                    key={index}
                                    sentence={open.data}
                                    draft={draft}
                                    onDraft={setDraft}
                                    timed={timed}
                                    autoFocus={focus}
                                    busy={busy}
                                    error={save.error && message(save.error)}
                                    onCancel={
                                        isWritten(index)
                                            ? () => {
                                                  save.reset();
                                                  setDraft(undefined);
                                              }
                                            : undefined
                                    }
                                    onSend={(one) => send(open.data, one)}
                                />
                            ) : (
                                <Result
                                    key={index}
                                    sentence={open.data}
                                    saved={saved[index]}
                                    earlier={sentences[index].dictation}
                                    autoFocus={focus}
                                    onRedo={() => {
                                        setFocus(true);
                                        setDraft({
                                            typed: open.data.words.map(
                                                () => '',
                                            ),
                                            revealed: [],
                                        });
                                        if (timed) player.play();
                                    }}
                                    onNext={
                                        after === undefined
                                            ? undefined
                                            : () => go(after)
                                    }
                                    list={list}
                                />
                            )
                        ) : (
                            <>
                                <SentenceTitle
                                    index={index}
                                    count={sentences[index].wordCount}
                                />
                                {open.error && !open.isFetching ? (
                                    <div className="grid justify-items-start gap-3">
                                        <FormError>
                                            {message(open.error)}
                                        </FormError>
                                        <Button
                                            variant="outline"
                                            onClick={() => void open.refetch()}
                                        >
                                            {content('retry')}
                                        </Button>
                                    </div>
                                ) : (
                                    <div aria-busy className="grid gap-4">
                                        <Skeleton className="h-10 rounded-xl" />
                                        <Skeleton className="h-11 rounded-full" />
                                    </div>
                                )}
                            </>
                        )}
                    </Card>
                </div>
                <SentenceList
                    index={index}
                    disabled={busy}
                    onOpen={go}
                    hint={text('listHint')}
                    notDone={text('notDone')}
                    // An estimate is no share of anything.
                    format={(score) =>
                        speaks ? score : t('percent', { score })
                    }
                    rows={sentences.map((sentence, i) => {
                        const { wordCount, dictation, shadowing } = sentence;
                        const take = takes.takes[i];
                        return speaks
                            ? {
                                  wordCount,
                                  text:
                                      take?.text ??
                                      saved[i]?.text ??
                                      sentence.text,
                                  score:
                                      take?.result?.score ??
                                      shadowing?.lastScore,
                              }
                            : {
                                  wordCount,
                                  // It may have a text from speaking alone. Then it is still to be written.
                                  text:
                                      saved[i]?.text ??
                                      (dictation ? sentence.text : null),
                                  score:
                                      saved[i]?.result.score ??
                                      dictation?.lastScore,
                              };
                    })}
                />
            </main>
        </div>
    );
}

const difficulties = ['EASY', 'MEDIUM', 'HARD'] as const;

function Sentence({
    sentence: { index, words: said, givenOnEasy, givenOnMedium },
    draft,
    onDraft,
    timed,
    autoFocus,
    busy,
    error,
    onCancel,
    onSend,
}: {
    sentence: OpenSentence;
    draft?: Draft;
    onDraft: (draft: Draft) => void;
    timed: boolean;
    autoFocus: boolean;
    busy: boolean;
    error: ReactNode;
    /** Back to the result there already is. */
    onCancel?: () => void;
    onSend: (draft: Draft) => void;
}) {
    const t = useTranslations('practice.dictation');
    const content = useTranslations('content');
    const { difficulty, setDifficulty } = useDifficulty();
    const words = said.map(({ text }) => text);
    const { typed, revealed } = draft ?? {
        typed: words.map(() => ''),
        revealed: [],
    };
    const given = { EASY: givenOnEasy, MEDIUM: givenOnMedium, HARD: [] };
    const fixed = new Map([
        ...revealed.map((i) => [i, 'REVEALED'] as const),
        ...given[difficulty].map((i) => [i, 'GIVEN'] as const),
    ]);
    const toType = words.map((_, i) => i).filter((i) => !fixed.has(i));
    const blanks = toType.filter((i) => !normalize(typed[i]));
    const wrong = toType.filter(
        (i) => normalize(typed[i]) !== normalize(words[i]),
    );

    const [chosen, setChosen] = useState<number>();
    const active =
        chosen !== undefined && !fixed.has(chosen)
            ? chosen
            : (blanks.find((i) => i > (chosen ?? -1)) ??
              blanks[0] ??
              toType.at(-1) ??
              -1);
    /** The word that was finished last, said aloud for who cannot see its colour. */
    const [left, setLeft] = useState<number>();
    const [asking, setAsking] = useState(false);
    const finishing = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        // Every word was shown, so there is no box left to be in.
        if (active < 0) finishing.current?.focus();
    }, [active]);

    function activate(next: number) {
        if (next !== active) setLeft(active);
        setChosen(next);
    }
    function reveal() {
        // The one being typed, unless it is right already. Then the next one that is not.
        const target = wrong.find((i) => i >= active) ?? wrong[0];
        if (target === undefined || busy) return;
        onDraft({
            typed: typed.with(target, ''),
            revealed: [...revealed, target],
        });
        setChosen(target);
    }
    function finish() {
        if (busy) return;
        if (blanks.length) setAsking(true);
        else onSend({ typed, revealed });
    }

    return (
        <>
            <SentenceTitle index={index} count={words.length}>
                <Segments
                    label={t('difficulty')}
                    value={difficulty}
                    onChange={setDifficulty}
                    items={difficulties.map((value) => ({
                        value,
                        text: t(value),
                    }))}
                    className="ml-auto"
                />
            </SentenceTitle>
            <div role="group" aria-labelledby="sentence">
                <WordBoxes
                    words={words}
                    typed={typed}
                    fixed={fixed}
                    active={active}
                    autoFocus={autoFocus}
                    readOnly={busy}
                    onChange={(next) => onDraft({ typed: next, revealed })}
                    onActive={activate}
                    onFinish={finish}
                    onReveal={reveal}
                />
            </div>
            <p role="status" className="sr-only">
                {left !== undefined &&
                    (fixed.has(left) || normalize(typed[left])) &&
                    t('status', {
                        number: left + 1,
                        status: t(
                            fixed.get(left) ??
                                (wrong.includes(left) ? 'WRONG' : 'CORRECT'),
                        ),
                    })}
            </p>
            <FormError>{error}</FormError>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <Button
                    variant="ghost"
                    aria-keyshortcuts="Control+Enter"
                    disabled={busy || !wrong.length}
                    // Whoever is typing goes on typing.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={reveal}
                    className="text-brand-text -ml-2 px-3"
                >
                    <EyeIcon size={18} />
                    {t('reveal')}
                </Button>
                <p className="text-muted-foreground text-sm font-semibold">
                    {t('revealNote')}
                </p>
                <div className="ml-auto flex flex-wrap justify-end gap-3">
                    {onCancel && (
                        <Button
                            variant="outline"
                            disabled={busy}
                            onClick={onCancel}
                        >
                            {content('cancel')}
                        </Button>
                    )}
                    <MorphButton
                        ref={finishing}
                        aria-keyshortcuts="Enter"
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                        onClick={finish}
                    >
                        {t('finish')}
                        <ButtonKey>Enter</ButtonKey>
                    </MorphButton>
                </div>
            </div>
            <p className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-2 border-t pt-3 text-sm font-semibold pointer-coarse:hidden">
                <span>
                    <Keycap>{t('keySpace')}</Keycap> {t('keyNext')}
                </span>
                {timed && (
                    <span>
                        <Keycap>Shift + Enter</Keycap> {t('keyReplay')}
                    </span>
                )}
                <span>
                    <Keycap>Ctrl + Enter</Keycap> {t('keyReveal')}
                </span>
                {timed && (
                    <span>
                        <Keycap>Esc</Keycap> {t('keyPlay')}
                    </span>
                )}
                <span>
                    <Keycap>Alt + ↓</Keycap> {t('keySentence')}
                </span>
            </p>
            <AlertDialog open={asking} onOpenChange={setAsking}>
                <AlertDialogContent
                    onCloseAutoFocus={(event) => {
                        // Back to the word, not to the button.
                        event.preventDefault();
                        document
                            .querySelector<HTMLElement>('[data-active]')
                            ?.focus();
                    }}
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('blankTitle', { count: blanks.length })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('blankText')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('blankCancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => onSend({ typed, revealed })}
                        >
                            {t('finish')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

function Result({
    sentence: { index, words, translation },
    saved,
    earlier,
    autoFocus,
    onRedo,
    onNext,
    list,
}: {
    sentence: OpenSentence;
    saved?: Saved;
    /** The result of an earlier visit, which does not say which words were right. */
    earlier: ClipDetail['sentences'][number]['dictation'];
    autoFocus: boolean;
    onRedo: () => void;
    onNext?: () => void;
    list: string;
}) {
    const t = useTranslations('practice.dictation');
    const onward = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
    const [grab] = useState(autoFocus);
    useEffect(() => {
        if (grab) onward.current?.focus();
    }, [grab]);
    useKeys((event) => {
        if (isPlain(event, 'r')) return onRedo;
        // Enter on something else that can be pressed presses that.
        if (isPlain(event, 'enter') && !within(event, 'a, button'))
            return () => onward.current?.click();
    });
    const score = saved?.result.score ?? earlier!.lastScore;
    const best = saved?.result.bestScore ?? earlier!.bestScore;
    return (
        <>
            <SentenceTitle index={index} count={words.length}>
                <p role="status" className="ml-auto flex flex-wrap gap-2">
                    <span
                        className={cn(
                            'rounded-full px-3 py-1 text-sm font-extrabold tabular-nums',
                            scoreLook(score),
                        )}
                    >
                        {saved
                            ? t('score', {
                                  correct: saved.result.correctWords,
                                  total: saved.result.scoredWords,
                              })
                            : t('last', { score })}
                    </span>
                    {best > score && (
                        <span className="bg-muted rounded-full px-3 py-1 text-sm font-extrabold tabular-nums">
                            {t('best', { score: best })}
                        </span>
                    )}
                </p>
            </SentenceTitle>
            <ul className="flex flex-wrap gap-2">
                {words.map(({ text, ipa }, i) => {
                    const status = saved?.result.words[i];
                    return (
                        <li key={i}>
                            <WordTile status={status}>
                                {status && (
                                    <span className="sr-only">
                                        {t(status)}:{' '}
                                    </span>
                                )}
                                <span lang="en">{text}</span>
                                {ipa && (
                                    <span
                                        lang="en-fonipa"
                                        className="text-muted-foreground text-sm font-semibold"
                                    >
                                        /{ipa}/
                                    </span>
                                )}
                                {status === 'WRONG' && (
                                    <span className="text-sm">
                                        <span className="sr-only">
                                            {t('youTyped')}{' '}
                                        </span>
                                        {saved!.typed[i] ? (
                                            <del lang="en">
                                                {saved!.typed[i]}
                                            </del>
                                        ) : (
                                            t('empty')
                                        )}
                                    </span>
                                )}
                            </WordTile>
                        </li>
                    );
                })}
            </ul>
            {translation && (
                <p lang="vi" className="text-muted-foreground font-semibold">
                    {translation}
                </p>
            )}
            <div className="flex flex-wrap justify-end gap-3">
                <Button
                    variant="outline"
                    aria-keyshortcuts="R"
                    onClick={onRedo}
                >
                    {t('redo')}
                    <ButtonKey>R</ButtonKey>
                </Button>
                {onNext ? (
                    <Button
                        ref={onward}
                        aria-keyshortcuts="Enter"
                        onClick={onNext}
                    >
                        {t('next')}
                        <ButtonKey>Enter</ButtonKey>
                    </Button>
                ) : (
                    <Button asChild>
                        <Link
                            ref={onward}
                            href={list}
                            aria-keyshortcuts="Enter"
                        >
                            {t('others')}
                            <ButtonKey>Enter</ButtonKey>
                        </Link>
                    </Button>
                )}
            </div>
        </>
    );
}

function SentenceList({
    rows,
    hint,
    notDone,
    format,
    index,
    disabled,
    onOpen,
}: {
    hint: string;
    notDone: string;
    format: (score: number) => ReactNode;
    rows: { wordCount: number; text: string | null; score?: number }[];
    index: number;
    disabled: boolean;
    onOpen: (index: number) => void;
}) {
    const t = useTranslations('practice.dictation');
    const box = useRef<HTMLOListElement>(null);
    useEffect(() => {
        // Only the list scrolls, never the page.
        const row = box.current!.children[index] as HTMLElement;
        box.current!.scrollTop = row.offsetTop - 80;
    }, [index]);
    return (
        <Card className="gap-3 px-3 py-5 lg:sticky lg:top-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-3">
                <h2 className="text-lg">{t('listTitle')}</h2>
                <p className="text-muted-foreground text-sm font-semibold">
                    {hint}
                </p>
            </div>
            <ol
                ref={box}
                className="relative grid gap-1 lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto"
            >
                {rows.map(({ wordCount, text, score }, i) => (
                    <li key={i}>
                        <button
                            type="button"
                            aria-current={i === index || undefined}
                            disabled={disabled}
                            onClick={() => onOpen(i)}
                            className="hover:bg-accent aria-current:bg-brand-soft focus-visible:ring-ring grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-2 rounded-2xl px-3 py-2.5 text-left font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset"
                        >
                            <span className="text-muted-foreground font-bold tabular-nums">
                                {i + 1}
                            </span>
                            {text ? (
                                <span lang="en" className="break-words">
                                    {text}
                                </span>
                            ) : (
                                <span className="text-muted-foreground">
                                    <span className="sr-only">
                                        {t('words', { count: wordCount })},{' '}
                                        {notDone}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="break-words"
                                    >
                                        {Array(wordCount).fill('•••').join(' ')}
                                    </span>
                                </span>
                            )}
                            {score !== undefined && (
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 text-sm leading-6 font-extrabold tabular-nums',
                                        scoreLook(score),
                                    )}
                                >
                                    {format(score)}
                                </span>
                            )}
                        </button>
                    </li>
                ))}
            </ol>
        </Card>
    );
}
