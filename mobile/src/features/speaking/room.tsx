import { useKeepAwake } from 'expo-keep-awake';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import {
    Alert,
    Animated,
    Linking,
    ScrollView,
    StyleSheet,
    useAnimatedValue,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import type { Card } from '../../../../frontend/src/features/speaking/room/protocol';
import type {
    Exchange,
    RoomState,
} from '../../../../frontend/src/features/speaking/room/state';
import { Button } from '~/components/button';
import { IconButton } from '~/components/icon-button';
import {
    Captions,
    Lightbulb,
    MessagesSquare,
    Mic,
    MicOff,
    Repeat2,
    X,
} from '~/components/icons';
import { Panel } from '~/components/panel';
import { Text } from '~/components/text';
import { usePartName } from '~/lib/use-part-name';
import { colors, radius, space } from '~/theme';
import type { Session } from './api';
import { Portrait } from './examiner';
import { useRefreshSpeaking } from './hooks';
import { useRoom, type RoomControls } from './use-room';
import { clockText, useSeconds } from './use-seconds';

/** Milliseconds to read the last words before the result opens. */
const pause = 2_500;

const openResult = (id: string) =>
    router.replace({ pathname: '/speaking/[id]', params: { id } });

/** The speaking room: the picture and the voice of the examiner, and whose turn it is. */
export function OpenRoom({
    session,
    onTurnedAway,
    onComeBack,
}: {
    session: Session;
    onTurnedAway: (busy: boolean) => void;
    /** Takes the session back from where it was opened after this. */
    onComeBack: () => void;
}) {
    useKeepAwake();
    const t = useTranslations('speaking.room');
    const partName = usePartName();
    const { top, bottom } = useSafeAreaInsets();
    const room = useRoom(session.id, onTurnedAway);
    const { state, started, trouble } = room;
    const [captions, setCaptions] = useState(true);
    const [talking, setTalking] = useState(false);
    const over = state?.phase === 'ENDED' || trouble === 'gone';
    const closed = over || trouble === 'replaced';
    useLeaving(room, !closed);

    return (
        <View
            style={[
                styles.page,
                {
                    paddingTop: top + space(2),
                    paddingBottom: bottom + space(3),
                },
            ]}
        >
            <View style={styles.bar}>
                <IconButton
                    icon={X}
                    label={t('leave')}
                    onPress={router.back}
                    testID="exit"
                />
                <Text variant="strong" style={styles.part}>
                    {state?.part && partName(state.part.code)}
                </Text>
                <Clock state={state} />
            </View>
            {closed ? (
                <Finish session={session} room={room} onComeBack={onComeBack} />
            ) : (
                <>
                    <ScrollView contentContainerStyle={styles.middle}>
                        <Portrait
                            url={session.examiner?.portraitUrl}
                            size={state?.part?.card || talking ? 104 : 180}
                        />
                        {started && state?.part?.card && (
                            <TaskCard card={state.part.card} />
                        )}
                        {started && state && talking ? (
                            <Talk talk={state.talk} />
                        ) : (
                            started &&
                            state?.line &&
                            // Without a voice the words are all there is.
                            (captions || state.line.audio === null) && (
                                <Subtitles state={state} />
                            )
                        )}
                        {!started && session.mode === 'EXAM' && (
                            <Text color="mutedForeground" center>
                                {t('readyExam')}
                            </Text>
                        )}
                    </ScrollView>
                    <Troubles room={room} />
                    {started && state ? (
                        <Dock
                            room={room}
                            state={state}
                            captions={captions}
                            onCaptions={setCaptions}
                            talking={talking}
                            onTalking={setTalking}
                        />
                    ) : (
                        <Button
                            icon={Mic}
                            busy={!state}
                            onPress={() => void room.start()}
                            testID="start-room"
                            style={styles.start}
                        >
                            {t('start')}
                        </Button>
                    )}
                </>
            )}
        </View>
    );
}

/** Asks before leaving. The room says when it is over, and then the result opens. */
function useLeaving(room: RoomControls, open: boolean) {
    const t = useTranslations('speaking.room');
    const navigation = useNavigation();
    usePreventRemove(open, ({ data }) =>
        Alert.alert(
            t('leaveTitle'),
            t(room.started ? 'leaveText' : 'leaveEarly'),
            [
                { text: t('stay'), style: 'cancel' },
                {
                    text: t('leaveNow'),
                    style: 'destructive',
                    onPress: () => {
                        // Also before the start: the room is free for the next session at once.
                        const told = room.leave();
                        if (!room.started || !told)
                            navigation.dispatch(data.action);
                    },
                },
            ],
        ),
    );
}

function Clock({ state }: { state: RoomState | null }) {
    const t = useTranslations('speaking.room');
    // An exam counts its parts, practice only the whole session.
    const seconds = useSeconds(state?.ends.part ?? state?.ends.session ?? null);
    if (seconds === null || state?.phase === 'ENDED') return null;
    return (
        <Text
            variant="h3"
            color={seconds <= 30 ? 'destructive' : 'foreground'}
            accessibilityRole="timer"
            accessibilityLabel={`${t(state?.ends.part ? 'partLeft' : 'sessionLeft')} ${clockText(seconds)}`}
            style={styles.clock}
        >
            {clockText(seconds)}
        </Text>
    );
}

/** What the learner has to talk about. */
function TaskCard({ card }: { card: Card }) {
    const t = useTranslations('speaking.room');
    const known = ['Situation', 'Topic', 'Your topic'].includes(card.title);
    return (
        <Panel style={styles.wide}>
            <Text variant="caption" color="mutedForeground">
                {known ? t(`cardTitle.${card.title as 'Topic'}`) : card.title}
            </Text>
            <Text variant="lead">{card.text}</Text>
            {card.options.map((option, i) => (
                <Text key={option}>{`${i + 1}. ${option}`}</Text>
            ))}
            {card.ideas.map((idea) => (
                <Text key={idea}>{`•  ${idea}`}</Text>
            ))}
        </Panel>
    );
}

/** What the examiner says, and what was understood of the answer. */
function Subtitles({ state }: { state: RoomState }) {
    const t = useTranslations('speaking.room');
    const heard = state.mode === 'PRACTICE' && state.heard;
    return (
        <View style={styles.wide}>
            <Text
                variant="lead"
                center
                accessibilityLabel={`${t('examinerSays')} ${state.line!.text}`}
            >
                {state.line!.text}
            </Text>
            {!!heard && (
                <Text
                    color="mutedForeground"
                    center
                    accessibilityLabel={`${t('youSaid')} ${heard}`}
                >
                    {heard}
                </Text>
            )}
        </View>
    );
}

/** What was said so far, both sides. */
function Talk({ talk }: { talk: Exchange[] }) {
    const t = useTranslations('speaking.room');
    return (
        <View style={styles.wide}>
            {talk.map(({ turn, take, text, heard }) => (
                <View key={`${turn}.${take}`} style={styles.exchange}>
                    <View style={styles.theirs}>
                        <Text
                            accessibilityLabel={`${t('examinerSays')} ${text}`}
                        >
                            {text}
                        </Text>
                    </View>
                    {!!heard && (
                        <View style={styles.mine}>
                            <Text
                                accessibilityLabel={`${t('youSaid')} ${heard}`}
                            >
                                {heard}
                            </Text>
                        </View>
                    )}
                </View>
            ))}
        </View>
    );
}

function Troubles({ room }: { room: RoomControls }) {
    const t = useTranslations('speaking.room');
    const app = useTranslations('app');
    const mic = useTranslations('speaking.mic.problem');
    const { trouble, started, microphone, retryMic } = room;
    const { problem } = microphone;
    return (
        <View style={styles.troubles} accessibilityLiveRegion="polite">
            {trouble === 'lost' && (
                <View style={styles.trouble}>
                    <Text variant="strong">{t('lost')}</Text>
                </View>
            )}
            {problem && (
                <View style={styles.trouble}>
                    <Text variant="strong">
                        {problem === 'interrupted'
                            ? app('speaking.interrupted')
                            : problem === 'failed'
                              ? mic('failed')
                              : app(
                                    problem === 'blocked'
                                        ? 'listening.blocked'
                                        : 'speaking.denied',
                                )}
                    </Text>
                    {problem === 'blocked' ? (
                        <Button
                            variant="link"
                            onPress={() => void Linking.openSettings()}
                        >
                            {app('listening.openSettings')}
                        </Button>
                    ) : (
                        started && (
                            <Button
                                variant="plain"
                                onPress={() => void retryMic()}
                                testID="retry-mic"
                            >
                                {t('retryMic')}
                            </Button>
                        )
                    )}
                </View>
            )}
        </View>
    );
}

/** Everything a learner can do while the session runs. */
function Dock({
    room,
    state,
    captions,
    onCaptions,
    talking,
    onTalking,
}: {
    room: RoomControls;
    state: RoomState;
    captions: boolean;
    onCaptions: (on: boolean) => void;
    talking: boolean;
    onTalking: (on: boolean) => void;
}) {
    const t = useTranslations('speaking.room');
    const { phase, mode, heard } = state;
    const { muted } = room;
    const practice = mode === 'PRACTICE';
    const listening = phase === 'LISTENING';
    const preparing = phase === 'PREPARING';
    return (
        <View style={styles.dock}>
            <Status room={room} state={state} />
            {listening || preparing ? (
                <Button
                    onPress={preparing ? room.begin : room.done}
                    testID="answer-done"
                >
                    {t(
                        preparing
                            ? 'begin'
                            : practice && !heard
                              ? 'pass'
                              : 'done',
                    )}
                </Button>
            ) : (
                // Always there, so that nothing jumps.
                <Button
                    variant="plain"
                    disabled={phase !== 'SAYING'}
                    onPress={room.skip}
                    testID="skip"
                >
                    {t('skip')}
                </Button>
            )}
            <View style={styles.tools}>
                <IconButton
                    icon={muted ? MicOff : Mic}
                    label={t(
                        muted ? 'unmute' : practice ? 'mutePractice' : 'mute',
                    )}
                    onPress={() => room.mute(!muted)}
                />
                <IconButton
                    icon={Repeat2}
                    label={t('repeat')}
                    disabled={!listening}
                    onPress={room.repeat}
                />
                {practice && (
                    <>
                        <IconButton
                            icon={Lightbulb}
                            label={t('explain')}
                            disabled={!listening}
                            onPress={room.explain}
                        />
                        <IconButton
                            icon={MessagesSquare}
                            label={t('talk')}
                            selected={talking}
                            onPress={() => onTalking(!talking)}
                        />
                    </>
                )}
                <IconButton
                    icon={Captions}
                    label={t('captions')}
                    selected={captions}
                    onPress={() => onCaptions(!captions)}
                />
            </View>
        </View>
    );
}

/** Whose turn it is, and how long. */
function Status({ room, state }: { room: RoomControls; state: RoomState }) {
    const t = useTranslations('speaking.room');
    const { phase, ends, held } = state;
    const left = useSeconds(ends.phase);
    const silence = useSeconds(ends.silence);
    const listening = phase === 'LISTENING';
    return (
        <View style={styles.status}>
            {listening && !room.muted && room.microphone.open && (
                <Meter level={room.microphone.level} />
            )}
            <Text variant="h3" center accessibilityLiveRegion="polite">
                {held
                    ? t('held')
                    : listening && room.muted
                      ? t('muted')
                      : t(`phase.${phase}`)}
            </Text>
            {/* Not read out every second. */}
            <Text
                color={silence === null ? 'mutedForeground' : 'warning'}
                center
                importantForAccessibility="no"
            >
                {silence !== null
                    ? t('silence', { seconds: silence })
                    : left !== null
                      ? clockText(left)
                      : ' '}
            </Text>
        </View>
    );
}

/** Moves with the voice of the learner, so that they see that they are heard. */
function Meter({ level }: { level: RoomControls['microphone']['level'] }) {
    const size = useAnimatedValue(0);
    useEffect(() => {
        const timer = setInterval(
            () =>
                Animated.timing(size, {
                    toValue: level.current,
                    duration: 100,
                    useNativeDriver: true,
                }).start(),
            100,
        );
        return () => clearInterval(timer);
    }, [level, size]);
    return (
        <View
            style={styles.meter}
            importantForAccessibility="no-hide-descendants"
        >
            <Animated.View
                style={[
                    styles.level,
                    {
                        transform: [
                            {
                                scaleX: size.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0.04, 1],
                                }),
                            },
                        ],
                    },
                ]}
            />
        </View>
    );
}

function Finish({
    session: { id },
    room: { state, trouble },
    onComeBack,
}: {
    session: Session;
    room: RoomControls;
    onComeBack: () => void;
}) {
    const t = useTranslations('speaking.room');
    const app = useTranslations('app.speaking');
    const refresh = useEffectEvent(useRefreshSpeaking());
    const reason = state?.reason;
    const refunded = reason === 'BUSY' || reason === 'FAILED';
    const replaced = trouble === 'replaced' && !reason;
    const open = !refunded && !replaced;
    useEffect(() => {
        if (!replaced) refresh();
    }, [replaced]);
    useEffect(() => {
        if (!open) return;
        const timer = setTimeout(() => openResult(id), pause);
        return () => clearTimeout(timer);
    }, [open, id]);
    return (
        <View style={styles.finish} accessibilityLiveRegion="polite">
            <Text variant="h2" center>
                {replaced
                    ? app('replaced')
                    : reason
                      ? t(`end.${reason}.title`)
                      : t('goneTitle')}
            </Text>
            <Text variant="lead" color="mutedForeground" center>
                {replaced
                    ? app('replacedText')
                    : reason
                      ? t(`end.${reason}.text`)
                      : t('goneText')}
            </Text>
            <Button
                onPress={() =>
                    replaced
                        ? onComeBack()
                        : refunded
                          ? router.back()
                          : openResult(id)
                }
                testID="room-over"
            >
                {t(replaced ? 'comeBack' : refunded ? 'back' : 'result')}
            </Button>
        </View>
    );
}

const styles = StyleSheet.create({
    page: {
        flex: 1,
        gap: space(3),
        paddingHorizontal: space(5),
        backgroundColor: colors.background,
    },
    bar: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    part: { flex: 1 },
    clock: { fontVariant: ['tabular-nums'] },
    middle: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space(5),
        paddingVertical: space(3),
    },
    wide: { alignSelf: 'stretch', gap: space(3) },
    exchange: { gap: space(2) },
    theirs: {
        alignSelf: 'flex-start',
        maxWidth: '90%',
        padding: space(3),
        borderRadius: radius.md,
        backgroundColor: colors.card,
    },
    mine: {
        alignSelf: 'flex-end',
        maxWidth: '90%',
        padding: space(3),
        borderRadius: radius.md,
        backgroundColor: colors.skillSpeakingSoft,
    },
    troubles: { gap: space(2) },
    trouble: {
        gap: space(2),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.warningSoft,
    },
    start: { minHeight: 56 },
    dock: { gap: space(4) },
    status: { alignItems: 'center', gap: space(1) },
    meter: { alignSelf: 'stretch', height: 6, marginBottom: space(2) },
    level: {
        height: 6,
        borderRadius: radius.full,
        backgroundColor: colors.skillSpeaking,
    },
    tools: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: space(3),
    },
    finish: { flex: 1, justifyContent: 'center', gap: space(4) },
});
