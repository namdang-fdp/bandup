import Storage from 'expo-sqlite/kv-store';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { normalize } from '../../../../frontend/src/features/practice/utils/words';
import { Button } from '~/components/button';
import { Segments } from '~/components/choices';
import { FormError } from '~/components/form-error';
import { Eye } from '~/components/icons';
import { Text } from '~/components/text';
import { createStore, useStore } from '~/lib/store';
import { space } from '~/theme';
import type {
    ClipDetail,
    Difficulty,
    OpenSentence,
    SentenceResult,
} from './api';
import { Pill } from './pill';
import { Tile } from './tile';
import { looks, WordBoxes } from './word-boxes';

/** What is being typed in one sentence, and the words the learner had shown. */
export type Draft = { typed: string[]; revealed: number[] };
/** A sentence written down during this visit. */
export type Saved = { text: string; typed: string[]; result: SentenceResult };

const difficulties = ['EASY', 'MEDIUM', 'HARD'] as const;
const key = 'dictation-difficulty';
/** The last choice, on this phone. */
const difficultyStore = createStore<Difficulty>(
    difficulties.find((one) => one === Storage.getItemSync(key)) ?? 'MEDIUM',
);
const chooseDifficulty = (difficulty: Difficulty) => {
    Storage.setItemSync(key, difficulty);
    difficultyStore.set(difficulty);
};
export const chosenDifficulty = difficultyStore.get;

/** The boxes of one sentence, and the buttons that go with them. */
export function useWriting({
    sentence: { words: said, givenOnEasy, givenOnMedium },
    draft,
    onDraft,
    busy,
    onSend,
}: {
    sentence: OpenSentence;
    draft?: Draft;
    onDraft: (draft: Draft) => void;
    busy: boolean;
    onSend: (draft: Draft) => void;
}) {
    const t = useTranslations('practice.dictation');
    const difficulty = useStore(difficultyStore);
    const words = said.map(({ text }) => text);
    const { typed, revealed } = draft ?? {
        typed: words.map(() => ''),
        revealed: [],
    };
    const given = { EASY: givenOnEasy, MEDIUM: givenOnMedium, HARD: [] };
    const fixed = new Map([
        ...revealed.map((i) => [i, 'REVEALED'] as const),
        ...given[difficulty].map((i) => [i, 'GIVEN'] as const),
    ]);
    const toType = words.map((_, i) => i).filter((i) => !fixed.has(i));
    const blanks = toType.filter((i) => !normalize(typed[i]));
    const wrong = toType.filter(
        (i) => normalize(typed[i]) !== normalize(words[i]),
    );
    const [chosen, setChosen] = useState<number>();
    const active =
        chosen !== undefined && !fixed.has(chosen)
            ? chosen
            : (blanks.find((i) => i > (chosen ?? -1)) ??
              blanks[0] ??
              toType.at(-1) ??
              -1);
    return {
        difficulty,
        words,
        typed,
        fixed,
        active,
        busy,
        activate: setChosen,
        change: (typed: string[]) => onDraft({ typed, revealed }),
        /** Nothing left to show. */
        complete: !wrong.length,
        reveal() {
            // The one being typed, unless it is right already. Then the next one that is not.
            const target = wrong.find((i) => i >= active) ?? wrong[0];
            if (target === undefined || busy) return;
            onDraft({
                typed: typed.with(target, ''),
                revealed: [...revealed, target],
            });
            setChosen(target);
        },
        finish() {
            if (busy) return;
            const send = () => onSend({ typed, revealed });
            if (!blanks.length) return send();
            Alert.alert(
                t('blankTitle', { count: blanks.length }),
                t('blankText'),
                [
                    { text: t('blankCancel'), style: 'cancel' },
                    { text: t('finish'), onPress: send },
                ],
                { cancelable: true },
            );
        },
    };
}
type Writing = ReturnType<typeof useWriting>;

export function Boxes({
    writing: { difficulty, reveal, complete, busy, ...writing },
    error,
}: {
    writing: Writing;
    error?: string;
}) {
    const t = useTranslations('practice.dictation');
    return (
        <>
            <WordBoxes
                words={writing.words}
                typed={writing.typed}
                fixed={writing.fixed}
                active={writing.active}
                readOnly={busy}
                onChange={writing.change}
                onActive={writing.activate}
                onFinish={writing.finish}
            />
            <View style={styles.reveal}>
                <Button
                    variant="link"
                    icon={Eye}
                    disabled={busy || complete}
                    onPress={reveal}
                    testID="reveal"
                >
                    {t('reveal')}
                </Button>
                <Text
                    variant="caption"
                    color="mutedForeground"
                    style={styles.note}
                >
                    {t('revealNote')}
                </Text>
            </View>
            <Segments
                label={t('difficulty')}
                value={difficulty}
                onChange={chooseDifficulty}
                items={difficulties.map((value) => ({ value, text: t(value) }))}
            />
            <FormError>{error}</FormError>
        </>
    );
}

/** Which words were right, or only the score when that was in an earlier visit. */
export function Written({
    sentence: { words, translation },
    saved,
    earlier,
}: {
    sentence: OpenSentence;
    saved?: Saved;
    earlier: ClipDetail['sentences'][number]['dictation'];
}) {
    const t = useTranslations('practice.dictation');
    const score = saved?.result.score ?? earlier!.lastScore;
    const best = saved?.result.bestScore ?? earlier!.bestScore;
    return (
        <>
            <View style={styles.pills} accessibilityLiveRegion="polite">
                <Pill score={score}>
                    {saved
                        ? t('score', {
                              correct: saved.result.correctWords,
                              total: saved.result.scoredWords,
                          })
                        : t('last', { score })}
                </Pill>
                {best > score && <Pill>{t('best', { score: best })}</Pill>}
            </View>
            <View style={styles.words}>
                {words.map(({ text, ipa }, i) => {
                    const status = saved?.result.words[i];
                    const look = status
                        ? looks[status]
                        : ({ ground: 'muted', text: 'foreground' } as const);
                    return (
                        <View
                            key={i}
                            accessible
                            accessibilityLabel={[
                                text,
                                status && t(status),
                                status === 'WRONG' &&
                                    `${t('youTyped')} ${saved!.typed[i] || t('empty')}`,
                            ]
                                .filter(Boolean)
                                .join(', ')}
                        >
                            <Tile look={look}>
                                <Text variant="lead" color={look.text}>
                                    {text}
                                </Text>
                                {!!ipa && (
                                    <Text
                                        variant="caption"
                                        color="mutedForeground"
                                    >
                                        /{ipa}/
                                    </Text>
                                )}
                                {status === 'WRONG' && (
                                    <Text
                                        variant="caption"
                                        color="destructive"
                                        style={
                                            !!saved!.typed[i] && styles.typed
                                        }
                                    >
                                        {saved!.typed[i] || t('empty')}
                                    </Text>
                                )}
                            </Tile>
                        </View>
                    );
                })}
            </View>
            {!!translation && (
                <Text color="mutedForeground">{translation}</Text>
            )}
        </>
    );
}

const styles = StyleSheet.create({
    reveal: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
    note: { flexShrink: 1 },
    pills: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: space(2),
    },
    words: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
    typed: { textDecorationLine: 'line-through' },
});
