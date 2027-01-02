import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Chips } from '~/components/choices';
import { Empty, Failure, Loading } from '~/components/load';
import { Panel } from '~/components/panel';
import { Text } from '~/components/text';
import { toast } from '~/components/toast';
import type { AttemptStatus, AttemptSummary } from '~/features/tests/api';
import { useAbandon, useAttempts } from '~/features/tests/hooks';
import { skills, type PracticeSkill } from '~/features/tests/library';
import { formatScore, scoreText, skillScores } from '~/features/tests/marks';
import { usePartList } from '~/features/tests/use-part-list';
import { useWhen } from '~/features/tests/use-when';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { useRefresh } from '~/lib/use-refresh';
import { space } from '~/theme';

const states = {
    IN_PROGRESS: ['IN_PROGRESS'],
    GRADED: ['GRADED'],
    SUBMITTED: ['SUBMITTED', 'GRADING'],
} satisfies Record<string, AttemptStatus[]>;
type State = keyof typeof states;

/** Every attempt of the learner, the latest first. */
export default function HistoryPage() {
    const t = useTranslations('practice.history');
    const content = useTranslations('content');
    const { bottom } = useSafeAreaInsets();
    const { show } = useLocalSearchParams<{ show?: State }>();
    const [state, setState] = useState<State | null>(show ?? null);
    const [skill, setSkill] = useState<PracticeSkill | null>(null);
    const query = useAttempts(
        state ? states[state] : Object.values(states).flat(),
        skill ?? undefined,
    );
    const refresh = useRefresh(query.refetch);
    // A mock exam and a short test to begin with go on where they were begun, which is not here.
    const attempts = query.data?.pages
        .flatMap(({ data }) => data)
        .filter(
            ({ mode, status }) =>
                mode === 'PRACTICE' ||
                (mode === 'PLACEMENT' && status !== 'IN_PROGRESS'),
        );
    return (
        <FlatList
            data={attempts ?? []}
            keyExtractor={({ id }) => id}
            refreshControl={refresh}
            contentContainerStyle={[
                styles.list,
                { paddingBottom: bottom + space(8) },
            ]}
            ListHeaderComponent={
                <View style={styles.filters}>
                    <Chips
                        label={content('list.status')}
                        value={state}
                        onChange={setState}
                        items={[
                            { value: null, text: content('list.all') },
                            ...(Object.keys(states) as State[]).map(
                                (value) => ({
                                    value,
                                    text: t(`status.${value}`),
                                }),
                            ),
                        ]}
                    />
                    <Chips
                        label={t('allSkills')}
                        value={skill}
                        onChange={setSkill}
                        items={[
                            { value: null, text: t('allSkills') },
                            ...skills.map((value) => ({
                                value,
                                text: content(`skill.${value}`),
                            })),
                        ]}
                    />
                </View>
            }
            ListEmptyComponent={
                query.isPending ? (
                    <Loading />
                ) : query.isError ? (
                    <Failure
                        error={query.error}
                        onRetry={() => void query.refetch()}
                        busy={query.isFetching}
                    />
                ) : state || skill ? (
                    <Text center color="mutedForeground">
                        {t('noMatch')}
                    </Text>
                ) : (
                    <Empty title={t('emptyTitle')} text={t('emptyText')}>
                        <Button onPress={() => router.dismissTo('/tests')}>
                            {t('first')}
                        </Button>
                    </Empty>
                )
            }
            onEndReached={() => {
                if (query.hasNextPage && !query.isFetching)
                    void query.fetchNextPage();
            }}
            ListFooterComponent={
                query.isFetchingNextPage ? (
                    <Loading />
                ) : query.isFetchNextPageError ? (
                    <Failure
                        error={query.error}
                        onRetry={() => void query.fetchNextPage()}
                    />
                ) : undefined
            }
            renderItem={({ item }) => <Attempt attempt={item} />}
        />
    );
}

function Attempt({ attempt }: { attempt: AttemptSummary }) {
    const t = useTranslations('practice');
    const cancel = useTranslations('content')('cancel');
    const message = useErrorMessage();
    const partList = usePartList();
    const when = useWhen();
    const abandon = useAbandon();
    const { id, status, submittedAt, startedAt } = attempt;
    const title = attempt.testTitle ?? t('removed.title');
    const open = status === 'IN_PROGRESS';
    const scores = skillScores(attempt.scores).map((score) =>
        formatScore(score) || score.skill === 'WRITING'
            ? `${scoreText(score)} (${t('estimate')})`
            : t('marks', { marks: scoreText(score) }),
    );
    return (
        <Panel style={styles.attempt}>
            <Text variant="strong">{title}</Text>
            <Text variant="caption" color="mutedForeground">
                {`${attempt.examCode} · ${partList(attempt.examCode, attempt.partCodes)}`}
            </Text>
            <Text variant="caption" color="mutedForeground">
                {open || !submittedAt
                    ? t('startedAt', { when: when(startedAt) })
                    : t('result.submitted', { when: when(submittedAt) })}
            </Text>
            {!open && (
                <Text variant="strong" color="brandText">
                    {scores.length ? scores.join(', ') : t('notGraded')}
                </Text>
            )}
            <View style={styles.buttons}>
                <Button
                    variant={open ? 'primary' : 'secondary'}
                    onPress={() =>
                        router.push(
                            open ? `/attempt/${id}` : `/attempt/${id}/result`,
                        )
                    }
                    testID={open ? 'go-on' : 'look'}
                >
                    {t(open ? 'resume' : 'history.look')}
                </Button>
                {open && (
                    <Button
                        variant="link"
                        busy={abandon.isPending}
                        onPress={() =>
                            Alert.alert(
                                t('abandon.title'),
                                t('abandon.text', { title }),
                                [
                                    { text: cancel, style: 'cancel' },
                                    {
                                        text: t('abandon.confirm'),
                                        style: 'destructive',
                                        onPress: () =>
                                            abandon.mutate(id, {
                                                onError: (error) =>
                                                    toast({
                                                        title: message(error),
                                                        failed: true,
                                                    }),
                                            }),
                                    },
                                ],
                            )
                        }
                    >
                        {t('abandon.open')}
                    </Button>
                )}
            </View>
        </Panel>
    );
}

const styles = StyleSheet.create({
    list: { flexGrow: 1, gap: space(3), padding: space(5) },
    filters: { gap: space(2), paddingBottom: space(2) },
    attempt: { gap: space(1.5), padding: space(4) },
    buttons: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space(2),
        paddingTop: space(2),
    },
});
