import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';
import {
    essaysOf,
    formatGrade,
    stateOf,
    type EssayState,
} from '../../../../frontend/src/features/practice/utils/gradings';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, space } from '~/theme';
import type { AttemptResult, ResultQuestion } from './api';
import { useGrade, useGradingUses, useSlow } from './hooks';

const askable = (state: EssayState) => state === 'ask' || state === 'failed';

/** What can be done about the grade of one essay. Bu grades it when asked. */
export function EssayGrading({
    result,
    question,
    offline,
}: {
    result: AttemptResult;
    question: ResultQuestion;
    /** Nothing new can be read at the moment. */
    offline: boolean;
}) {
    const t = useTranslations('practice.grading');
    const app = useTranslations('app.tests.grading');
    const message = useErrorMessage();
    const grade = useGrade(result.attemptId);
    const state = stateOf(question);
    const uses = useGradingUses(askable(state));
    const slow = useSlow(
        state === 'waiting' ? question.grading?.requestedAt : undefined,
    );
    // Without an answer about what is left, the server decides.
    const open =
        askable(state) &&
        (uses.data === undefined || uses.data?.status === 'AVAILABLE');
    const counted = result.scores.some(
        ({ sectionId, skill }) => skill === 'WRITING' && !sectionId,
    );
    return (
        <View style={styles.grading}>
            {state === 'graded' && (
                <Text variant="h1" testID="grade">
                    {formatGrade(question.grading!)}
                </Text>
            )}
            {state === 'waiting' && (
                <View style={styles.waiting} accessibilityLiveRegion="polite">
                    <ActivityIndicator color={colors.primary} />
                    <Text variant="strong">{t('waiting')}</Text>
                </View>
            )}
            {state === 'waiting' && offline && (
                <Note title={t('offlineTitle')} text={t('offlineText')} />
            )}
            {slow && !offline && (
                <Note title={t('slowTitle')} text={t('slowText')} />
            )}
            {state === 'failed' && (
                <Note title={t('failedTitle')} text={t('failedText')} />
            )}
            {state === 'unknown' && (
                <Note title={t('unknownTitle')} text={app('unknown')} />
            )}
            {state === 'refused' &&
                (question.gradingRefusal === 'WRITING_EMPTY' ? (
                    <Note
                        title={t('blankTitle')}
                        text={t(counted ? 'blankZero' : 'blankText')}
                    />
                ) : (
                    <Note title={app('unsupported')} text={t('kept')} />
                ))}
            {open && (
                <Button
                    onPress={() => grade.mutate(question.questionId)}
                    busy={grade.isPending}
                    disabled={uses.isLoading}
                    testID="ask-grade"
                >
                    {t(state === 'failed' ? 'again' : 'ask')}
                </Button>
            )}
            {open && (
                <FormError>{grade.error ? message(grade.error) : ''}</FormError>
            )}
        </View>
    );
}

const Note = ({ title, text }: { title: string; text: string }) => (
    <View>
        <Text variant="strong">{title}</Text>
        <Text color="mutedForeground">{text}</Text>
    </View>
);

/** What a grading costs and what is left, once for all essays of an attempt. */
export function GradingUses({ result }: { result: AttemptResult }) {
    const t = useTranslations('practice.grading');
    const format = useFormatter();
    const asking = essaysOf(result).map(stateOf).some(askable);
    const { data: uses } = useGradingUses(asking);
    if (!asking) return null;
    if (uses === undefined) return <Text variant="caption">{t('cost')}</Text>;
    if (uses?.status !== 'AVAILABLE' && uses?.status !== 'EXHAUSTED')
        return <Note title={t('claimTitle')} text={t('kept')} />;
    const { status, bonus, resetsAt } = uses;
    // Uses that were given are left on top of those of the plan.
    const quota = uses.quota + bonus;
    const left = Math.max(0, uses.quota - uses.used) + bonus;
    const date =
        resetsAt &&
        format.dateTime(new Date(resetsAt), {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    if (status === 'EXHAUSTED')
        return (
            <Note
                title={t('usedTitle', { quota })}
                text={date ? t('usedText', { date }) : t('kept')}
            />
        );
    return (
        <Text variant="caption">
            {`${t('cost')} ${
                date
                    ? t('leftUntil', { left, quota, date })
                    : t('left', { left, quota })
            }`}
        </Text>
    );
}

const styles = StyleSheet.create({
    grading: { gap: space(3) },
    waiting: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
});
