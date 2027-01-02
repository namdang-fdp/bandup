import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Failure, Load } from '~/components/load';
import {
    useLocaleSync,
    useProfile,
    useSession,
} from '~/features/identity/hooks';
import { useQueueLive } from '~/features/speaking/queue';
import { AnswerQueueProvider } from '~/features/vocabulary/queue-provider';
import { colors, type } from '~/theme';

/** A mistake in one page must not close the app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
    useEffect(() => console.error(error), [error]);
    return (
        <View style={styles.app}>
            <Failure error={error} onRetry={() => void retry()} />
        </View>
    );
}

/** Everything behind the sign-in. The answers of this learner wait here for the network. */
export default function AppLayout() {
    const t = useTranslations();
    useLocaleSync(useProfile().data?.uiLocale);
    return (
        <View style={styles.app}>
            <Load query={useSession()}>
                {({ id }) => (
                    <AnswerQueueProvider key={id} userId={id}>
                        <SpeakingQueue />
                        <Stack
                            screenOptions={{
                                title: '',
                                headerShadowVisible: false,
                                headerBackButtonDisplayMode: 'minimal',
                                headerTintColor: colors.foreground,
                                headerTitleStyle: {
                                    fontFamily: type.h2.fontFamily,
                                    fontSize: 20,
                                },
                                headerStyle: {
                                    backgroundColor: colors.background,
                                },
                                contentStyle: {
                                    backgroundColor: colors.background,
                                },
                            }}
                        >
                            <Stack.Screen
                                name="(tabs)"
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name="deck/new"
                                options={{
                                    title: t('vocabulary.deckForm.newTitle'),
                                }}
                            />
                            <Stack.Screen
                                name="deck/[id]/edit"
                                options={{
                                    title: t('vocabulary.deckForm.editTitle'),
                                }}
                            />
                            <Stack.Screen
                                name="deck/[id]/card/new"
                                options={{ title: t('vocabulary.add.title') }}
                            />
                            <Stack.Screen
                                name="deck/[id]/card/[card]"
                                options={{ title: t('vocabulary.card.title') }}
                            />
                            <Stack.Screen
                                name="deck/[id]/[mode]"
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name="review/[direction]"
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name="clip/[id]/[mode]"
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name="speaking/index"
                                options={{ title: t('speaking.title') }}
                            />
                            <Stack.Screen
                                name="speaking/[id]/room"
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name="speaking/[id]/index"
                                options={{ title: t('speaking.result.title') }}
                            />
                            <Stack.Screen
                                name="attempt/[id]/index"
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name="attempt/[id]/review"
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name="attempt/[id]/result"
                                options={{ title: t('practice.result.title') }}
                            />
                            <Stack.Screen
                                name="attempts"
                                options={{ title: t('app.tests.history') }}
                            />
                            <Stack.Screen
                                name="me/profile"
                                options={{
                                    title: t('identity.personalDetails'),
                                }}
                            />
                            <Stack.Screen
                                name="me/goal"
                                options={{ title: t('identity.studyGoal') }}
                            />
                            <Stack.Screen
                                name="me/habit"
                                options={{ title: t('engagement.title') }}
                            />
                            <Stack.Screen
                                name="me/progress"
                                options={{
                                    title: t('analytics.progress.title'),
                                }}
                            />
                            <Stack.Screen
                                name="me/achievements"
                                options={{ title: t('achievements.title') }}
                            />
                        </Stack>
                    </AnswerQueueProvider>
                )}
            </Load>
        </View>
    );
}

/** Keeps the place in the queue of the speaking room on every page. */
function SpeakingQueue() {
    useQueueLive();
    return null;
}

const styles = StyleSheet.create({
    app: { flex: 1, backgroundColor: colors.background },
});
