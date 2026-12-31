import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { LogOut } from '~/components/icons';
import { Load } from '~/components/load';
import { Row } from '~/components/row';
import { Screen } from '~/components/screen';
import { Sticker } from '~/components/sticker';
import { Text } from '~/components/text';
import { useHabit } from '~/features/engagement/hooks';
import type { Profile } from '~/features/identity/api';
import {
    useChangeLocale,
    useProfile,
    useSignOut,
} from '~/features/identity/hooks';
import { LanguageSwitch } from '~/features/identity/language-switch';
import { useAnswerQueue } from '~/features/vocabulary/queue-provider';
import { useRefresh } from '~/lib/use-refresh';
import { colors, radius, space } from '~/theme';

export default function MePage() {
    const t = useTranslations();
    const locale = useLocale();
    const profile = useProfile();
    const changeLocale = useChangeLocale();
    const signOut = useSignOut();
    const { flush } = useAnswerQueue();
    const refresh = useRefresh(profile.refetch);
    return (
        <Screen edges={['top']} refresh={refresh}>
            <Load query={profile}>{(data) => <Account profile={data} />}</Load>
            <View style={styles.language}>
                <Text variant="strong">{t('locale.label')}</Text>
                <LanguageSwitch
                    locale={locale}
                    onChange={(next) => changeLocale(next, locale)}
                />
            </View>
            <Button
                variant="plain"
                icon={LogOut}
                // What was answered goes first. If it cannot, it stays on the phone for next time.
                onPress={() => void flush().finally(() => signOut.mutate())}
                busy={signOut.isPending}
                testID="sign-out"
            >
                {t('identity.signOut')}
            </Button>
        </Screen>
    );
}

function Account({ profile }: { profile: Profile }) {
    const t = useTranslations();
    const { displayName, avatarUrl, targetExam, targetLevel } = profile;
    const { data: habit } = useHabit();
    return (
        <>
            <View style={styles.head}>
                {avatarUrl ? (
                    <Image source={avatarUrl} style={styles.avatar} />
                ) : (
                    <View
                        style={styles.avatar}
                        importantForAccessibility="no-hide-descendants"
                    >
                        <Text
                            variant="h2"
                            color="brandText"
                            allowFontScaling={false}
                        >
                            {[...displayName][0]?.toUpperCase()}
                        </Text>
                    </View>
                )}
                <Text variant="h2" style={styles.name}>
                    {displayName}
                </Text>
            </View>
            <View style={styles.rows}>
                <Row
                    picture={<Sticker name="target" />}
                    title={t('identity.studyGoal')}
                    text={
                        targetExam
                            ? `${targetExam} ${targetLevel}`
                            : t('app.me.none')
                    }
                    onPress={() => router.push('/me/goal')}
                    testID="open-goal"
                />
                <Row
                    picture={<Sticker name="clock" />}
                    title={t('engagement.title')}
                    text={
                        habit &&
                        [
                            habit.goalMinutes === null
                                ? t('app.me.none')
                                : t('engagement.goal.minutes', {
                                      minutes: habit.goalMinutes,
                                  }),
                            habit.reminderEnabled && habit.reminderTime
                                ? t('app.me.reminderAt', {
                                      time: habit.reminderTime,
                                  })
                                : t('app.me.reminderOff'),
                        ].join(' · ')
                    }
                    onPress={() => router.push('/me/habit')}
                    testID="open-habit"
                />
                <Row
                    picture={<Sticker name="chart" />}
                    title={t('analytics.progress.title')}
                    onPress={() => router.push('/me/progress')}
                    testID="open-progress"
                />
                <Row
                    picture={<Sticker name="trophy" />}
                    title={t('achievements.title')}
                    onPress={() => router.push('/me/achievements')}
                    testID="open-achievements"
                />
                <Row
                    picture={<Sticker name="paper" />}
                    title={t('identity.personalDetails')}
                    onPress={() => router.push('/me/profile')}
                    testID="open-profile"
                />
            </View>
        </>
    );
}

const styles = StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: space(4) },
    avatar: {
        width: 64,
        height: 64,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.brand,
    },
    name: { flex: 1 },
    rows: { gap: space(3) },
    language: { gap: space(2) },
});
