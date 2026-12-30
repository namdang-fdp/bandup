import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { markEssay } from '../../../../frontend/src/features/practice/utils/essay-marks';
import { formatGrade } from '../../../../frontend/src/features/practice/utils/gradings';
import { ProgressBar } from '~/components/progress-bar';
import { Text } from '~/components/text';
import { colors, radius, space } from '~/theme';
import type { Grading } from './api';
import { countWords } from './questions';

/** An essay as it was handed in. */
export function Essay({
    text,
    children,
}: {
    text: string;
    children?: ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    return (
        <View style={styles.essay}>
            <Text variant="lead" selectable>
                {children ?? text}
            </Text>
            <Text variant="caption" color="mutedForeground">
                {t('words', { count: countWords(text) })}
            </Text>
        </View>
    );
}

/** The essay with what Bu found marked in it, then what is good and what to change. */
export function EssayFeedback({
    text,
    grading,
    part,
}: {
    text: string;
    grading: Grading;
    /** "Bài 1". */
    part: string;
}) {
    const t = useTranslations('practice.grading.result');
    const app = useTranslations('app.tests.grading');
    const { criteria, maxScore } = grading;
    const feedback = grading.feedback!;
    const { corrections, ignored, phrases, strengths, upgrade } = feedback;
    return (
        <View style={styles.page}>
            <View>
                <Text variant="h1">{formatGrade(grading)}</Text>
                <Text variant="caption" color="mutedForeground">
                    {`${t('score', { part })} · ${app('estimate')}`}
                </Text>
            </View>
            <Text>{feedback.summary}</Text>
            {ignored.length > 0 && (
                <Part title={app('ignored')}>
                    {ignored.map((passage, i) => (
                        <Text key={i}>{`“${passage}”`}</Text>
                    ))}
                    <Text color="mutedForeground">{t('ignoredText')}</Text>
                </Part>
            )}
            {strengths.length > 0 && (
                <Part title={t('strengths')}>
                    {strengths.map((strength, i) => (
                        <Text key={i}>{`• ${strength}`}</Text>
                    ))}
                </Part>
            )}
            <Part title={t('essay')}>
                <Essay text={text}>
                    {markEssay(text, feedback).map((piece, i) => (
                        <Text
                            key={i}
                            variant="lead"
                            style={[
                                piece.correction !== undefined && styles.fix,
                                piece.upgraded && styles.upgraded,
                            ]}
                        >
                            {piece.text}
                            {piece.endsCorrection && (
                                <Text variant="strong" color="destructive">
                                    {` (${piece.correction! + 1})`}
                                </Text>
                            )}
                        </Text>
                    ))}
                </Essay>
            </Part>
            {corrections.length > 0 && (
                <Part title={t('corrections', { count: corrections.length })}>
                    {corrections.map((fix, i) => (
                        <View key={i} style={styles.note}>
                            <Text variant="strong" color="destructive">
                                {t('number', { number: i + 1 })}
                            </Text>
                            <Text>
                                <Text color="mutedForeground">
                                    {`${t('was')}: `}
                                </Text>
                                {fix.quote}
                            </Text>
                            <Text>
                                <Text color="mutedForeground">
                                    {`${t('better')}: `}
                                </Text>
                                <Text variant="strong" color="success">
                                    {fix.replacement}
                                </Text>
                            </Text>
                            <Text>{fix.explanation}</Text>
                        </View>
                    ))}
                </Part>
            )}
            <Part title={t('criteria')}>
                {criteria.map(({ code, score, comment }) => (
                    <View key={code} style={styles.criterion}>
                        <View style={styles.line}>
                            <Text variant="strong" style={styles.name}>
                                {t(code)}
                            </Text>
                            <Text variant="strong">{score.toFixed(1)}</Text>
                        </View>
                        <ProgressBar share={score / maxScore} />
                        <Text>{comment}</Text>
                    </View>
                ))}
            </Part>
            {upgrade && (
                <Part title={t('upgrade')}>
                    <View style={styles.note}>
                        <Text color="mutedForeground">{upgrade.quote}</Text>
                        <Text variant="strong">{upgrade.text}</Text>
                        <Text>{upgrade.explanation}</Text>
                    </View>
                </Part>
            )}
            {phrases.length > 0 && (
                <Part title={t('phrases')}>
                    {phrases.map(({ phrase, meaning }, i) => (
                        <Text key={i}>
                            <Text variant="strong">{phrase}</Text>
                            {`: ${meaning}`}
                        </Text>
                    ))}
                </Part>
            )}
        </View>
    );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
    <View style={styles.part}>
        <Text variant="h3">{title}</Text>
        {children}
    </View>
);

const styles = StyleSheet.create({
    page: { gap: space(6) },
    essay: {
        gap: space(3),
        padding: space(4),
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.card,
    },
    part: { gap: space(3) },
    note: {
        gap: space(1.5),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.muted,
    },
    criterion: { gap: space(1.5) },
    line: { flexDirection: 'row', gap: space(3) },
    name: { flex: 1 },
    fix: {
        textDecorationLine: 'underline',
        textDecorationColor: colors.markFix,
    },
    upgraded: { backgroundColor: colors.markUpgrade },
});
