import { cn } from '@/lib/utils';

const grounds = ['bg-brand', 'bg-level-c1-soft', 'bg-foreground'];
const card =
    'bg-card absolute inset-x-[20%] top-[18%] h-full rounded-2xl shadow-sm transition-transform duration-250 ease-smooth-out motion-reduce:transition-none';

/** A stack of cards with the first word of the deck. Only decoration: the title is next to it. */
export function DeckCover({ id, term }: { id: string; term: string | null }) {
    // The end of a UUID v7 is random, and stays the same for this deck.
    const ground = grounds[parseInt(id.slice(-4), 16) % grounds.length];
    return (
        <div
            aria-hidden
            className={cn(
                'relative h-32 overflow-hidden',
                ground ?? grounds[0],
            )}
        >
            <span
                className={cn(
                    card,
                    '-rotate-6 opacity-80 group-hover:-rotate-9',
                )}
            />
            <span
                className={cn(card, 'rotate-6 opacity-80 group-hover:rotate-9')}
            />
            <span
                className={cn(
                    card,
                    'grid h-[66%] place-items-center px-3 group-hover:-translate-y-1',
                )}
            >
                <span
                    className={cn(
                        'font-heading w-full truncate text-center leading-normal font-extrabold',
                        (term?.length ?? 0) > 18
                            ? 'text-sm'
                            : (term?.length ?? 0) > 10
                              ? 'text-base'
                              : 'text-xl',
                    )}
                >
                    {term}
                </span>
            </span>
        </div>
    );
}
