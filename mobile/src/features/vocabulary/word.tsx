import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import {
    answerOf,
    promptOf,
} from '../../../../frontend/src/features/vocabulary/utils/choices';
import { Check, TriangleAlert, X } from '~/components/icons';
import { Panel } from '~/components/panel';
import { Text } from '~/components/text';
import { colors, radius, space } from '~/theme';
import type { Direction, VocabCard } from './api';

/** Long text gets smaller instead of pushing everything else off the screen. */
const sizeOf = (text: string) =>
    text.length > 120 ? 'lead' : text.length > 40 ? 'h3' : 'h1';

/** What is asked. In Vietnamese it leaves out whatever would give the word away. */
export function Prompt({
    card,
    direction,
}: {
    card: VocabCard;
    direction: Direction;
}) {
    const text = promptOf(card, direction);
    return (
        <>
            <Text variant={sizeOf(text)} center>
                {text}
            </Text>
            {direction === 'EN_VI' && <Sound card={card} />}
        </>
    );
}

function Sound({ card: { ipa, partOfSpeech, level } }: { card: VocabCard }) {
    const line = [partOfSpeech, ipa, level].filter(Boolean).join(' · ');
    return (
        !!line && (
            <Text color="mutedForeground" center>
                {line}
            </Text>
        )
    );
}

/** The other side, with everything the card says about the word. */
export function CardAnswer({
    card,
    direction,
}: {
    card: VocabCard;
    direction: Direction;
}) {
    const t = useTranslations('vocabulary.card');
    const text = answerOf(card, direction);
    const source = [card.sourceSentence, card.sourceRef]
        .filter(Boolean)
        .join(' — ');
    const facts = [
        card.collocations.length > 0 &&
            t('goesWith', { list: card.collocations.join(' · ') }),
        ...(['wordFamily', 'synonyms', 'antonyms'] as const).map(
            (name) =>
                card[name].length > 0 &&
                t(`list.${name}`, { list: card[name].join(' · ') }),
        ),
        source && t('list.source', { text: source }),
    ].filter((fact) => typeof fact === 'string' && fact !== '');
    return (
        <>
            <Text
                variant={text.length > 120 ? 'lead' : 'h2'}
                color="brandText"
                center
            >
                {text}
            </Text>
            {direction === 'VI_EN' && <Sound card={card} />}
            <Example card={card} center />
            {facts.map((fact) => (
                <Text
                    key={fact as string}
                    variant="caption"
                    color="mutedForeground"
                    center
                >
                    {fact}
                </Text>
            ))}
        </>
    );
}

/** Nothing when the card has no example. */
export const Example = ({
    card: { exampleEn, exampleVi },
    center,
}: {
    card: VocabCard;
    center?: boolean;
}) => (
    <>
        {!!exampleEn && <Text center={center}>{exampleEn}</Text>}
        {!!exampleVi && (
            <Text variant="caption" color="mutedForeground" center={center}>
                {exampleVi}
            </Text>
        )}
    </>
);

/** Right, nearly or wrong, in a shape and words and not only in a colour. Read out when it appears. */
export function Verdict({
    right,
    near,
    children,
}: {
    right: boolean;
    /** Right, but for a slip. */
    near?: boolean;
    children: ReactNode;
}) {
    const [Icon, color] = near
        ? ([TriangleAlert, 'warning'] as const)
        : right
          ? ([Check, 'success'] as const)
          : ([X, 'destructive'] as const);
    return (
        <View
            accessibilityLiveRegion="polite"
            style={[
                styles.verdict,
                { backgroundColor: colors[`${color}Soft`] },
            ]}
        >
            <Icon size={22} color={colors[color]} />
            <View style={styles.words}>{children}</View>
        </View>
    );
}

/** Words with their meanings, at the end of a round. */
export const WordList = ({
    title,
    cards,
}: {
    title: string;
    cards: VocabCard[];
}) =>
    cards.length > 0 && (
        <Panel>
            <Text variant="h3">{title}</Text>
            {cards.map((card) => (
                <View key={card.id} accessible>
                    <Text variant="strong">{card.term}</Text>
                    <Text color="mutedForeground">{card.meaningVi}</Text>
                </View>
            ))}
        </Panel>
    );

const styles = StyleSheet.create({
    verdict: {
        flexDirection: 'row',
        gap: space(3),
        padding: space(4),
        borderRadius: radius.md,
    },
    words: { flex: 1, gap: space(1) },
});
