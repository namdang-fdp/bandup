import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Ticket } from '~/components/icons';
import { Loading } from '~/components/load';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { space } from '~/theme';
import type { Session, Turn } from './api';
import { useSpeakingUses } from './hooks';
import {
    useLeaveQueue,
    useQueueAgain,
    useSecondsLeft,
    type Exit,
    type Place,
} from './queue';
import { clockText } from './use-seconds';

/** In front of the room while every place is taken. */
export function WaitingRoom({
    session,
    place,
}: {
    session: Session;
    place: Place;
}) {
    const t = useTranslations('speaking.queue');
    const message = useErrorMessage();
    const leave = useLeaveQueue();
    const { turn, out, asking, error } = place;
    if (out) return <Out reason={out} session={session} />;
    if (asking) return <Loading />;
    return (
        <Screen style={styles.page}>
            {turn?.state === 'CALLED' ? (
                <Called turn={turn} onEnter={place.enter} />
            ) : turn ? (
                <Waiting turn={turn} place={place} />
            ) : (
                <>
                    <FormError>{error ? message(error) : undefined}</FormError>
                    <Button onPress={() => place.ask(false)} testID="retry">
                        {t('retry')}
                    </Button>
                </>
            )}
            <View style={styles.actions}>
                <FormError>
                    {leave.error ? message(leave.error) : undefined}
                </FormError>
                <Button
                    variant="link"
                    busy={leave.isPending}
                    onPress={() => leave.mutate(session.id)}
                    testID="leave-queue"
                >
                    {t('leave')}
                </Button>
            </View>
        </Screen>
    );
}

function Waiting({ turn, place }: { turn: Turn; place: Place }) {
    const t = useTranslations('speaking.queue');
    const message = useErrorMessage();
    const { planName } = useSpeakingUses();
    const { headStartMinutes, passUsed, passesLeft, missed } = turn;
    // Nobody goes past the head, so the second has nothing to win.
    const passHelps = !passUsed && passesLeft > 0 && turn.place > 2;
    return (
        <>
            <View style={styles.words} accessibilityLiveRegion="polite">
                <Text variant="h1" center>
                    {t('place', { place: turn.place })}
                </Text>
                <Text variant="h3" center>
                    {t('wait', { minutes: turn.minutes })}
                </Text>
                {missed > 0 && (
                    <Text variant="strong" color="destructive" center>
                        {t('missed')}
                    </Text>
                )}
                {headStartMinutes > 0 && (
                    <Text color="mutedForeground" center>
                        {t(passUsed ? 'aheadWithPass' : 'ahead', {
                            plan: planName,
                            minutes: headStartMinutes,
                        })}
                    </Text>
                )}
            </View>
            {passHelps && (
                <Button
                    icon={Ticket}
                    busy={place.busy}
                    onPress={() => place.ask(true)}
                >
                    {t('usePass', { count: passesLeft })}
                </Button>
            )}
            <FormError>
                {place.error ? message(place.error) : undefined}
            </FormError>
            <Text color="mutedForeground" center>
                {t('goOn')}
            </Text>
        </>
    );
}

function Called({ turn, onEnter }: { turn: Turn; onEnter: () => void }) {
    const t = useTranslations('speaking.queue');
    const seconds = useSecondsLeft(turn.calledUntil);
    return (
        <>
            <Text variant="h2" center accessibilityLiveRegion="assertive">
                {t('calledTitle')}
            </Text>
            <Text variant="h1" center accessibilityRole="timer">
                {clockText(seconds)}
            </Text>
            <Button onPress={onEnter} testID="enter-room">
                {t('enter')}
            </Button>
            <Text color="mutedForeground" center>
                {t(turn.missed ? 'lastCall' : 'firstCall')}
            </Text>
        </>
    );
}

function Out({ reason, session }: { reason: Exit; session: Session }) {
    const t = useTranslations('speaking.queue');
    const message = useErrorMessage();
    const again = useQueueAgain();
    return (
        <Screen style={styles.page}>
            <Text variant="h2" center>
                {t('outTitle')}
            </Text>
            <Text variant="lead" center accessibilityRole="alert">
                {t(`out.${reason}`)}
            </Text>
            <FormError>
                {again.error ? message(again.error) : undefined}
            </FormError>
            <View style={styles.actions}>
                {reason !== 'CLOSED' && (
                    <Button
                        busy={again.isPending}
                        onPress={() => again.mutate(session)}
                    >
                        {t('again')}
                    </Button>
                )}
                <Button variant="link" onPress={router.back}>
                    {t('back')}
                </Button>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    page: { justifyContent: 'center' },
    words: { gap: space(2) },
    actions: { gap: space(2) },
});
