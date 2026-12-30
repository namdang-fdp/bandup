import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import {
    ChevronDown,
    ChevronUp,
    Pause,
    Play,
    Trash2,
} from '~/components/icons';
import { Loading } from '~/components/load';
import { Panel } from '~/components/panel';
import { ProgressBar } from '~/components/progress-bar';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { usePartName } from '~/lib/use-part-name';
import { colors, radius, space, touch } from '~/theme';
import type { Answer, Grading, Session } from './api';
import { isOpen, openRoom, useDeleteRecordings, useGradeAgain } from './hooks';

/** One session after it is over: the score, why, and every answer. */
export function Result({ session }: { session: Session }) {
    const { grading } = session;
    const done = grading?.status === 'SUCCEEDED' && grading.feedback !== null;
    return (
        <>
            <State session={session} />
            {done && <Scores session={session} grading={grading} />}
            <Answers session={session} />
            <Recordings session={session} />
        </>
    );
}

/** Why there is no score yet, or none at all. */
function State({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const message = useErrorMessage();
    const again = useGradeAgain(session.id);
    const { grading, status } = session;
    if (isOpen(session))
        return (
            <Panel>
                <Text variant="h3">{t('openTitle')}</Text>
                <Button onPress={() => openRoom(session.id)}>
                    {t('open')}
                </Button>
            </Panel>
        );
    const said =
        status === 'FAILED'
            ? 'broken'
            : !grading
              ? 'silent'
              : grading.status === 'QUEUED'
                ? 'grading'
                : grading.status === 'FAILED'
                  ? 'failed'
                  : null;
    if (!said) return null;
    return (
        <Panel accessibilityLiveRegion="polite">
            {said === 'grading' && <Loading />}
            <Text variant="h3">{t(`${said}Title`)}</Text>
            <Text color="mutedForeground">{t(`${said}Text`)}</Text>
            {said === 'failed' && (
                <>
                    <FormError>
                        {again.error ? message(again.error) : undefined}
                    </FormError>
                    <Button
                        busy={again.isPending}
                        onPress={() => again.mutate()}
                    >
                        {t('gradeAgain')}
                    </Button>
                </>
            )}
        </Panel>
    );
}

function Scores({ session, grading }: { session: Session; grading: Grading }) {
    const t = useTranslations('speaking.result');
    const { score, maxScore, criteria, feedback } = grading;
    const few = (session.measures?.words ?? 0) < 30;
    return (
        <Panel>
            <View accessible style={styles.score}>
                <Text variant="h1" color="skillSpeaking">
                    {`${score?.toFixed(1)}/${maxScore}`}
                </Text>
                <Text variant="caption" color="mutedForeground">
                    {t('estimate')}
                </Text>
            </View>
            <Text variant="lead">{feedback!.summary}</Text>
            {(few || !session.complete) && (
                <Text color="mutedForeground">
                    {[
                        few && t('fewWords'),
                        !session.complete && t('incomplete'),
                    ]
                        .filter(Boolean)
                        .join(' ')}
                </Text>
            )}
            {criteria.map(({ code, score, comment }) => (
                <View key={code} style={styles.criterion}>
                    <View style={styles.line}>
                        <Text variant="strong" style={styles.grow}>
                            {t(`criterion.${code}`)}
                        </Text>
                        <Text variant="strong">{score.toFixed(1)}</Text>
                    </View>
                    <ProgressBar share={score / maxScore} />
                    <Text color="mutedForeground">{comment}</Text>
                </View>
            ))}
        </Panel>
    );
}

function Answers({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const message = useErrorMessage();
    const partName = usePartName();
    const again = useGradeAgain(session.id);
    const { answers, grading } = session;
    const [open, setOpen] = useState<number | null>();
    if (!answers.length) return null;
    const first = grading?.weakestTurn ?? answers[0].turn;
    const shown = open === undefined ? first : open;
    return (
        <>
            <Text variant="h3">{t('tab.answers')}</Text>
            {grading?.answers === 'QUEUED' && (
                <Text color="mutedForeground" accessibilityLiveRegion="polite">
                    {t('answers.working')}
                </Text>
            )}
            {grading?.answers === 'FAILED' && (
                <Panel>
                    <Text variant="strong">{t('answers.missing')}</Text>
                    <FormError>
                        {again.error ? message(again.error) : undefined}
                    </FormError>
                    <Button
                        variant="secondary"
                        busy={again.isPending}
                        onPress={() => again.mutate()}
                    >
                        {t('answers.ask')}
                    </Button>
                </Panel>
            )}
            {answers.map((answer) => {
                const on = answer.turn === shown;
                const Icon = on ? ChevronUp : ChevronDown;
                return (
                    <Panel key={answer.turn} style={styles.answer}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ expanded: on }}
                            onPress={() => setOpen(on ? null : answer.turn)}
                            style={styles.question}
                        >
                            <View style={styles.grow}>
                                <Text variant="caption" color="mutedForeground">
                                    {[
                                        partName(answer.partCode),
                                        answer.turn === grading?.weakestTurn &&
                                            t('answers.first'),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </Text>
                                <Text variant="strong">{answer.question}</Text>
                            </View>
                            <Icon size={22} color={colors.mutedForeground} />
                        </Pressable>
                        {on && <Open answer={answer} />}
                    </Panel>
                );
            })}
        </>
    );
}

/** One answer: what was said, how to say it better, and why. */
function Open({ answer }: { answer: Answer }) {
    const t = useTranslations('speaking.result');
    const { phrases, recordingUrl, feedback } = answer;
    return (
        <>
            <Text variant="lead">
                {phrases === null
                    ? t('unheard')
                    : phrases.length
                      ? phrases.map(({ text }) => text).join(' ')
                      : t('silence')}
            </Text>
            {recordingUrl && <Recording url={recordingUrl} />}
            {feedback?.corrections.map(
                ({ quote, replacement, explanation }, i) => (
                    <View key={i} style={styles.correction}>
                        <Text accessibilityLabel={`${t('was')}: ${quote}`}>
                            <Text style={styles.was}>{quote}</Text>
                        </Text>
                        <Text
                            variant="strong"
                            color="success"
                            accessibilityLabel={`${t('better')}: ${replacement}`}
                        >
                            {replacement}
                        </Text>
                        <Text color="mutedForeground">{explanation}</Text>
                    </View>
                ),
            )}
            {!!feedback?.next.length && (
                <View style={styles.criterion}>
                    <Text variant="strong">
                        {t(
                            phrases?.length === 0
                                ? 'answers.start'
                                : 'answers.next',
                        )}
                    </Text>
                    {feedback.next.map((item) => (
                        <Text key={item}>{`•  ${item}`}</Text>
                    ))}
                </View>
            )}
            {!!feedback?.better && (
                <View style={styles.better}>
                    <Text variant="strong">{t('answers.better')}</Text>
                    <Text variant="lead">{feedback.better}</Text>
                </View>
            )}
        </>
    );
}

function Recording({ url }: { url: string }) {
    const t = useTranslations('speaking.result');
    const player = useAudioPlayer(url);
    const { playing, didJustFinish } = useAudioPlayerStatus(player);
    return (
        <Button
            variant="plain"
            icon={playing ? Pause : Play}
            onPress={() => {
                if (playing) return player.pause();
                if (didJustFinish || player.currentTime >= player.duration)
                    void player.seekTo(0);
                player.play();
            }}
            testID="play-answer"
        >
            {t(playing ? 'pauseClip' : 'listen')}
        </Button>
    );
}

function Recordings({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const content = useTranslations('content');
    const format = useFormatter();
    const message = useErrorMessage();
    const remove = useDeleteRecordings(session.id);
    const until = session.answers.find(
        ({ recordingExpiresAt }) => recordingExpiresAt,
    )?.recordingExpiresAt;
    if (!until) return null;
    return (
        <View style={styles.criterion}>
            <Text variant="caption" color="mutedForeground">
                {t('kept', {
                    date: format.dateTime(new Date(until), {
                        dateStyle: 'short',
                    }),
                })}
            </Text>
            <FormError>
                {remove.error ? message(remove.error) : undefined}
            </FormError>
            <Button
                variant="link"
                icon={Trash2}
                busy={remove.isPending}
                onPress={() =>
                    Alert.alert(t('deleteTitle'), t('deleteText'), [
                        { text: content('cancel'), style: 'cancel' },
                        {
                            text: t('delete'),
                            style: 'destructive',
                            onPress: () => remove.mutate(),
                        },
                    ])
                }
            >
                {t('delete')}
            </Button>
        </View>
    );
}

const styles = StyleSheet.create({
    score: { alignItems: 'center' },
    criterion: { gap: space(1.5) },
    line: { flexDirection: 'row', gap: space(3) },
    grow: { flex: 1 },
    answer: { paddingVertical: space(3) },
    question: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch,
    },
    correction: {
        gap: space(1),
        padding: space(3),
        borderRadius: radius.md,
        backgroundColor: colors.muted,
    },
    was: { textDecorationLine: 'line-through' },
    better: {
        gap: space(1),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.successSoft,
    },
});
