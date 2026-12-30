import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import type { Need } from '../../../../frontend/src/features/vocabulary/utils/playable';
import {
    Keyboard,
    Layers,
    ListChecks,
    Lock,
    Puzzle,
    TextCursorInput,
    type LucideIcon,
} from '~/components/icons';
import { Text } from '~/components/text';
import { colors, radius, shadow, space } from '~/theme';
import type { Deck, Direction } from './api';
import { usePlayable } from './hooks';

export type Mode = 'flip' | 'choice' | 'type' | 'cloze' | 'match';
/** `oneWay`: always asked in the same direction. */
export const modes: Record<
    Mode,
    { icon: LucideIcon; need?: Need; oneWay?: Direction }
> = {
    flip: { icon: Layers },
    choice: { icon: ListChecks, need: 'options' },
    type: { icon: Keyboard, oneWay: 'VI_EN' },
    cloze: { icon: TextCursorInput, need: 'example', oneWay: 'VI_EN' },
    match: { icon: Puzzle, need: 'pairs', oneWay: 'EN_VI' },
};

/** The ways to study a deck. The first one is wide, because it always works. */
export const Modes = ({
    deck,
    direction,
}: {
    deck: Deck;
    direction: Direction;
}) => (
    <View style={styles.modes}>
        {(Object.keys(modes) as Mode[]).map((mode) => (
            <Tile key={mode} mode={mode} deck={deck} direction={direction} />
        ))}
    </View>
);

function Tile({
    mode,
    deck,
    direction,
}: {
    mode: Mode;
    deck: Deck;
    direction: Direction;
}) {
    const t = useTranslations('vocabulary.modes');
    const { icon, need, oneWay } = modes[mode];
    const total = deck.items.length;
    const count = usePlayable(deck.items, oneWay ?? direction, need).size;
    const locked = !count;
    const Icon = locked ? Lock : icon;
    const first = mode === 'flip';
    const text =
        locked && need
            ? t(`locked.${need}`)
            : mode === 'match' && deck.matchBestMs !== null
              ? t('match.best', { seconds: deck.matchBestMs / 1000 })
              : mode === 'cloze' && count < total
                ? t('cloze.some', { count, total })
                : t(`${mode}.text`);
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: locked }}
            disabled={locked}
            testID={`mode-${mode}`}
            onPress={() =>
                router.push({
                    pathname: '/deck/[id]/[mode]',
                    params: { id: deck.id, mode, direction },
                })
            }
            style={({ pressed }) => [
                styles.tile,
                first ? styles.first : styles.half,
                locked && styles.locked,
                pressed && styles.pressed,
            ]}
        >
            <Icon
                size={26}
                color={
                    first
                        ? colors.primaryForeground
                        : locked
                          ? colors.mutedForeground
                          : colors.brandText
                }
            />
            <View style={first && styles.words}>
                <Text
                    variant="h3"
                    color={first ? 'primaryForeground' : 'foreground'}
                >
                    {t(`${mode}.name`)}
                </Text>
                <Text
                    variant="caption"
                    color={first ? 'primaryForeground' : 'mutedForeground'}
                >
                    {text}
                </Text>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    modes: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
    tile: {
        gap: space(2),
        padding: space(4),
        borderRadius: radius.lg,
        backgroundColor: colors.card,
        ...shadow.card,
    },
    first: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(4),
        backgroundColor: colors.primary,
    },
    half: { flexBasis: '45%', flexGrow: 1 },
    locked: { backgroundColor: colors.muted, boxShadow: undefined },
    pressed: { opacity: 0.75 },
    words: { flex: 1 },
});
