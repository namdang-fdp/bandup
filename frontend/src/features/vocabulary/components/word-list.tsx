import { Card } from '@/components/ui/card';
import type { VocabCard } from '../api/decks';

/** Words with their meanings, at the end of a round. */
export function WordList({
    title,
    cards,
}: {
    title: string;
    cards: VocabCard[];
}) {
    return (
        <Card className="enter gap-2 px-5 py-5 [--i:3]">
            <h3 className="font-extrabold">{title}</h3>
            <ul className="divide-y border-t">
                {cards.map((card) => (
                    <li
                        key={card.id}
                        className="flex flex-wrap justify-between gap-x-6 py-2.5"
                    >
                        <span
                            lang="en"
                            className="max-w-full font-bold break-words"
                        >
                            {card.term}
                        </span>
                        <span className="text-muted-foreground max-w-full break-words">
                            {card.meaningVi}
                        </span>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
