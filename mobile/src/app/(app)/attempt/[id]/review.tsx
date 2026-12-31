import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { stateOf } from '../../../../../../frontend/src/features/practice/utils/gradings';
import { Chips, Segments } from '~/components/choices';
import { Folded } from '~/components/folded';
import { X } from '~/components/icons';
import { Load } from '~/components/load';
import { Text } from '~/components/text';
import { AnswerReview, MarkBadge } from '~/features/tests/answer-review';
import type { AttemptResult, Paper } from '~/features/tests/api';
import { Essay, EssayFeedback } from '~/features/tests/essay-feedback';
import { EssayGrading, GradingUses } from '~/features/tests/grading-panel';
import { usePaper, useResult } from '~/features/tests/hooks';
import { Markdown } from '~/features/tests/markdown';
import { isMissed, markOf, plain, resultsOf } from '~/features/tests/marks';
import { questionsOf, type Item } from '~/features/tests/questions';
import { QuestionBlock, SectionView } from '~/features/tests/section-view';
import { together } from '~/lib/together';
import { usePartName } from '~/lib/use-part-name';
import { colors, space, touch } from '~/theme';

/** An attempt that was handed in, question by question. */
export default function ReviewPage() {
    const { id, part } = useLocalSearchParams<{ id: string; part?: string }>();
    const result = useResult(id);
    const paper = usePaper(id);
    return (
        <Load query={together(result, paper)}>
            {([data, test]) => (
                <Reviewing
                    result={data}
                    paper={test}
                    part={part}
                    renew={() => paper.refetch({ throwOnError: true })}
                    offline={result.isError}
                />
            )}
        </Load>
    );
}

function Reviewing({
    result,
    paper,
    part,
    renew,
    offline,
}: {
    result: AttemptResult;
    paper: Paper;
    part?: string;
    renew: () => Promise<unknown>;
    offline: boolean;
}) {
    const t = useTranslations('practice.review');
    const attempt = useTranslations('practice.attempt');
    const partName = usePartName();
    const { top, bottom } = useSafeAreaInsets();
    const { sections } = paper;
    const [partId, openPart] = useState(part ?? sections[0].id);
    const [show, setShow] = useState<'all' | 'missed'>('all');
    const section = sections.find(({ id }) => id === partId) ?? sections[0];
    const own = result.sections.find(
        ({ sectionId }) => sectionId === section.id,
    );
    const answers = new Map(
        resultsOf(result).map((question) => [question.questionId, question]),
    );
    const missed = (id: string) => {
        const answer = answers.get(id);
        return !!answer && isMissed(markOf(answer));
    };
    const count = questionsOf(section).filter(({ id }) => missed(id)).length;
    const shown =
        show === 'missed' && count
            ? {
                  ...section,
                  groups: section.groups
                      .map((group) => ({
                          ...group,
                          questions: group.questions.filter(({ id }) =>
                              missed(id),
                          ),
                      }))
                      .filter(({ questions }) => questions.length),
              }
            : section;

    function question(item: Item) {
        const answer = answers.get(item.id);
        if (!answer) return null;
        if (section.skill !== 'WRITING')
            return (
                <QuestionBlock
                    item={item}
                    renew={renew}
                    action={<MarkBadge result={answer} />}
                >
                    <AnswerReview item={item} result={answer} />
                </QuestionBlock>
            );
        const text = answer.text ?? '';
        if (stateOf(answer) === 'graded')
            return (
                <EssayFeedback
                    text={text}
                    grading={answer.grading!}
                    part={partName(section.partCode)}
                />
            );
        return (
            <View style={styles.essay}>
                {!!text && <Essay text={text} />}
                <EssayGrading
                    result={result}
                    question={answer}
                    offline={offline}
                />
                <GradingUses result={result} />
            </View>
        );
    }
    return (
        <View style={[styles.page, { paddingBottom: bottom }]}>
            <View style={[styles.bar, { paddingTop: top + space(1) }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={attempt('close')}
                    onPress={() => router.back()}
                    testID="exit"
                    style={styles.exit}
                >
                    <X size={26} color={colors.foreground} />
                </Pressable>
                <Text
                    variant="label"
                    numberOfLines={1}
                    accessibilityRole="header"
                    style={styles.title}
                >
                    {t('titleOf', { title: paper.title })}
                </Text>
            </View>
            {(sections.length > 1 || count > 0) && (
                <View style={styles.choices}>
                    {sections.length > 1 && (
                        <Chips
                            label={attempt('parts')}
                            value={section.id}
                            onChange={openPart}
                            items={sections.map(({ id, partCode, skill }) => ({
                                value: id,
                                text: partName(
                                    partCode,
                                    skill !== sections[0].skill,
                                ),
                            }))}
                        />
                    )}
                    {count > 0 && (
                        <Segments
                            label={t('filter')}
                            value={show}
                            onChange={setShow}
                            items={[
                                { value: 'all', text: t('all') },
                                {
                                    value: 'missed',
                                    text: t('missed', { count: plain(count) }),
                                },
                            ]}
                        />
                    )}
                </View>
            )}
            <SectionView
                key={section.id}
                section={shown}
                first="questions"
                renew={renew}
                renderQuestion={question}
                after={<Transcript text={own?.transcript} />}
                afterGroup={({ id }) => (
                    <Transcript
                        text={
                            own?.groups.find(({ groupId }) => groupId === id)
                                ?.transcript
                        }
                    />
                )}
            />
        </View>
    );
}

function Transcript({ text }: { text?: string | null }) {
    const t = useTranslations('practice.review');
    if (!text?.trim()) return null;
    return (
        <Folded label={t('transcript')}>
            <Markdown>{text}</Markdown>
        </Folded>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(2),
        paddingLeft: space(2),
        paddingRight: space(4),
        paddingBottom: space(1),
    },
    exit: {
        width: touch,
        height: touch,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: { flex: 1 },
    choices: {
        gap: space(2),
        paddingHorizontal: space(5),
        paddingBottom: space(2),
    },
    essay: { gap: space(5) },
});
