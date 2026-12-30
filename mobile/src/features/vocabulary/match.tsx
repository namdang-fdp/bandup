import { useEffect, useEffectEvent, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import {
    pickPairs,
    tilesFor,
} from '../../../../frontend/src/features/vocabulary/utils/match';
import { Bu } from '~/components/bu';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Timer } from '~/components/icons';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, radius, space, touch } from '~/theme';
import { saveMatchRecord, type VocabCard } from './api';
import { useAnswerTime, useDeckAction } from './hooks';
import { deckKey } from './keys';
import { StudyFrame } from './study-frame';
import type { Study } from './study';
import { Flip } from './study';
import { WordList } from './word';

type Game = { pairs: VocabCard[]; best: number | null };
/** `ms` is missing when the app was left during the game. */
type Result = { ms?: number; missed: VocabCard[] };

/** Pairing words with their meanings against the clock. Nothing here counts as a review. */
export function Match({ study }: { study: Study }) {
    const t = useTranslations('vocabulary');
    const { deck, cards } = study;
    const [played, setPlayed] = useState(new Set<string>());
    const [game, setGame] = useState<Game | null>(null);
    const [result, setResult] = useState<Result | null>(null);
    const [studying, setStudying] = useState(0);
    const best = deck.matchBestMs;
    const exit = t('study.exit');

    function start() {
        const pairs = pickPairs(cards, played);
        // Everything was played once: start over with all of them.
        const fresh = pairs.some(({ id }) => !played.has(id));
        setPlayed(
            new Set([...(fresh ? played : []), ...pairs.map(({ id }) => id)]),
        );
        setGame({ pairs, best });
        setResult(null);
    }
    if (studying && result)
        return (
            <Flip
                key={studying}
                study={{
                    ...study,
                    direction: 'EN_VI',
                    cards: cards.filter((card) =>
                        result.missed.some(({ id }) => id === card.id),
                    ),
                    again: () => setStudying(studying + 1),
                }}
            />
        );
    if (game && result)
        return (
            <Done
                exit={exit}
                deckId={deck.id}
                {...result}
                best={game.best}
                onStudy={() => setStudying(1)}
                onAgain={start}
            />
        );
    if (game)
        return (
            <StudyFrame exit={exit} aside={<Clock />}>
                <Board pairs={game.pairs} onDone={setResult} />
            </StudyFrame>
        );
    return (
        <StudyFrame
            exit={exit}
            foot={
                <Button onPress={start} testID="start">
                    {t('match.start')}
                </Button>
            }
        >
            <View style={styles.middle}>
                <Bu face="wow" size={150} />
                <Text variant="h2" center>
                    {t('modes.match.name')}
                </Text>
                <Text variant="lead" color="mutedForeground" center>
                    {t('match.rules')}
                </Text>
                {best !== null && (
                    <Text variant="strong">
                        {t('match.best', { seconds: best / 1000 })}
                    </Text>
                )}
            </View>
        </StudyFrame>
    );
}

/** Only to look at: the board measures the time that counts. */
function Clock() {
    const t = useTranslations('vocabulary.match');
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        const start = performance.now();
        const timer = setInterval(
            () => setSeconds(Math.floor((performance.now() - start) / 1000)),
            250,
        );
        return () => clearInterval(timer);
    }, []);
    return (
        <View
            accessible
            accessibilityRole="timer"
            accessibilityLabel={t('time')}
            style={styles.clock}
        >
            <Timer size={20} color={colors.foreground} />
            <Text variant="h3" style={styles.digits}>
                {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, '0')}
            </Text>
        </View>
    );
}

/** Sixteen tiles, all face up: eight words and eight meanings. Two in a row fit their text on a phone. */
function Board({
    pairs,
    onDone,
}: {
    pairs: VocabCard[];
    onDone: (result: Result) => void;
}) {
    const t = useTranslations('vocabulary.match');
    const [tiles] = useState(() => tilesFor(pairs));
    const [picked, setPicked] = useState<number | null>(null);
    const [paired, setPaired] = useState<string[]>([]);
    const [missed, setMissed] = useState<VocabCard[]>([]);
    const [wrong, setWrong] = useState<number[]>([]);
    const time = useAnswerTime();

    function pick(place: number) {
        const { card, side } = tiles[place];
        const first = picked === null ? null : tiles[picked];
        if (picked === null || !first || first.side === side) {
            setPicked(place === picked ? null : place);
            setWrong([]);
            return;
        }
        setPicked(null);
        if (first.card.id === card.id) {
            const now = [...paired, card.id];
            setPaired(now);
            setWrong([]);
            if (now.length === pairs.length) onDone({ ms: time(), missed });
            return;
        }
        const asked = side === 'term' ? card : first.card;
        if (!missed.includes(asked)) setMissed([...missed, asked]);
        setWrong([picked, place]);
    }
    return (
        <>
            <View accessibilityLabel={t('board')} style={styles.board}>
                {tiles.map(({ card, side }, place) => {
                    const done = paired.includes(card.id);
                    return (
                        <Pressable
                            key={`${card.id}.${side}`}
                            accessibilityRole="button"
                            accessibilityState={{
                                selected: place === picked,
                                disabled: done,
                            }}
                            accessibilityLabel={
                                done
                                    ? `${card[side]}, ${t('paired')}`
                                    : undefined
                            }
                            disabled={done}
                            onPress={() => pick(place)}
                            style={[
                                styles.tile,
                                side === 'meaningVi' && styles.meaning,
                                place === picked && styles.picked,
                                wrong.includes(place) && styles.wrong,
                                done && styles.done,
                            ]}
                        >
                            <Text
                                variant={side === 'term' ? 'label' : 'caption'}
                                center
                                numberOfLines={3}
                            >
                                {card[side]}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
            <Text
                variant="strong"
                center
                accessibilityLiveRegion="polite"
                color={wrong.length ? 'destructive' : 'foreground'}
            >
                {wrong.length
                    ? t('wrong')
                    : paired.length
                      ? t('right', { left: pairs.length - paired.length })
                      : ' '}
            </Text>
        </>
    );
}

/** The time of one game, and the words that were paired wrongly. */
function Done({
    exit,
    deckId,
    ms,
    missed,
    best,
    onStudy,
    onAgain,
}: Result & {
    exit: string;
    deckId: string;
    /** Before this game. */
    best: number | null;
    onStudy: () => void;
    onAgain: () => void;
}) {
    const t = useTranslations('vocabulary');
    const message = useErrorMessage();
    const save = useDeckAction(
        (ms: number) => saveMatchRecord(deckId, ms),
        deckKey(deckId),
    );
    const isRecord = ms !== undefined && (best === null || ms < best);
    const keep = useEffectEvent(() => {
        if (isRecord) save.mutate(ms);
    });
    useEffect(() => keep(), []);
    return (
        <StudyFrame
            exit={exit}
            foot={
                <>
                    {missed.length > 0 && (
                        <Button variant="secondary" onPress={onStudy}>
                            {t('match.study')}
                        </Button>
                    )}
                    <Button onPress={onAgain}>{t('match.again')}</Button>
                </>
            }
        >
            <View style={styles.middle}>
                <Bu face="celebrate" size={150} />
                <Text variant="h2" center>
                    {ms === undefined
                        ? t('match.doneUntimed')
                        : t('match.doneTitle', { seconds: ms / 1000 })}
                </Text>
                <Text variant="lead" color="mutedForeground" center>
                    {ms === undefined
                        ? t('match.away')
                        : isRecord
                          ? t('match.record')
                          : t('match.notRecord', { seconds: best! / 1000 })}
                </Text>
            </View>
            {save.error && ms !== undefined && (
                <FormError
                    action={
                        <Button
                            variant="link"
                            busy={save.isPending}
                            onPress={() => save.mutate(ms)}
                        >
                            {t('study.retry')}
                        </Button>
                    }
                >
                    {t('match.notSaved', { reason: message(save.error) })}
                </FormError>
            )}
            <WordList
                title={t('match.missed', { count: missed.length })}
                cards={missed}
            />
        </StudyFrame>
    );
}

const styles = StyleSheet.create({
    middle: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space(3),
    },
    clock: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
    digits: { fontVariant: ['tabular-nums'] },
    board: {
        flexGrow: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space(2),
    },
    tile: {
        flexBasis: '45%',
        flexGrow: 1,
        minHeight: touch + 8,
        justifyContent: 'center',
        paddingHorizontal: space(2),
        paddingVertical: space(2),
        borderRadius: radius.md,
        borderWidth: 2,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    meaning: { backgroundColor: colors.muted },
    picked: { borderColor: colors.primary, backgroundColor: colors.brandSoft },
    wrong: {
        borderColor: colors.destructive,
        backgroundColor: colors.destructiveSoft,
    },
    done: {
        borderColor: colors.success,
        backgroundColor: colors.successSoft,
        opacity: 0.35,
    },
});
