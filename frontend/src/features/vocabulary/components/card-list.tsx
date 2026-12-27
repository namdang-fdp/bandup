import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import type { SharedDeck } from '../api/decks';
import { Example, WordDetails } from './flip-card';

/** All cards of a deck that is not one's own. */
export function CardList({ cards }: { cards: SharedDeck['items'] }) {
    const t = useTranslations('vocabulary.deck');
    return (
        <Card className="gap-2 px-5 py-5 md:px-7">
            <h2 className="font-sans text-lg font-extrabold">{t('cards')}</h2>
            <ul className="divide-y">
                {cards.map((card) => (
                    <li
                        key={card.id}
                        className="grid gap-1 py-3 [contain-intrinsic-size:auto_5rem] [content-visibility:auto] md:grid-cols-2 md:gap-6"
                    >
                        <div className="min-w-0">
                            <p className="break-words">
                                <span lang="en" className="font-extrabold">
                                    {card.term}
                                </span>{' '}
                                <span className="text-muted-foreground text-sm">
                                    {[
                                        card.partOfSpeech,
                                        card.ipa,
                                        card.level,
                                        card.topic,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </span>
                            </p>
                            <p lang="vi" className="break-words">
                                {card.meaningVi}
                            </p>
                        </div>
                        <div className="grid min-w-0 content-start text-sm">
                            <Example card={card} />
                            {card.collocations.length > 0 && (
                                <span
                                    lang="en"
                                    className="text-muted-foreground break-words"
                                >
                                    {card.collocations.join(' · ')}
                                </span>
                            )}
                            <WordDetails card={card} />
                        </div>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
