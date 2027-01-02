import { Image } from 'expo-image';
import { router } from 'expo-router';
import { VideoView } from 'expo-video';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FocusFrame } from '~/components/focus-frame';
import { IconButton } from '~/components/icon-button';
import { ListMusic, X } from '~/components/icons';
import { Failure, Loading } from '~/components/load';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, radius, space, touch } from '~/theme';
import type { ClipDetail, OpenSentence } from './api';
import { SentenceControls } from './controls';
import {
    Boxes,
    chosenDifficulty,
    useWriting,
    Written,
    type Draft,
    type Saved,
} from './dictation';
import { useSaveSentence, useSentence, useTakes } from './hooks';
import { Pill } from './pill';
import { Shadowing, Speak } from './shadowing';
import { useSentencePlayer, type SentencePlayer } from './use-sentence-player';
import { WholePlayer } from './whole-player';

export type PracticeMode = 'dictation' | 'shadowing';

/** One clip, written down or repeated sentence by sentence. */
export function Practice({
    clipId,
    mode,
    detail: { clip, mediaUrls, sentences, burnedInCaptions, speechScoring },
    renew,
}: {
    clipId: string;
    mode: PracticeMode;
    detail: ClipDetail;
    renew: () => Promise<unknown>;
}) {
    const speaks = mode === 'shadowing';
    const t = useTranslations('practice.dictation');
    const text = useTranslations(`practice.${mode}`);
    const list = useTranslations('practice.library');
    const message = useErrorMessage();
    const save = useSaveSentence(clipId);
    const takes = useTakes(clipId, speechScoring);
    const { phase, cancel } = takes.recorder;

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
    const [listed, showList] = useState(false);
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

    const { timed } = clip;
    const player = useSentencePlayer({
        url: timed ? mediaUrls[0] : null,
        sentences,
        index,
        renew,
    });
    const busy = save.isPending || phase !== 'idle';
    const setDraft = (value?: Draft) =>
        setDrafts((all) => ({ ...all, [index]: value }));
    function go(next: number) {
        save.reset();
        cancel();
        setWanted(next);
        scroll.current?.scrollTo({ y: 0, animated: false });
        if (timed) player.play(next);
    }
    function send(sentence: OpenSentence, { typed, revealed }: Draft) {
        if (save.isPending) return;
        save.mutate(
            {
                index,
                sentence: {
                    difficulty: chosenDifficulty(),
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
    // After the last sentence come the ones that were skipped.
    const after =
        index + 1 < total
            ? index + 1
            : firstOpen >= 0 && firstOpen !== index
              ? firstOpen
              : undefined;
    const onward = (
        <Button
            variant={speaks ? 'plain' : 'primary'}
            disabled={busy}
            onPress={() => (after === undefined ? router.back() : go(after))}
            testID="next"
        >
            {t(after === undefined ? 'others' : 'next')}
        </Button>
    );
    const sentence = open.data;

    // What is on the picture would give the words away until they are written.
    const covered =
        burnedInCaptions && !speaks && (editing || (!timed && done < total));

    const frame = (content: React.ReactNode, foot?: React.ReactNode) => (
        <FocusFrame
            scroll={scroll}
            exit={t('back')}
            progress={{ label: text('triedOf', { done, total }), done, total }}
            aside={
                <IconButton
                    icon={ListMusic}
                    label={t('listTitle')}
                    disabled={busy}
                    onPress={() => {
                        player.stop();
                        showList(true);
                    }}
                    testID="sentences"
                />
            }
            foot={foot}
        >
            <View style={styles.title}>
                <Text variant="h2" style={styles.name}>
                    {t('sentence', { number: index + 1 })}
                </Text>
                <Text variant="caption" color="mutedForeground">
                    {t('words', { count: sentences[index].wordCount })}
                </Text>
            </View>
            {clip.mediaKind === 'VIDEO' && timed && (
                <Picture
                    player={player}
                    poster={clip.posterUrl}
                    covered={covered}
                />
            )}
            {timed ? (
                <SentenceControls
                    player={player}
                    disabled={phase !== 'idle'}
                    onPrevious={
                        index > 0 && !busy ? () => go(index - 1) : undefined
                    }
                    onNext={
                        index + 1 < total && !busy
                            ? () => go(index + 1)
                            : undefined
                    }
                />
            ) : (
                mediaUrls.map((url, i) => (
                    <WholePlayer
                        key={i}
                        url={url}
                        label={t('audio', { number: i + 1 })}
                        disabled={phase !== 'idle'}
                        renew={renew}
                    />
                ))
            )}
            {done === total && (
                <Text
                    variant="strong"
                    style={styles.done}
                    accessibilityLiveRegion="polite"
                >
                    {text('allDone')}
                </Text>
            )}
            {content}
            {listed && (
                <Sentences
                    title={clip.title ?? clip.testTitle ?? list('untitled')}
                    index={index}
                    onClose={() => showList(false)}
                    onOpen={(next) => {
                        showList(false);
                        go(next);
                    }}
                    rows={sentences.map((one, i) =>
                        speaks
                            ? {
                                  words: one.wordCount,
                                  text:
                                      takes.takes[i]?.text ??
                                      saved[i]?.text ??
                                      one.text,
                                  score:
                                      takes.takes[i]?.result?.score ??
                                      one.shadowing?.lastScore,
                              }
                            : {
                                  words: one.wordCount,
                                  // It may have a text from speaking alone. Then it is still to be written.
                                  text:
                                      saved[i]?.text ??
                                      (one.dictation ? one.text : null),
                                  score:
                                      saved[i]?.result.score ??
                                      one.dictation?.lastScore,
                              },
                    )}
                    notDone={text('notDone')}
                    format={(score) =>
                        // An estimate is no share of anything.
                        speaks ? String(score) : t('percent', { score })
                    }
                />
            )}
        </FocusFrame>
    );

    if (!sentence)
        return frame(
            open.error && !open.isFetching ? (
                <Failure
                    error={open.error}
                    onRetry={() => void open.refetch()}
                />
            ) : (
                <Loading />
            ),
        );
    if (speaks)
        return frame(
            <Shadowing
                key={index}
                sentence={sentence}
                earlier={sentences[index].shadowing}
                takes={takes}
                model={timed ? player : undefined}
            />,
            <>
                <Speak
                    sentence={sentence}
                    takes={takes}
                    onStart={player.stop}
                />
                {onward}
            </>,
        );
    if (editing)
        return (
            <Writing
                // The boxes of another sentence start afresh.
                key={index}
                sentence={sentence}
                draft={draft}
                onDraft={setDraft}
                busy={save.isPending}
                error={save.error ? message(save.error) : undefined}
                onCancel={
                    isWritten(index)
                        ? () => {
                              save.reset();
                              setDraft(undefined);
                          }
                        : undefined
                }
                onSend={(one) => send(sentence, one)}
                frame={frame}
            />
        );
    return frame(
        <Written
            key={index}
            sentence={sentence}
            saved={saved[index]}
            earlier={sentences[index].dictation}
        />,
        <>
            {onward}
            <Button
                variant="link"
                onPress={() => {
                    setDraft({
                        typed: sentence.words.map(() => ''),
                        revealed: [],
                    });
                    if (timed) player.play();
                }}
            >
                {t('redo')}
            </Button>
        </>,
    );
}

function Writing({
    error,
    onCancel,
    frame,
    ...options
}: Parameters<typeof useWriting>[0] & {
    error?: string;
    /** Back to the result there already is. */
    onCancel?: () => void;
    frame: (content: React.ReactNode, foot: React.ReactNode) => React.ReactNode;
}) {
    const t = useTranslations('practice.dictation');
    const content = useTranslations('content');
    const writing = useWriting(options);
    return frame(
        <Boxes writing={writing} error={error} />,
        <>
            <Button
                busy={options.busy}
                onPress={writing.finish}
                testID="finish"
            >
                {t('finish')}
            </Button>
            {onCancel && (
                <Button variant="link" onPress={onCancel}>
                    {content('cancel')}
                </Button>
            )}
        </>,
    );
}

/** The film of a lesson. Its captions stay hidden while they would give the words away. */
function Picture({
    player: { player, playing },
    poster,
    covered,
}: {
    player: SentencePlayer;
    poster: string | null;
    covered: boolean;
}) {
    const t = useTranslations('practice.player');
    const [begun, begin] = useState(false);
    if (playing && !begun) begin(true);
    return (
        <View style={styles.picture}>
            <VideoView
                player={player}
                nativeControls={false}
                contentFit="contain"
                surfaceType="textureView"
                style={StyleSheet.absoluteFill}
            />
            {!begun && !!poster && (
                <Image
                    source={poster}
                    contentFit="cover"
                    style={StyleSheet.absoluteFill}
                />
            )}
            {covered && (
                <View style={styles.cover}>
                    <Text variant="caption" color="primaryForeground" center>
                        {t('covered')}
                    </Text>
                </View>
            )}
        </View>
    );
}

/** Every sentence of the clip, to go to one of them. */
function Sentences({
    title,
    rows,
    index,
    notDone,
    format,
    onOpen,
    onClose,
}: {
    title: string;
    rows: { words: number; text: string | null; score?: number | null }[];
    index: number;
    notDone: string;
    format: (score: number) => string;
    onOpen: (index: number) => void;
    onClose: () => void;
}) {
    const t = useTranslations('practice.dictation');
    const list = useTranslations('practice.library');
    const { top, bottom } = useSafeAreaInsets();
    return (
        <Modal
            animationType="slide"
            onRequestClose={onClose}
            navigationBarTranslucent
            statusBarTranslucent
        >
            <View style={[styles.sheet, { paddingTop: top + space(2) }]}>
                <View style={styles.sheetHead}>
                    <Text variant="h2" style={styles.name}>
                        {title}
                    </Text>
                    <IconButton
                        icon={X}
                        label={list('close')}
                        onPress={onClose}
                    />
                </View>
                <ScrollView
                    contentContainerStyle={{ paddingBottom: bottom + space(6) }}
                >
                    {rows.map(({ words, text, score }, i) => (
                        <Pressable
                            key={i}
                            accessibilityRole="button"
                            accessibilityState={{ selected: i === index }}
                            accessibilityLabel={[
                                t('sentence', { number: i + 1 }),
                                text ??
                                    `${t('words', { count: words })}, ${notDone}`,
                                typeof score === 'number' && format(score),
                            ]
                                .filter(Boolean)
                                .join(', ')}
                            onPress={() => onOpen(i)}
                            style={[styles.row, i === index && styles.current]}
                        >
                            <Text variant="strong" color="mutedForeground">
                                {i + 1}
                            </Text>
                            <Text
                                color={text ? 'foreground' : 'mutedForeground'}
                                style={styles.name}
                            >
                                {text ?? Array(words).fill('•••').join(' ')}
                            </Text>
                            {typeof score === 'number' && (
                                <Pill score={score}>{format(score)}</Pill>
                            )}
                        </Pressable>
                    ))}
                </ScrollView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    title: { flexDirection: 'row', alignItems: 'baseline', gap: space(3) },
    name: { flex: 1 },
    done: {
        padding: space(4),
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: colors.successSoft,
    },
    picture: {
        aspectRatio: 16 / 9,
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: colors.foreground,
    },
    cover: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: '30%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.foreground,
    },
    sheet: { flex: 1, backgroundColor: colors.background },
    sheetHead: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        paddingHorizontal: space(5),
        paddingBottom: space(3),
    },
    row: {
        flexDirection: 'row',
        gap: space(3),
        minHeight: touch,
        alignItems: 'center',
        paddingHorizontal: space(5),
        paddingVertical: space(3),
    },
    current: { backgroundColor: colors.brandSoft },
});
