import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Segments } from '~/components/choices';
import { Empty, Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import {
    useProgress,
    type Exam,
    type Progress,
    type SkillProgress,
} from '~/features/analytics/api';
import type { Profile } from '~/features/identity/api';
import { useProfile } from '~/features/identity/hooks';
import { useRefresh } from '~/lib/use-refresh';
import { colors, radius, space } from '~/theme';

const percent = (ratio: number) => Math.round(ratio * 100);

/** The last score of each skill, what is weakest, and how far the goal is. */
export default function ProgressPage() {
    return (
        <Load query={useProfile()}>
            {(profile) => <Scores profile={profile} />}
        </Load>
    );
}

function Scores({ profile }: { profile: Profile }) {
    const t = useTranslations('analytics.progress');
    const [picked, pick] = useState<Exam>();
    const query = useProgress(profile, picked);
    const refresh = useRefresh(query.refetch);
    return (
        <Screen edges={['bottom']} refresh={refresh}>
            <Load query={query}>
                {({ exam, exams, skills }) => {
                    const all = [...new Set([exam, ...exams])].sort();
                    return (
                        <>
                            {all.length > 1 && (
                                <Segments
                                    label={t('exam')}
                                    value={exam}
                                    onChange={pick}
                                    items={all.map((value) => ({
                                        value,
                                        text: value,
                                    }))}
                                />
                            )}
                            {skills.length ? (
                                <>
                                    <Goal
                                        profile={profile}
                                        exam={exam}
                                        skills={skills}
                                    />
                                    {skills.map((skill) => (
                                        <Skill
                                            key={skill.skill}
                                            exam={exam}
                                            progress={skill}
                                        />
                                    ))}
                                </>
                            ) : (
                                <Empty
                                    title={t('emptyTitle')}
                                    text={t('emptyText')}
                                />
                            )}
                        </>
                    );
                }}
            </Load>
        </Screen>
    );
}

function Goal({
    profile: { targetExam, targetLevel },
    exam,
    skills,
}: {
    profile: Profile;
    exam: Exam;
    skills: Progress['skills'];
}) {
    const t = useTranslations('analytics.goal');
    const content = useTranslations('content');
    // The goal is for the other exam, so it says nothing here.
    if (targetExam && targetExam !== exam) return null;
    if (!targetExam || !targetLevel)
        return (
            <Panel>
                <Text variant="h3">{t('noneTitle')}</Text>
                <Text color="mutedForeground">{t('noneText')}</Text>
                <Button onPress={() => router.push('/me/goal')}>
                    {t('set')}
                </Button>
            </Panel>
        );
    return (
        <View style={styles.goal}>
            <Text variant="h2">
                {t('title', { goal: `${targetExam} ${targetLevel}` })}
            </Text>
            {/* Speaking has no scores yet, which the last line says. */}
            {(['LISTENING', 'READING', 'WRITING'] as const).map((skill) => (
                <View key={skill} accessible>
                    <Text variant="strong">{content(`skill.${skill}`)}</Text>
                    <Text>
                        <Ready
                            progress={skills.find((one) => one.skill === skill)}
                        />
                    </Text>
                </View>
            ))}
            <Text variant="caption">{t('noExam')}</Text>
        </View>
    );
}

function Ready({ progress }: { progress?: SkillProgress }) {
    const t = useTranslations('analytics.goal');
    const readiness = progress?.readiness;
    if (!readiness || !progress.points.length) return t('noScore');
    const { status, moreTests, sureRatio } = readiness;
    const score = readiness.score.toFixed(1);
    const sure = sureRatio === null ? 0 : percent(sureRatio);
    if (status === 'NEED_TESTS') return t('needTests', { moreTests, score });
    if (status === 'NEED_SURE') return t('needSure', { score, sure });
    if (status === 'SURE_UNKNOWN') return t('sureUnknown', { score });
    return sureRatio === null
        ? t('ready', { score })
        : t('readySure', { score, sure });
}

function Skill({ exam, progress }: { exam: Exam; progress: SkillProgress }) {
    const t = useTranslations('analytics.progress');
    const start = useTranslations('placement.start');
    const content = useTranslations('content');
    const locale = useLocale();
    const day = (value: string) =>
        new Date(value).toLocaleDateString(locale, {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    const { skill, points, sureRatio, weak } = progress;
    const name = content(`skill.${skill}`);
    const last = points.at(-1);
    const before = points.at(-2);
    const change = last && before && last.score - before.score;
    return (
        <Panel>
            <Text variant="h3">{name}</Text>
            {last ? (
                <View>
                    <Text variant="h1">{last.score.toFixed(1)}</Text>
                    <Text variant="caption" color="mutedForeground">
                        {t('estimate', {
                            max: exam === 'VSTEP' ? 10 : 9,
                            date: day(last.submittedAt),
                        })}
                    </Text>
                    {change !== undefined && (
                        <Text variant="strong">
                            {change
                                ? t(change > 0 ? 'tip.up' : 'tip.down', {
                                      by: Math.abs(change).toFixed(1),
                                  })
                                : t('tip.same')}
                        </Text>
                    )}
                </View>
            ) : progress.start ? (
                <View>
                    <Text variant="h1">
                        {progress.start.exam} {progress.start.score.toFixed(1)}
                    </Text>
                    <Text variant="caption" color="mutedForeground">
                        {start(progress.start.source, {
                            date: day(`${progress.start.takenOn}T00:00`),
                        })}
                    </Text>
                </View>
            ) : (
                <Text color="mutedForeground">
                    {t(skill === 'WRITING' ? 'noWriting' : 'noScore', {
                        skill: name,
                    })}
                </Text>
            )}
            {weak && (
                <View style={styles.facts}>
                    <Text>
                        <Text color="mutedForeground">{`${t('sure')}: `}</Text>
                        {sureRatio === null
                            ? t('sureMissing')
                            : `${percent(sureRatio)}%`}
                    </Text>
                    <Text>
                        <Text color="mutedForeground">
                            {`${t('weakest')}: `}
                        </Text>
                        <WeakPart weak={weak} />
                    </Text>
                </View>
            )}
        </Panel>
    );
}

function WeakPart({ weak }: { weak: NonNullable<SkillProgress['weak']> }) {
    const t = useTranslations('analytics.weak');
    const parts = useTranslations('content.part');
    const { status, right, total, moreQuestions, moreAttempts } = weak;
    const code = weak.partCode ?? '';
    const [, kind, number] = code.match(/_(PART|PASSAGE|TASK)_(\d+)$/) ?? [];
    const part = kind ? parts(kind as 'PART', { number }) : code;
    if (status === 'FOUND') return t('found', { part, right, total });
    if (status === 'NONE') return t('none');
    return moreQuestions
        ? t('moreQuestions', { part, count: moreQuestions })
        : t('moreAttempts', { part, count: moreAttempts });
}

const styles = StyleSheet.create({
    goal: {
        gap: space(3),
        padding: space(5),
        borderRadius: radius.xl,
        backgroundColor: colors.brand,
    },
    facts: { gap: space(1) },
});
