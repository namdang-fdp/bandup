import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../../../../../frontend/src/lib/api/errors';
import {
    essaysOf,
    stateOf,
} from '../../../../../../frontend/src/features/practice/utils/gradings';
import { Bu, type Face } from '~/components/bu';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { Row } from '~/components/row';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import type { AttemptResult } from '~/features/tests/api';
import { EssayGrading, GradingUses } from '~/features/tests/grading-panel';
import {
    again,
    useAttempt,
    usePaper,
    useResult,
    useStart,
} from '~/features/tests/hooks';
import {
    formatScore,
    isMissed,
    markOf,
    plain,
    scoreText,
    skillScores,
    totalOf,
} from '~/features/tests/marks';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { usePartName } from '~/lib/use-part-name';
import { useRefresh } from '~/lib/use-refresh';
import { space } from '~/theme';

/** What an attempt scored, and the way to each part of it. */
export default function ResultPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const result = useResult(id);
    const refresh = useRefresh(result.refetch);
    if (
        result.error instanceof ApiError &&
        result.error.code === 'ATTEMPT_NOT_SUBMITTED'
    )
        return <Redirect href={`/attempt/${id}`} />;
    return (
        <Screen edges={['bottom']} refresh={refresh}>
            <Load query={result}>
                {(data) => <Scored result={data} offline={result.isError} />}
            </Load>
        </Screen>
    );
}

function Scored({
    result,
    offline,
}: {
    result: AttemptResult;
    offline: boolean;
}) {
    const { attemptId: id, testRemoved, sections } = result;
    const t = useTranslations('practice.result');
    const removed = useTranslations('practice.removed');
    const grading = useTranslations('practice.grading');
    const app = useTranslations('app.tests');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const partName = usePartName();
    // Read now, so that looking at the answers opens at once. A test that was removed has none.
    const paper = usePaper(id, !testRemoved);
    const attempt = useAttempt(id).data;
    const start = useStart();

    const scores = skillScores(result.scores);
    const { right, total } = totalOf(result.scores);
    const several = new Set(sections.map(({ skill }) => skill)).size > 1;
    const essays = essaysOf(result);
    const writing = scores.find(({ skill }) => skill === 'WRITING');
    const partScore = (sectionId: string) =>
        result.scores.find((score) => score.sectionId === sectionId);
    const review = (part: string) =>
        router.push({
            pathname: '/attempt/[id]/review',
            params: { id, part },
        });

    const share = total ? right / total : 1;
    const face: Face =
        share >= 0.8 ? 'celebrate' : share >= 0.5 ? 'proud' : 'hello';
    return (
        <>
            {!!paper.data && (
                <Text variant="caption" color="mutedForeground">
                    {`${result.examCode} · ${paper.data.title}`}
                </Text>
            )}
            <View style={styles.hero}>
                <Bu face={face} size={96} />
                <View style={styles.words}>
                    {total > 0 ? (
                        <Text variant="h2" testID="score">
                            {t('right', {
                                right: plain(right),
                                total: plain(total),
                            })}
                        </Text>
                    ) : (
                        <Text variant="h2" testID="score">
                            {writing
                                ? scoreText(writing)
                                : t('stored', {
                                      skill: content('skill.WRITING'),
                                  })}
                        </Text>
                    )}
                    {total > 0 && right === total && (
                        <Text>{t('allRight')}</Text>
                    )}
                    {scores.map((score) => {
                        const scaled = formatScore(score);
                        return (
                            scaled && (
                                <Text key={score.skill}>
                                    <Text variant="strong">{scaled}</Text>
                                    {` ${t('scaled', { skill: content(`skill.${score.skill}`) })}`}
                                </Text>
                            )
                        );
                    })}
                </View>
            </View>

            {testRemoved && (
                <Panel>
                    <Text variant="h3">{removed('noteTitle')}</Text>
                    <Text color="mutedForeground">{removed('noteText')}</Text>
                </Panel>
            )}

            {sections.map((section) => {
                const { sectionId, partCode, skill } = section;
                const name = partName(partCode, several);
                const questions = section.groups.flatMap(
                    (group) => group.questions,
                );
                if (skill === 'WRITING')
                    return questions.map((essay) => (
                        <Panel key={essay.questionId}>
                            <Text variant="h3">{name}</Text>
                            <EssayGrading
                                result={result}
                                question={essay}
                                offline={offline}
                            />
                            {!testRemoved && (
                                <Button
                                    variant="secondary"
                                    onPress={() => review(sectionId)}
                                    testID="read-essay"
                                >
                                    {stateOf(essay) === 'graded'
                                        ? grading('feedback')
                                        : t('read')}
                                </Button>
                            )}
                        </Panel>
                    ));
                const missed = questions.filter((question) =>
                    isMissed(markOf(question)),
                ).length;
                const score = partScore(sectionId);
                const text = [
                    score && scoreText(score),
                    missed ? t('reviewMissed', { count: missed }) : t('review'),
                ]
                    .filter(Boolean)
                    .join(' · ');
                return testRemoved ? (
                    <Panel key={sectionId}>
                        <Text variant="strong">{name}</Text>
                        {score && <Text>{scoreText(score)}</Text>}
                    </Panel>
                ) : (
                    <Row
                        key={sectionId}
                        title={name}
                        text={text}
                        onPress={() => review(sectionId)}
                        testID="review-part"
                    />
                );
            })}
            {essays.length > 0 && <GradingUses result={result} />}

            {scores.some(
                ({ skill, scaledScore }) =>
                    skill !== 'WRITING' && scaledScore !== null,
            ) && (
                <Text variant="caption" color="mutedForeground">
                    {t('estimated')}
                </Text>
            )}
            {essays.some(
                (essay) => !['off', 'refused'].includes(stateOf(essay)),
            ) && (
                <Text variant="caption" color="mutedForeground">
                    {app('grading.disclaimer')}
                </Text>
            )}

            <FormError>{start.error ? message(start.error) : ''}</FormError>
            {!testRemoved && attempt?.mode === 'PRACTICE' && (
                <Button
                    variant="secondary"
                    busy={start.isPending}
                    onPress={() => start.mutate(again(attempt))}
                >
                    {t('again')}
                </Button>
            )}
            <Button
                variant="plain"
                onPress={() => router.dismissTo('/tests')}
                testID="to-tests"
            >
                {app('back')}
            </Button>
        </>
    );
}

const styles = StyleSheet.create({
    hero: { flexDirection: 'row', alignItems: 'center', gap: space(4) },
    words: { flex: 1, gap: space(1) },
});
