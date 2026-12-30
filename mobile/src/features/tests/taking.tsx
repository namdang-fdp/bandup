import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import {
    AppState,
    KeyboardAvoidingView,
    Pressable,
    StyleSheet,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Chips } from '~/components/choices';
import { Flag, X } from '~/components/icons';
import { Text } from '~/components/text';
import { toast } from '~/components/toast';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { useIsPast } from '~/lib/use-countdown';
import { useKeyboardShown } from '~/lib/use-keyboard-shown';
import { usePartName } from '~/lib/use-part-name';
import { colors, radius, space, touch } from '~/theme';
import { AnswerField, EssayField } from './answer-field';
import { submitAttempt, type Attempt, type Paper } from './api';
import { Countdown } from './countdown';
import { attemptKey, attemptsKey, resultKey } from './keys';
import { countOf, isAnswered, questionsOf, type Item } from './questions';
import { SaveState, Unsaved } from './save-state';
import { QuestionBlock, SectionView } from './section-view';
import { graceMs, handIn, phaseOf, Unsent } from './submit';
import { SubmitSheet } from './submit-sheet';
import { TimeUpSheet } from './time-up-sheet';
import { useDrafts } from './use-drafts';

/** Takes a test. Whenever the learner leaves, every answer stays and the attempt goes on. */
export function Taking({
    attempt,
    paper,
    renew,
}: {
    attempt: Attempt;
    paper: Paper;
    renew: () => Promise<unknown>;
}) {
    const t = useTranslations('practice.attempt');
    const say = useTranslations('practice.toast.timeUp');
    const app = useTranslations('app.tests');
    const message = useErrorMessage();
    const partName = usePartName();
    const queries = useQueryClient();
    const { top, bottom } = useSafeAreaInsets();
    const typing = useKeyboardShown();
    const saving = useDrafts(attempt);
    const { answers, stored, change } = saving;

    const { sections } = paper;
    const all = sections.flatMap(questionsOf);
    // Where the last visit ended is not known, so the first part with an open question it is.
    const [partId, openPart] = useState(
        () =>
            (
                sections.find((section) =>
                    questionsOf(section).some(
                        ({ id }) => !isAnswered(answers.get(id)),
                    ),
                ) ?? sections[0]
            ).id,
    );
    const section = sections.find(({ id }) => id === partId)!;
    const items = questionsOf(section);
    const [target, setTarget] = useState<{ id: string }>();
    const [asking, ask] = useState(false);

    const { deadlineAt } = attempt;
    const refusedAt =
        deadlineAt && new Date(Date.parse(deadlineAt) + graceMs).toISOString();
    const pastDeadline = useIsPast(deadlineAt);
    const pastGrace = useIsPast(refusedAt);
    const [openedLate] = useState(pastDeadline);
    const { phase, late, missed } = phaseOf({
        pastDeadline,
        pastGrace,
        openedLate,
        state: saving.state,
        unsent: saving.pending,
        stored,
    });

    const submit = useMutation({
        mutationFn: () =>
            handIn({
                late,
                flush: saving.flush,
                submit: () => submitAttempt(attempt.id),
            }),
        onSuccess: (result) => {
            saving.clear();
            if (phase === 'ending')
                toast({ title: say('title'), text: say('text') });
            queries.setQueryData(resultKey(attempt.id), result);
            void queries.invalidateQueries({
                queryKey: attemptKey(attempt.id),
                refetchType: 'none',
            });
            void queries.invalidateQueries({ queryKey: attemptsKey });
            router.replace(`/attempt/${attempt.id}/result`);
        },
    });
    const busy = submit.isPending || submit.isSuccess;
    const onTimeUp = useEffectEvent(() => {
        if (phase === 'ending' && !busy) submit.mutate();
    });
    const allSent = !saving.pending.size;
    useEffect(() => {
        if (phase !== 'ending') return;
        onTimeUp();
        // Tried again until it works: the learner cannot do anything else now.
        const timer = setInterval(() => onTimeUp(), 10_000);
        const listener = AppState.addEventListener('change', (state) => {
            if (state === 'active') onTimeUp();
        });
        return () => {
            clearInterval(timer);
            listener.remove();
        };
    }, [phase, allSent]);

    const problem =
        submit.error instanceof Unsent
            ? t('unsent', { count: saving.pending.size })
            : submit.error
              ? message(submit.error)
              : undefined;
    const done = (list: Item[]) =>
        countOf(list.filter(({ id }) => isAnswered(answers.get(id))));

    function goTo(id: string) {
        ask(false);
        openPart(
            sections.find((part) =>
                questionsOf(part).some((item) => item.id === id),
            )!.id,
        );
        setTarget({ id });
    }

    return (
        <KeyboardAvoidingView behavior="padding" style={styles.page}>
            <View style={[styles.bar, { paddingTop: top + space(1) }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={app('leave')}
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
                    {paper.title}
                </Text>
                <SaveState state={saving.state} />
                {deadlineAt && <Countdown deadlineAt={deadlineAt} />}
            </View>
            {phase === 'open' && <Unsaved {...saving} />}
            {sections.length > 1 && !typing && (
                <View style={styles.parts}>
                    <Chips
                        label={t('parts')}
                        value={partId}
                        onChange={(id) => {
                            setTarget(undefined);
                            openPart(id);
                        }}
                        items={sections.map(({ id, partCode }) => ({
                            value: id,
                            text: partName(
                                partCode,
                                sections.some(
                                    ({ skill }) => skill !== section.skill,
                                ),
                            ),
                        }))}
                    />
                </View>
            )}
            <SectionView
                key={section.id}
                section={section}
                renew={renew}
                target={target}
                done={done(items)}
                editor={
                    section.skill === 'WRITING' &&
                    items.map((item) => (
                        <EssayField
                            key={item.id}
                            item={item}
                            value={answers.get(item.id)}
                            onChange={(patch) => change(item.id, patch)}
                        />
                    ))
                }
                renderQuestion={(item) => (
                    <QuestionBlock
                        item={item}
                        renew={renew}
                        action={
                            <Mark
                                label={item.label}
                                marked={!!answers.get(item.id)?.markedForReview}
                                onChange={(markedForReview) =>
                                    change(item.id, { markedForReview })
                                }
                            />
                        }
                    >
                        <AnswerField
                            item={item}
                            value={answers.get(item.id)}
                            onChange={(patch) => change(item.id, patch)}
                        />
                    </QuestionBlock>
                )}
            />
            {!typing && (
                <View
                    style={[styles.foot, { paddingBottom: bottom + space(3) }]}
                >
                    <Text variant="strong" style={styles.count}>
                        {t('ofAll', { done: done(all), total: countOf(all) })}
                    </Text>
                    <Button
                        onPress={() => {
                            submit.reset();
                            ask(true);
                        }}
                        testID="submit"
                    >
                        {t('submit')}
                    </Button>
                </View>
            )}
            <SubmitSheet
                open={asking && phase === 'open'}
                onClose={() => ask(false)}
                paper={paper}
                answers={answers}
                error={problem}
                busy={busy}
                onSubmit={() => submit.mutate()}
                onQuestion={goTo}
            />
            <TimeUpSheet
                phase={phase}
                paper={paper}
                answers={answers}
                stored={stored}
                missed={missed}
                refusedAt={refusedAt}
                // While it still tries by itself, the sheet says how many are missing.
                error={
                    phase === 'ending' && submit.error instanceof Unsent
                        ? undefined
                        : problem
                }
                busy={busy}
                onSubmit={() => submit.mutate()}
                onLeave={router.back}
            />
        </KeyboardAvoidingView>
    );
}

/** Puts a question aside to come back to. */
function Mark({
    label,
    marked,
    onChange,
}: {
    label: string;
    marked: boolean;
    onChange: (marked: boolean) => void;
}) {
    const t = useTranslations('practice.attempt');
    return (
        <Pressable
            accessibilityRole="switch"
            accessibilityLabel={t('markOne', { label })}
            accessibilityState={{ checked: marked }}
            onPress={() => onChange(!marked)}
            testID={`mark-${label}`}
            style={[styles.mark, marked && styles.marked]}
        >
            <Flag
                size={20}
                color={marked ? colors.warning : colors.mutedForeground}
            />
        </Pressable>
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
    parts: { paddingHorizontal: space(5), paddingBottom: space(2) },
    foot: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space(3),
        paddingHorizontal: space(5),
        paddingTop: space(3),
        borderTopWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.background,
    },
    count: { flexShrink: 1 },
    mark: {
        width: touch,
        height: touch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
    },
    marked: { backgroundColor: colors.warningSoft },
});
