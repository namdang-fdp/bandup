import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslations } from 'use-intl';
import type { ExamCode } from '../../../../../frontend/src/lib/exam/exam-structure';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Square, SquareCheck } from '~/components/icons';
import { Failure, Load } from '~/components/load';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import type { TestParts } from '~/features/tests/api';
import { useParts, useStart } from '~/features/tests/hooks';
import { nameOf } from '~/features/tests/library';
import { secondsOf } from '~/features/tests/questions';
import { scopeOf } from '~/features/tests/scope';
import { ApiError } from '../../../../../frontend/src/lib/api/errors';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { usePartName } from '~/lib/use-part-name';
import { colors, radius, space, touch } from '~/theme';

/** Before a test: which of its parts, and with or without a clock. */
export default function StartPage() {
    const { id, exam, part } = useLocalSearchParams<{
        id: string;
        exam: ExamCode;
        part: string;
    }>();
    const query = useParts(exam);
    return (
        <Screen edges={['bottom']}>
            <Load query={query}>
                {(tests) => {
                    const test = tests.find(({ testId }) => testId === id);
                    return test ? (
                        <Start test={test} exam={exam} first={part} />
                    ) : (
                        <Failure error={new ApiError(404, 'TEST_NOT_OPEN')} />
                    );
                }}
            </Load>
        </Screen>
    );
}

function Start({
    test,
    exam,
    first,
}: {
    test: TestParts;
    exam: ExamCode;
    first: string;
}) {
    const t = useTranslations('practice.start');
    const app = useTranslations('app.tests');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const partName = usePartName();
    const start = useStart();
    const skill =
        test.parts.find(({ sectionId }) => sectionId === first)?.skill ??
        test.parts[0].skill;
    const parts = test.parts.filter((part) => part.skill === skill);
    const [chosen, choose] = useState([first]);
    const [timed, setTimed] = useState(false);
    const picked = parts.filter(({ sectionId }) => chosen.includes(sectionId));
    const seconds = picked.reduce(
        (sum, part) => sum + secondsOf(exam, part),
        0,
    );
    const minutes = Math.round(seconds / 60);
    const whole = scopeOf(
        exam,
        picked.map(({ partCode }) => partCode),
    ).some((scope) => scope.whole);
    return (
        <>
            <View>
                <Text variant="h2">{test.title}</Text>
                <Text color="mutedForeground">
                    {`${exam} · ${content(`skill.${skill}`)}`}
                </Text>
            </View>
            <View style={styles.parts}>
                {parts.map((part) => {
                    const checked = chosen.includes(part.sectionId);
                    const Box = checked ? SquareCheck : Square;
                    const name = nameOf(part);
                    return (
                        <Pressable
                            key={part.sectionId}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            onPress={() =>
                                choose(
                                    checked
                                        ? chosen.filter(
                                              (id) => id !== part.sectionId,
                                          )
                                        : [...chosen, part.sectionId],
                                )
                            }
                            testID={`part-${part.partCode}`}
                            style={[styles.part, checked && styles.chosen]}
                        >
                            <Box
                                size={24}
                                color={
                                    checked
                                        ? colors.primary
                                        : colors.mutedForeground
                                }
                            />
                            <View style={styles.words}>
                                <Text variant="strong">
                                    {partName(part.partCode)}
                                    {name && `: ${name}`}
                                </Text>
                                <Text variant="caption" color="mutedForeground">
                                    {[
                                        app('minutes', {
                                            minutes: Math.round(
                                                secondsOf(exam, part) / 60,
                                            ),
                                        }),
                                        ...part.questionTypes.map((type) =>
                                            content(`type.${type}`),
                                        ),
                                    ].join(' · ')}
                                </Text>
                            </View>
                        </Pressable>
                    );
                })}
            </View>
            <View style={styles.timer}>
                <View style={styles.words}>
                    <Text variant="strong">{t('timer')}</Text>
                    <Text variant="caption" color="mutedForeground">
                        {t('timerText', { minutes })}
                    </Text>
                </View>
                <Switch
                    accessibilityLabel={t('timer')}
                    value={timed}
                    onValueChange={setTimed}
                    trackColor={{ true: colors.primary, false: colors.input }}
                    thumbColor={colors.card}
                    testID="timer"
                    style={styles.switch}
                />
            </View>
            {skill !== 'WRITING' && (
                <Text variant="caption" color="mutedForeground">
                    {whole
                        ? t('scaled', { skills: content(`skill.${skill}`) })
                        : t('onlyRaw')}
                </Text>
            )}
            <FormError>{start.error ? message(start.error) : ''}</FormError>
            <Button
                disabled={!picked.length}
                busy={start.isPending || start.isSuccess}
                onPress={() =>
                    start.mutate({
                        testId: test.testId,
                        sectionIds: picked.map(({ sectionId }) => sectionId),
                        ...(timed && {
                            timeLimitSeconds: Math.max(60, seconds),
                        }),
                    })
                }
                testID="start"
            >
                {t(picked.length ? 'start' : 'nothing')}
            </Button>
        </>
    );
}

const styles = StyleSheet.create({
    parts: { gap: space(2.5) },
    part: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch + 8,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    chosen: { borderColor: colors.primary, backgroundColor: colors.brandSoft },
    words: { flex: 1 },
    timer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch,
    },
    switch: { minHeight: touch },
});
