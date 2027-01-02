import { StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { ProgressBar } from '~/components/progress-bar';
import { Screen } from '~/components/screen';
import { Sticker } from '~/components/sticker';
import { Text } from '~/components/text';
import type { Achievements, Badge } from '~/features/engagement/api';
import {
    kinds,
    nextBadge,
    pictures,
    shareOf,
} from '~/features/engagement/badges';
import { useAchievements } from '~/features/engagement/hooks';
import { useRefresh } from '~/lib/use-refresh';
import { colors, radius, space } from '~/theme';

/** XP, the learner's own best and every badge there is. */
export default function AchievementsPage() {
    const query = useAchievements();
    const refresh = useRefresh(query.refetch);
    return (
        <Screen edges={['bottom']} refresh={refresh}>
            <Load query={query}>
                {(data) => (
                    <>
                        <Next badge={nextBadge(data.badges)} />
                        <Xp data={data} />
                        <Records records={data.records} />
                        {kinds.map((kind) => (
                            <Kind
                                key={kind}
                                kind={kind}
                                badges={data.badges.filter(
                                    (badge) => badge.kind === kind,
                                )}
                            />
                        ))}
                    </>
                )}
            </Load>
        </Screen>
    );
}

/** The badge to go for. */
function Next({ badge }: { badge?: Badge }) {
    const t = useTranslations();
    if (!badge)
        return (
            <View style={styles.next}>
                <Sticker name="trophy" size={64} />
                <Text variant="h3" style={styles.words}>
                    {t('achievements.badges.all')}
                </Text>
            </View>
        );
    const { kind, progress, target } = badge;
    return (
        <View style={styles.next}>
            <Sticker name={pictures[kind]} size={64} />
            <View style={styles.words}>
                <Text variant="h3">
                    {t('home.nextBadge', {
                        name: t(`achievements.badges.kind.${kind}`),
                    })}
                </Text>
                <Text variant="strong">
                    {t(`achievements.badges.next.${kind}`, {
                        progress,
                        target,
                    })}
                </Text>
                <ProgressBar share={progress / target} ground="card" />
            </View>
        </View>
    );
}

function Xp({
    data: { xpToday, xpThisWeek, xpTotal, rules },
}: {
    data: Achievements;
}) {
    const t = useTranslations('achievements.xp');
    return (
        <Panel>
            <Text variant="h3">{t('title')}</Text>
            <Text variant="h1">{t('amount', { xp: xpToday })}</Text>
            <ProgressBar share={xpToday / rules.dayMax} />
            <Text variant="caption" color="mutedForeground">
                {xpToday >= rules.dayMax
                    ? t('full')
                    : t('most', { xp: rules.dayMax })}
            </Text>
            <Fact name={t('week')} value={t('amount', { xp: xpThisWeek })} />
            <Fact name={t('total')} value={t('amount', { xp: xpTotal })} />
        </Panel>
    );
}

function Records({ records }: { records: Achievements['records'] }) {
    const t = useTranslations('achievements');
    const { dayXp, weekXp, dayMinutes, streak } = records;
    const facts = [
        dayXp && {
            name: t('records.dayXp'),
            value: t('xp.amount', { xp: dayXp.value }),
        },
        weekXp && {
            name: t('records.weekXp'),
            value: t('xp.amount', { xp: weekXp.value }),
        },
        dayMinutes && {
            name: t('records.dayMinutes'),
            value: t('records.minutes', { minutes: dayMinutes.value }),
        },
        streak && {
            name: t('records.streak'),
            value: t('records.days', { days: streak }),
        },
    ].filter((fact) => !!fact);
    if (!facts.length) return null;
    return (
        <Panel>
            <Text variant="h3">{t('records.title')}</Text>
            {facts.map((fact) => (
                <Fact key={fact.name} {...fact} />
            ))}
        </Panel>
    );
}

const Fact = ({ name, value }: { name: string; value: string }) => (
    <View accessible style={styles.fact}>
        <Text color="mutedForeground" style={styles.words}>
            {name}
        </Text>
        <Text variant="strong">{value}</Text>
    </View>
);

function Kind({ kind, badges }: { kind: Badge['kind']; badges: Badge[] }) {
    const t = useTranslations('achievements.badges');
    const locale = useLocale();
    return (
        <Panel>
            <Text variant="h3">{t(`kind.${kind}`)}</Text>
            {badges.map((badge) => {
                const { code, earnedOn, progress, target } = badge;
                return (
                    <View key={code} accessible style={styles.badge}>
                        <Sticker
                            name={pictures[kind]}
                            size={36}
                            faded={!earnedOn}
                        />
                        <View style={styles.words}>
                            <Text variant="strong">
                                {earnedOn
                                    ? t('target', { target })
                                    : t(`next.${kind}`, { progress, target })}
                            </Text>
                            {earnedOn ? (
                                <Text variant="caption" color="success">
                                    {t('earned', {
                                        // A day of the learner, which has no time zone any more.
                                        date: new Date(
                                            earnedOn,
                                        ).toLocaleDateString(locale, {
                                            day: '2-digit',
                                            month: '2-digit',
                                            year: 'numeric',
                                            timeZone: 'UTC',
                                        }),
                                    })}
                                </Text>
                            ) : (
                                <ProgressBar share={shareOf(badge)} />
                            )}
                        </View>
                    </View>
                );
            })}
        </Panel>
    );
}

const styles = StyleSheet.create({
    next: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(4),
        padding: space(5),
        borderRadius: radius.xl,
        backgroundColor: colors.brand,
    },
    words: { flex: 1, gap: space(1.5) },
    fact: { flexDirection: 'row', gap: space(3) },
    badge: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
});
