import { StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import {
    fixedKeys,
    optionsOf,
} from '../../../../frontend/src/lib/exam/exam-structure';
import { Check, X } from '~/components/icons';
import { Text } from '~/components/text';
import { colors, radius, space, touch, type Color } from '~/theme';
import { optionsFor } from './answer-field';
import type { ResultQuestion } from './api';
import { Markdown } from './markdown';
import { markOf, plain } from './marks';
import { isAnswered, type Item } from './questions';

/** What was answered, what was right, and why. */
export function AnswerReview({
    item,
    result,
}: {
    item: Item;
    result: ResultQuestion;
}) {
    const t = useTranslations('practice.review');
    const content = useTranslations('content.answer');
    const locale = useLocale();
    const { answers, choices, text, correct } = result;
    const { questionType: type } = item.group;
    const options = optionsFor(item);
    const fixed = fixedKeys(type).length > 0;
    const listed =
        options.length > 0 && ['own', 'fixed'].includes(optionsOf(type));

    // Typed, or picked from a list the questions share.
    const spelled = (key: string) => {
        const option = options.find((one) => one.key === key);
        return option?.text ? `${key}. ${option.text}` : key;
    };
    const given = choices.length ? choices.map(spelled).join(', ') : text;
    const vi = result.explanationVi?.trim();
    const en = result.explanationEn?.trim();
    const why = locale === 'en' ? en || vi : vi || en;
    return (
        <View style={styles.review}>
            {!isAnswered({ choices, text }) && (
                <Text variant="strong" color="mutedForeground">
                    {t('skipped')}
                </Text>
            )}
            {listed ? (
                options.map(({ key, text }) => {
                    const right = answers.includes(key);
                    const chosen = choices.includes(key);
                    return (
                        <Line
                            key={key}
                            look={
                                right ? 'right' : chosen ? 'wrong' : undefined
                            }
                            verdict={
                                right
                                    ? t(chosen ? 'chosenRight' : 'answer')
                                    : chosen
                                      ? t('chosenWrong')
                                      : undefined
                            }
                        >
                            {fixed ? content(key as 'TRUE') : `${key}. ${text}`}
                        </Line>
                    );
                })
            ) : (
                <>
                    {!!given?.trim() && (
                        <Line
                            look={correct ? 'right' : 'wrong'}
                            verdict={t(correct ? 'chosenRight' : 'chosenWrong')}
                        >
                            {given}
                        </Line>
                    )}
                    {!correct && (
                        <Line look="right" verdict={t('answer')}>
                            {answers.map(spelled).join(' / ')}
                        </Line>
                    )}
                </>
            )}
            {!!why && (
                <View style={styles.why}>
                    <Text variant="strong">{t('explanation')}</Text>
                    <Markdown>{why}</Markdown>
                </View>
            )}
        </View>
    );
}

function Line({
    look,
    verdict,
    children,
}: {
    look?: 'right' | 'wrong';
    verdict?: string;
    children: string;
}) {
    const Icon = look === 'right' ? Check : X;
    return (
        <View accessible style={[styles.line, look && styles[look]]}>
            <View style={styles.words}>
                <Markdown>{children}</Markdown>
            </View>
            {look && (
                <View style={styles.verdict}>
                    <Icon
                        size={18}
                        color={
                            look === 'right'
                                ? colors.success
                                : colors.destructive
                        }
                    />
                    <Text variant="caption">{verdict}</Text>
                </View>
            )}
        </View>
    );
}

const badges: Record<string, { ground: Color; text: Color }> = {
    right: { ground: 'successSoft', text: 'success' },
    partly: { ground: 'warningSoft', text: 'warning' },
    wrong: { ground: 'destructiveSoft', text: 'destructive' },
    blank: { ground: 'muted', text: 'mutedForeground' },
};

/** "Đúng", "Sai", "Đúng 1 trên 2". Nothing for an essay. */
export function MarkBadge({ result }: { result: ResultQuestion }) {
    const t = useTranslations('practice');
    const mark = markOf(result);
    if (mark === 'ungraded' || mark === 'graded') return null;
    const { ground, text } = badges[mark];
    const { points, maxPoints } = result;
    return (
        <View style={[styles.badge, { backgroundColor: colors[ground] }]}>
            <Text variant="caption" color={text}>
                {mark === 'partly' && points !== null && maxPoints !== null
                    ? t('review.partly', {
                          right: plain(points),
                          total: plain(maxPoints),
                      })
                    : t(`result.legend.${mark}`)}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    review: { gap: space(2.5) },
    line: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: space(3),
        minHeight: touch,
        paddingHorizontal: space(4),
        paddingVertical: space(2.5),
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.border,
        backgroundColor: colors.card,
    },
    right: { borderColor: colors.success, backgroundColor: colors.successSoft },
    wrong: {
        borderColor: colors.destructive,
        backgroundColor: colors.destructiveSoft,
    },
    words: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
    verdict: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
    why: {
        gap: space(2),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.muted,
    },
    badge: {
        alignSelf: 'flex-start',
        marginTop: space(2.5),
        paddingHorizontal: space(3),
        paddingVertical: space(1),
        borderRadius: radius.full,
    },
});
