import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Bu } from '~/components/bu';
import { Button } from '~/components/button';
import { ChevronRight, CircleCheck, Mic } from '~/components/icons';
import { Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { ProgressBar } from '~/components/progress-bar';
import { Row } from '~/components/row';
import { Screen } from '~/components/screen';
import { Sticker } from '~/components/sticker';
import { Text } from '~/components/text';
import type { Habit } from '~/features/engagement/api';
import { useHabit } from '~/features/engagement/hooks';
import { Week } from '~/features/engagement/week';
import { useProfile } from '~/features/identity/hooks';
import { openRoom, useRoomOpen } from '~/features/speaking/hooks';
import { useTurn } from '~/features/speaking/queue';
import type { DeckSummary, Today } from '~/features/vocabulary/api';
import { useDecks, useToday } from '~/features/vocabulary/hooks';
import { nextStep } from '~/features/vocabulary/next-step';
import { together } from '~/lib/together';
import { useRefresh } from '~/lib/use-refresh';
import { colors, radius, space, touch } from '~/theme';

/** What there is to do today, and one large button to go on. */
export default function TodayPage() {
    const [profile, habit, today, decks] = [
        useProfile(),
        useHabit(),
        useToday(),
        useDecks(),
    ];
    const refresh = useRefresh(() =>
        Promise.all([habit.refetch(), today.refetch(), decks.refetch()]),
    );
    const { top } = useSafeAreaInsets();
    return (
        <Screen edges={[]} refresh={refresh} style={styles.page}>
            <Load query={together(profile, habit, today, decks)}>
                {([{ displayName }, habit, today, { data: decks }]) => (
                    <>
                        <Hero
                            name={displayName}
                            today={today}
                            decks={decks}
                            top={top}
                        />
                        <View style={styles.body}>
                            <HabitPanel habit={habit} />
                            <Tasks today={today} />
                            <Speaking />
                        </View>
                    </>
                )}
            </Load>
        </Screen>
    );
}

function Hero({
    name,
    today,
    decks,
    top,
}: {
    name: string;
    today: Today[];
    decks: DeckSummary[];
    top: number;
}) {
    const t = useTranslations();
    const step = nextStep(today, decks);
    const open = () => {
        if (step.kind === 'review')
            router.push({
                pathname: '/review/[direction]',
                params: { direction: step.direction },
            });
        else if (step.kind === 'deck')
            router.push({
                pathname: '/deck/[id]',
                params: { id: step.deck.id },
            });
        else router.navigate('/decks?shelf=shared');
    };
    return (
        <View style={[styles.hero, { paddingTop: top + space(5) }]}>
            <Text variant="h2">{t('home.hello', { name })}</Text>
            <View style={styles.saying}>
                <Bu
                    face={step.kind === 'review' ? 'sleepy' : 'hello'}
                    size={92}
                />
                <Text variant="lead" style={styles.words}>
                    {step.kind === 'review'
                        ? t('app.today.words', { count: step.count })
                        : step.kind === 'deck'
                          ? t('app.today.deck', { title: step.deck.title })
                          : t('app.today.library')}
                </Text>
            </View>
            <Button
                icon={ChevronRight}
                onPress={open}
                testID="continue"
                style={styles.go}
            >
                {t(
                    step.kind === 'library'
                        ? 'app.today.pick'
                        : 'app.today.continue',
                )}
            </Button>
        </View>
    );
}

function HabitPanel({ habit }: { habit: Habit }) {
    const t = useTranslations('engagement.today');
    const { minutesToday: minutes, goalMinutes, streak } = habit;
    const goal = goalMinutes ?? 20;
    return (
        <Panel>
            <View style={styles.line}>
                <Sticker name="flame" size={44} faded={!streak} />
                <View style={styles.words}>
                    <Text variant="h3">{t('streak', { days: streak })}</Text>
                    <Text variant="caption" color="mutedForeground">
                        {habit.goalMet
                            ? t('met')
                            : minutes || !streak
                              ? `${t('minutes', { minutes })} ${t('of', { goal })}`
                              : t('keep', { days: streak + 1 })}
                    </Text>
                </View>
            </View>
            <ProgressBar share={minutes / goal} />
            <Week habit={habit} />
        </Panel>
    );
}

function Tasks({ today }: { today: Today[] }) {
    const t = useTranslations();
    return (
        <View style={styles.tasks}>
            <Text variant="h3">{t('home.tasks')}</Text>
            {today.map(({ direction, dueCount }) => (
                <Row
                    key={direction}
                    picture={<Sticker name="cards" faded={!dueCount} />}
                    title={t(`wordReview.${direction}`)}
                    text={
                        dueCount
                            ? t('wordReview.count', { count: dueCount })
                            : t('wordReview.nothing')
                    }
                    aside={
                        !dueCount && (
                            <CircleCheck size={24} color={colors.success} />
                        )
                    }
                    onPress={() =>
                        router.push({
                            pathname: '/review/[direction]',
                            params: { direction },
                        })
                    }
                    testID={`review-${direction}`}
                />
            ))}
        </View>
    );
}

/** The way into the speaking room, or back to the place in its queue. */
function Speaking() {
    const t = useTranslations();
    const open = useRoomOpen('/home');
    const { data: turn } = useTurn();
    if (!open) return null;
    return (
        <Row
            picture={
                <View style={styles.mic}>
                    <Mic size={24} color={colors.skillSpeaking} />
                </View>
            }
            title={t('app.speaking.start')}
            text={
                turn
                    ? turn.state === 'CALLED'
                        ? t('app.speaking.turn')
                        : t('speaking.queue.bar', {
                              place: turn.place,
                              minutes: turn.minutes,
                          })
                    : t('app.speaking.startText')
            }
            onPress={() =>
                turn ? openRoom(turn.sessionId) : router.push('/speaking')
            }
            testID="speaking"
        />
    );
}

const styles = StyleSheet.create({
    page: { paddingHorizontal: 0, paddingTop: 0, gap: 0 },
    hero: {
        gap: space(3),
        paddingHorizontal: space(5),
        paddingBottom: space(6),
        borderBottomLeftRadius: radius.xl,
        borderBottomRightRadius: radius.xl,
        backgroundColor: colors.brand,
    },
    saying: { flexDirection: 'row', alignItems: 'center', gap: space(4) },
    words: { flex: 1 },
    go: { minHeight: 56, flexDirection: 'row-reverse' },
    body: { padding: space(5), gap: space(6) },
    line: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    tasks: { gap: space(3) },
    mic: {
        width: touch,
        height: touch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
        backgroundColor: colors.skillSpeakingSoft,
    },
});
