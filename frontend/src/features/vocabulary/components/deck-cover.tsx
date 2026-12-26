import { blue, mint, numberOf, yellow } from '@/components/covers/drawing';
import { Picture } from '@/components/covers/picture';
import { cn } from '@/lib/utils';

const grounds = [
    'var(--brand)',
    'var(--foreground)',
    yellow,
    mint,
    blue,
    '#f7b3cb',
    '#ffb884',
    '#c9b6f2',
];
/** Where the two cards behind the first one lie, and where they go under the pointer. */
const layouts = [
    ['-rotate-6 group-hover:-rotate-9', 'rotate-6 group-hover:rotate-9'],
    [
        '-translate-y-2 scale-90 group-hover:-translate-y-4',
        'translate-y-4 -translate-x-3 -rotate-3 group-hover:-translate-x-5',
    ],
    [
        '-translate-x-[22%] -rotate-3 group-hover:-translate-x-[27%]',
        'translate-x-[22%] rotate-3 group-hover:translate-x-[27%]',
    ],
];
const card =
    'bg-card absolute inset-x-[20%] top-[18%] h-full rounded-2xl shadow-sm transition-transform duration-250 ease-smooth-out motion-reduce:transition-none';

/**
 * The picture of the deck, or a stack of cards with its first word. Only decoration: the title is next
 * to it.
 */
export function DeckCover({
    id,
    term,
    url,
}: {
    id: string;
    term: string | null;
    url: string | null;
}) {
    const number = numberOf(id);
    const [left, right] = layouts[number % layouts.length];
    return (
        <div
            aria-hidden
            className="relative h-32 overflow-hidden"
            style={{
                background:
                    grounds[
                        Math.floor(number / layouts.length) % grounds.length
                    ],
            }}
        >
            <span className={cn(card, 'opacity-80', left)} />
            <span className={cn(card, 'opacity-80', right)} />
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
            <Picture url={url} />
        </div>
    );
}
