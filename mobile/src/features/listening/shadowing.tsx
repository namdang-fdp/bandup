import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';
import { ApiError } from '../../../../frontend/src/lib/api/errors';
import {
    markWords,
    soundToFix,
    type Mark,
} from '../../../../frontend/src/features/practice/utils/speech';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import {
    AudioLines,
    Check,
    Mic,
    Minus,
    Pause,
    Play,
    Replace,
    Square,
    TriangleAlert,
    X,
} from '~/components/icons';
import { ProgressBar } from '~/components/progress-bar';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, radius, space } from '~/theme';
import type { ClipDetail, OpenSentence, SpokenSentence } from './api';
import type { Takes } from './hooks';
import { Pill } from './pill';
import { barsOf } from './recording';
import { spanOf } from './span';
import { Tile, type Look } from './tile';
import { useSentencePlayer, type SentencePlayer } from './use-sentence-player';

const looks: Record<Mark, Look> = {
    GOOD: { ground: 'successSoft', text: 'success', icon: Check },
    FAIR: { ground: 'warningSoft', text: 'warning', icon: TriangleAlert },
    MISPRONOUNCED: { ground: 'destructiveSoft', text: 'destructive', icon: X },
    REPLACED: { ground: 'destructiveSoft', text: 'destructive', icon: Replace },
    OMITTED: { ground: 'background', text: 'mutedForeground', icon: Minus },
};
/** A recording that is one sentence. */
const whole = [{ startMs: null, endMs: null }];
const unsaid: Look = { ground: 'muted', text: 'foreground' };

/** One sentence to repeat: say it, see which words were off, and hear both versions. */
export function Shadowing({
    sentence: { index, words, translation },
    earlier,
    takes: { takes, recorder, off, limitedUntil },
    model,
}: {
    sentence: OpenSentence;
    /** The scores of earlier visits. */
    earlier: ClipDetail['sentences'][number]['shadowing'];
    takes: Takes;
    /** Missing when only the whole recording can be played. */
    model?: SentencePlayer;
}) {
    const t = useTranslations('practice.shadowing');
    const app = useTranslations('app.listening');
    const format = useFormatter();
    const message = useErrorMessage();
    const { phase, levels, problem } = recorder;
    const idle = phase === 'idle';
    const take = takes[index];
    const result = take?.result?.heard ? take.result : undefined;
    const { marked, extra } = markWords(result?.words ?? []);
    const fix = result && soundToFix(result);
    const mine = useSentencePlayer({
        url: take?.url ?? null,
        sentences: whole,
        index: 0,
        // As it was said, whatever the speed of the model.
        startRate: 1,
    });
    /** One of the two at a time. */
    const play = (which: SentencePlayer, start: () => void) => {
        (which === mine ? model : mine)?.stop();
        start();
    };
    const playWord = (at: number) =>
        play(mine, () => mine.play(spanOf(marked, at)));

    let note: string | undefined;
    if (off) note = t('off');
    else if (limitedUntil)
        note = t('limited', {
            time: format.dateTime(limitedUntil, {
                hour: '2-digit',
                minute: '2-digit',
            }),
        });
    else if (take?.result && !result) note = t('unheard');
    else if (take && !take.voice && !take.result && !take.scoring)
        note = t('silent');

    let error: string | undefined;
    if (problem === 'failed') error = t('mic.failed');
    else if (problem) error = app(problem);
    else if (take?.error)
        error =
            take.error instanceof ApiError && take.error.code === 'SPEECH_BUSY'
                ? t('busy')
                : message(take.error);

    return (
        <>
            {earlier && !result && (
                <View style={styles.line}>
                    <Pill score={earlier.lastScore}>
                        {t('last', { score: earlier.lastScore })}
                    </Pill>
                    {earlier.bestScore > earlier.lastScore && (
                        <Pill>{t('best', { score: earlier.bestScore })}</Pill>
                    )}
                </View>
            )}
            <View style={styles.words}>
                {words.map(({ text, ipa }, i) => {
                    const spoken = marked[i];
                    const look = spoken ? looks[spoken.mark] : unsaid;
                    const audible = !!spoken && spoken.startMs !== null;
                    return (
                        <Pressable
                            key={i}
                            accessibilityRole={audible ? 'button' : 'text'}
                            accessibilityLabel={[
                                text,
                                spoken && t(`marks.${spoken.mark}`),
                                spoken?.instead &&
                                    `${t('instead')} ${spoken.instead}`,
                            ]
                                .filter(Boolean)
                                .join(', ')}
                            accessibilityHint={
                                audible ? t('playWord') : undefined
                            }
                            disabled={!audible || !idle}
                            onPress={() => playWord(i)}
                        >
                            <Tile
                                look={look}
                                style={
                                    spoken?.mark === 'OMITTED' && styles.left
                                }
                            >
                                <Text variant="lead" color={look.text}>
                                    {text}
                                </Text>
                                {!!ipa && (
                                    <Text
                                        variant="caption"
                                        color="mutedForeground"
                                    >
                                        /{ipa}/
                                    </Text>
                                )}
                                {!!spoken?.instead && (
                                    <Text variant="caption" color={look.text}>
                                        {t('instead')} {spoken.instead}
                                    </Text>
                                )}
                            </Tile>
                        </Pressable>
                    );
                })}
            </View>
            {extra.length > 0 && (
                <Text variant="caption" color="mutedForeground">
                    {t('extra')} {extra.map((word) => word.text).join(', ')}
                </Text>
            )}
            {!!translation && (
                <Text color="mutedForeground">{translation}</Text>
            )}
            {idle && fix && (
                <View style={styles.fix}>
                    <Text>
                        <Text variant="h3">
                            {words[fix.wordIndex].text.replace(/\p{P}+$/u, '')}
                        </Text>
                        {'  '}
                        {fix.heard && (
                            <>
                                {t('youSaid')}{' '}
                                <Text variant="strong" color="destructive">
                                    /{fix.heard}/
                                </Text>
                                ,{' '}
                            </>
                        )}
                        {t('shouldBe')}{' '}
                        <Text variant="strong" color="success">
                            /{fix.ipa}/
                        </Text>
                    </Text>
                    <Text>{t(`tips.${fix.tip}`)}</Text>
                </View>
            )}
            {phase === 'recording' && (
                <View style={styles.recording} accessibilityLiveRegion="polite">
                    <Text variant="strong">{t('listening')}</Text>
                    {/* Runs to the left, like a tape. */}
                    <Bars
                        levels={[
                            ...Array<number>(barCount).fill(0),
                            ...levels,
                        ].slice(-barCount)}
                    />
                </View>
            )}
            {idle && take && (
                <View style={styles.sounds}>
                    {model && (
                        <Button
                            variant="plain"
                            icon={model.playing ? Pause : Play}
                            onPress={() =>
                                model.playing
                                    ? model.stop()
                                    : play(model, () => model.play())
                            }
                            style={styles.sound}
                        >
                            {t('model')}
                        </Button>
                    )}
                    <Button
                        variant="plain"
                        icon={mine.playing ? Pause : Play}
                        onPress={() =>
                            mine.playing
                                ? mine.stop()
                                : play(mine, () => mine.play())
                        }
                        style={styles.sound}
                        testID="play-mine"
                    >
                        {t('mine')}
                    </Button>
                </View>
            )}
            {idle && take && <Bars levels={take.levels} />}
            {idle && result && <Scores result={result} />}
            {idle && !!note && (
                <Text style={styles.note} accessibilityLiveRegion="polite">
                    {note}
                </Text>
            )}
            {idle && !!error && (
                <FormError
                    action={
                        problem === 'blocked' && (
                            <Button
                                variant="link"
                                onPress={() => void Linking.openSettings()}
                            >
                                {app('openSettings')}
                            </Button>
                        )
                    }
                >
                    {error}
                </FormError>
            )}
            {idle && !take && !error && (
                <Text color="mutedForeground" center>
                    {t('hint')}
                </Text>
            )}
        </>
    );
}

/** The microphone, always at the same place. */
export function Speak({
    sentence: { index, text },
    takes: { takes, recorder, off, limitedUntil, record, score },
    onStart,
}: {
    sentence: OpenSentence;
    takes: Takes;
    /** The microphone would hear what is playing. */
    onStart: () => void;
}) {
    const t = useTranslations('practice.shadowing');
    const { phase } = recorder;
    const take = takes[index];
    return (
        <>
            {phase === 'idle' &&
                take &&
                !take.result &&
                !take.scoring &&
                !off &&
                !limitedUntil && (
                    <Button
                        variant="secondary"
                        icon={AudioLines}
                        onPress={() => void score(index, take)}
                        testID="score"
                    >
                        {t('score')}
                    </Button>
                )}
            <Button
                icon={phase === 'recording' ? Square : Mic}
                busy={phase === 'asking' || take?.scoring}
                onPress={() => {
                    if (phase === 'recording') return recorder.stop();
                    onStart();
                    record(index, text);
                }}
                testID="speak"
            >
                {phase === 'asking'
                    ? t('asking')
                    : phase === 'recording'
                      ? t('stop')
                      : take?.scoring
                        ? t('scoring')
                        : t(take ? 'again' : 'speak')}
            </Button>
        </>
    );
}

const barCount = 40;

const Bars = ({ levels }: { levels: number[] }) => (
    <View style={styles.bars} importantForAccessibility="no-hide-descendants">
        {barsOf(levels, barCount).map((share, i) => (
            <View
                key={i}
                style={[styles.bar, { height: Math.max(3, share * 40) }]}
            />
        ))}
    </View>
);

const parts = ['accuracy', 'fluency', 'prosody', 'completeness'] as const;

function Scores({ result }: { result: SpokenSentence }) {
    const t = useTranslations('practice.shadowing');
    const score = result.score!;
    const best = result.bestScore!;
    return (
        <View style={styles.scores} testID="scores">
            <View style={styles.line} accessibilityLiveRegion="polite">
                <Pill score={score}>{t('scored', { score })}</Pill>
                {best > score && <Pill>{t('best', { score: best })}</Pill>}
            </View>
            {parts.map((part) => {
                const value = result[part];
                return (
                    value !== null && (
                        <View key={part} accessible style={styles.part}>
                            <View style={styles.partHead}>
                                <Text>{t(part)}</Text>
                                <Text variant="strong">{value}</Text>
                            </View>
                            <ProgressBar share={value / 100} />
                        </View>
                    )
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    line: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
    words: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
    left: {
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: colors.mutedForeground,
    },
    fix: {
        gap: space(2),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.destructiveSoft,
    },
    recording: { gap: space(3), alignItems: 'center' },
    sounds: { flexDirection: 'row', gap: space(3) },
    sound: { flex: 1 },
    bars: {
        height: 40,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
    },
    bar: { width: 4, borderRadius: 2, backgroundColor: colors.primary },
    scores: { gap: space(3) },
    part: { gap: space(1) },
    partHead: { flexDirection: 'row', justifyContent: 'space-between' },
    note: {
        padding: space(4),
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: colors.warningSoft,
    },
});
