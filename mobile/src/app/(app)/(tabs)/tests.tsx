import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import {
    partsOf,
    type ExamCode,
} from '../../../../../frontend/src/lib/exam/exam-structure';
import { Button } from '~/components/button';
import { Chips, Segments } from '~/components/choices';
import { CircleCheck, History } from '~/components/icons';
import { Empty, Load } from '~/components/load';
import { Row } from '~/components/row';
import { Sticker } from '~/components/sticker';
import { Text } from '~/components/text';
import type { Profile } from '~/features/identity/api';
import { useProfile } from '~/features/identity/hooks';
import {
    useOpenAttempts,
    useParts,
    useTakenParts,
} from '~/features/tests/hooks';
import {
    nameOf,
    numberOfPart,
    skills,
    unitsOf,
    type PracticeSkill,
    type Unit,
} from '~/features/tests/library';
import { plain } from '~/features/tests/marks';
import { secondsOf } from '~/features/tests/questions';
import { usePartList } from '~/features/tests/use-part-list';
import { useWhen } from '~/features/tests/use-when';
import { together } from '~/lib/together';
import { usePartName } from '~/lib/use-part-name';
import { useRefresh } from '~/lib/use-refresh';
import { colors, space } from '~/theme';

/** What can be practised: every part of every test, one skill at a time. */
export default function TestsPage() {
    const t = useTranslations();
    const { top } = useSafeAreaInsets();
    return (
        <View style={[styles.page, { paddingTop: top + space(4) }]}>
            <View style={styles.head}>
                <Text variant="h2" style={styles.title}>
                    {t('practice.title')}
                </Text>
                <Button
                    variant="secondary"
                    icon={History}
                    onPress={() => router.push('/attempts')}
                    testID="history"
                >
                    {t('app.tests.history')}
                </Button>
            </View>
            <Load query={useProfile()}>
                {(profile) => <Library profile={profile} />}
            </Load>
        </View>
    );
}

function Library({ profile }: { profile: Profile }) {
    const t = useTranslations();
    const [exam, setExam] = useState<ExamCode>(profile.targetExam ?? 'IELTS');
    const [skill, setSkill] = useState<PracticeSkill>('READING');
    const [part, setPart] = useState<string | null>(null);
    const [parts, taken, open] = [
        useParts(exam),
        useTakenParts(),
        useOpenAttempts(),
    ];
    const refresh = useRefresh(() =>
        Promise.all([parts.refetch(), taken.refetch(), open.refetch()]),
    );
    const partName = usePartName();
    const filters = (
        <View style={styles.filters}>
            <Unfinished query={open} />
            <Segments
                label={t('content.list.exam')}
                value={exam}
                onChange={(exam) => {
                    setExam(exam);
                    setPart(null);
                }}
                items={(['VSTEP', 'IELTS'] as const).map((value) => ({
                    value,
                    text: value,
                }))}
            />
            <Segments
                label={t('practice.list.skill')}
                value={skill}
                onChange={(skill) => {
                    setSkill(skill);
                    setPart(null);
                }}
                items={skills.map((value) => ({
                    value,
                    text: t(`content.skill.${value}`),
                }))}
            />
            <Chips
                label={t('practice.list.chooseParts')}
                value={part}
                onChange={setPart}
                items={[
                    { value: null, text: t('app.tests.allParts') },
                    ...partsOf(exam)
                        .filter((one) => one.skill === skill)
                        .map(({ code }) => ({
                            value: code,
                            text: partName(code),
                        })),
                ]}
            />
        </View>
    );
    const query = together(parts, taken);
    // The choices stay in reach while a list is loading or failed.
    if (!query.data)
        return (
            <FlatList
                data={[]}
                renderItem={() => null}
                refreshControl={refresh}
                contentContainerStyle={styles.list}
                ListHeaderComponent={filters}
                ListEmptyComponent={<Load query={query}>{() => null}</Load>}
            />
        );
    const [tests, done] = query.data;
    return (
        <FlatList
            data={unitsOf(tests, done, skill, part ? numberOfPart(part) : null)}
            keyExtractor={(unit) => unit.part.sectionId}
            refreshControl={refresh}
            contentContainerStyle={styles.list}
            ListHeaderComponent={filters}
            ListEmptyComponent={
                <Empty
                    title={t('practice.list.noneOfSkill', {
                        skill: t(`content.skill.${skill}`),
                        exam,
                    })}
                />
            }
            renderItem={({ item }) => <UnitRow exam={exam} unit={item} />}
        />
    );
}

function UnitRow({
    exam,
    unit: { test, part, taken },
}: {
    exam: ExamCode;
    unit: Unit;
}) {
    const t = useTranslations('practice.list');
    const app = useTranslations('app.tests');
    const partName = usePartName();
    const name = nameOf(part);
    const minutes = Math.round(secondsOf(exam, part) / 60);
    const score =
        taken?.rawScore != null && taken.maxScore
            ? `${plain(taken.rawScore)}/${plain(taken.maxScore)}`
            : undefined;
    return (
        <Row
            title={name ?? test.title}
            text={[
                partName(part.partCode),
                app('minutes', { minutes }),
                name && test.title,
                taken && (score ? t('doneScore', { score }) : t('done')),
            ]
                .filter(Boolean)
                .join(' · ')}
            aside={taken && <CircleCheck size={22} color={colors.success} />}
            onPress={() =>
                router.push({
                    pathname: '/test/[id]',
                    params: { id: test.testId, exam, part: part.sectionId },
                })
            }
            testID={`test-${part.partCode}`}
        />
    );
}

/** The attempt that was left last, and how many more there are. A failure here hides nothing else. */
function Unfinished({ query }: { query: ReturnType<typeof useOpenAttempts> }) {
    const t = useTranslations('practice');
    const partList = usePartList();
    const when = useWhen();
    const [last, ...more] = query.data ?? [];
    if (!last) return null;
    return (
        <View style={styles.open}>
            <Row
                picture={<Sticker name="clock" />}
                title={t('resumeTitle', { title: last.testTitle ?? '' })}
                text={`${partList(last.examCode, last.partCodes)}, ${t('startedAt', { when: when(last.startedAt) })}`}
                onPress={() => router.push(`/attempt/${last.id}`)}
                testID="resume"
            />
            {more.length > 0 && (
                <Button
                    variant="link"
                    onPress={() =>
                        router.push({
                            pathname: '/attempts',
                            params: { show: 'IN_PROGRESS' },
                        })
                    }
                >
                    {t('moreOpen', { count: more.length })}
                </Button>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1 },
    head: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space(3),
        paddingHorizontal: space(5),
    },
    title: { flexGrow: 1, flexShrink: 1 },
    list: {
        flexGrow: 1,
        gap: space(3),
        padding: space(5),
        paddingBottom: space(8),
    },
    filters: { gap: space(3), paddingBottom: space(1) },
    open: { gap: space(1) },
});
