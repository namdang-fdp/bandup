import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { Direction, VocabCard } from '../api/decks';
import { answerOf, promptOf } from '../utils/choices';
import { SpeakButton } from './speak-button';

const face =
    'bg-card col-start-1 row-start-1 grid min-w-0 content-center justify-items-center gap-3 rounded-3xl border px-6 py-8 text-center shadow-sm backface-hidden md:px-10';

/** One card that turns over. The back repeats the question above the answer. */
export function FlipCard({
    card,
    direction,
    flipped,
    onFlip,
    focused = false,
    className,
}: {
    card: VocabCard;
    direction: Direction;
    flipped: boolean;
    onFlip: () => void;
    /** Takes the focus when it appears. */
    focused?: boolean;
    className?: string;
}) {
    const t = useTranslations('vocabulary.deck');
    return (
        <div className={cn('relative grid', className)}>
            <button
                type="button"
                autoFocus={focused}
                onClick={onFlip}
                className="focus-visible:ring-ring/50 grid w-full min-w-0 rounded-3xl outline-none perspective-distant focus-visible:ring-[3px]"
            >
                <span
                    aria-live="polite"
                    className={cn(
                        'ease-smooth-out grid min-w-0 transition-transform duration-250 transform-3d motion-reduce:transition-none',
                        flipped && 'rotate-x-180',
                    )}
                >
                    <span aria-hidden={flipped} className={face}>
                        <Prompt card={card} direction={direction} />
                        <span className="text-muted-foreground text-sm">
                            {t('flip')}
                        </span>
                    </span>
                    <span
                        aria-hidden={!flipped}
                        className={cn(face, 'rotate-x-180')}
                    >
                        <Prompt card={card} direction={direction} />
                        <span className="my-1 w-full border-t" />
                        <CardAnswer card={card} direction={direction} />
                    </span>
                </span>
            </button>
            {/* Outside the card, which is a button itself. */}
            {(direction === 'EN_VI' || flipped) && (
                <SpeakButton
                    text={card.term}
                    sound={card.sound}
                    className="absolute top-3 right-3"
                />
            )}
        </div>
    );
}

/** Long text gets smaller instead of pushing everything else off the screen. */
export const wordSize = (text: string) =>
    text.length > 120
        ? 'text-lg'
        : text.length > 40
          ? 'text-2xl'
          : 'text-3xl md:text-4xl';

/** What is asked. In Vietnamese it leaves out whatever would give the word away. */
function Prompt({
    card,
    direction,
}: {
    card: VocabCard;
    direction: Direction;
}) {
    const text = promptOf(card, direction);
    return (
        <>
            <span
                lang={direction === 'EN_VI' ? 'en' : 'vi'}
                className={cn(
                    'font-heading max-w-full leading-tight font-extrabold break-words whitespace-pre-line',
                    wordSize(text),
                )}
            >
                {text}
            </span>
            {direction === 'EN_VI' && <Sound card={card} />}
        </>
    );
}

function Sound({ card: { ipa, partOfSpeech, level } }: { card: VocabCard }) {
    const line = [partOfSpeech, ipa, level].filter(Boolean).join(' · ');
    return (
        line && (
            <span className="text-muted-foreground max-w-full break-words">
                {line}
            </span>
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
    return (
        <>
            <span
                lang={direction === 'EN_VI' ? 'vi' : 'en'}
                className={cn(
                    'font-heading text-brand-text max-w-full leading-snug font-extrabold break-words whitespace-pre-line',
                    text.length > 120 ? 'text-base' : 'text-2xl',
                )}
            >
                {text}
            </span>
            {direction === 'VI_EN' && <Sound card={card} />}
            <Example card={card} />
            {card.collocations.length > 0 && (
                <span className="text-muted-foreground max-w-full text-sm break-words">
                    {t('goesWith', { list: card.collocations.join(' · ') })}
                </span>
            )}
            <WordDetails card={card} />
        </>
    );
}

/** Related words and where the word was met. Nothing when the card says neither. */
export function WordDetails({
    card,
}: {
    card: Pick<
        VocabCard,
        'wordFamily' | 'synonyms' | 'antonyms' | 'sourceSentence' | 'sourceRef'
    >;
}) {
    const t = useTranslations('vocabulary.card');
    const lists = (['wordFamily', 'synonyms', 'antonyms'] as const).filter(
        (name) => card[name].length > 0,
    );
    const source = [card.sourceSentence, card.sourceRef].filter(Boolean);
    return (
        <>
            {lists.map((name) => (
                <span
                    key={name}
                    className="text-muted-foreground max-w-full text-sm break-words"
                >
                    {t(`list.${name}`, { list: card[name].join(' · ') })}
                </span>
            ))}
            {source.length > 0 && (
                <span className="text-muted-foreground max-w-full text-sm break-words whitespace-pre-line">
                    {t('list.source', { text: source.join(' — ') })}
                </span>
            )}
        </>
    );
}

/** Nothing when the card has no example. */
export function Example({
    card,
}: {
    card: Pick<VocabCard, 'exampleEn' | 'exampleVi'>;
}) {
    return (
        <>
            {card.exampleEn && (
                <span
                    lang="en"
                    className="max-w-full break-words whitespace-pre-line"
                >
                    {card.exampleEn}
                </span>
            )}
            {card.exampleVi && (
                <span
                    lang="vi"
                    className="text-muted-foreground max-w-full text-sm break-words whitespace-pre-line"
                >
                    {card.exampleVi}
                </span>
            )}
        </>
    );
}
