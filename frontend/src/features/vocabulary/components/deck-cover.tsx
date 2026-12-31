import { useTranslations } from 'next-intl';
import { blue, mint, numberOf, yellow } from '@/components/covers/drawing';
import { Picture } from '@/components/covers/picture';
import { topics, type TestTopic } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { SharedDeckSummary } from '../api/decks';
import { goalOf, groupsOf, type Goal } from '../utils/shelves';

const pastels = [yellow, mint, blue, '#f7b3cb', '#ffb884', '#c9b6f2'];
const grounds = ['var(--brand)', 'var(--foreground)', ...pastels];
const goalGrounds: Record<Goal, number> = {
    BEGINNER: 0,
    B1: 1,
    BOOKS: 2,
    OTHER: 3,
    WORK: 4,
    EXAM: 5,
};

/** The colour of a goal, or of one of its groups. The first group has the one of the goal. */
export const groundOf = (goal: Goal, group = 0) =>
    pastels[(goalGrounds[goal] + group) % pastels.length];

/** A deck made for the library shows its level on the colour of its shelf, not a topic. */
export function shelfLook({
    shelf,
    kind,
    level,
}: Pick<SharedDeckSummary, 'shelf' | 'kind' | 'level'>) {
    if (!shelf) return undefined;
    const goal = goalOf({ shelf, kind });
    return {
        label: level,
        ground: groundOf(goal, Math.max(0, groupsOf(goal).indexOf(shelf))),
    };
}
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
 * The picture of the deck, or a stack of cards with its first word, on the colour of its topic. Only
 * the labels say something: the title is next to it.
 */
export function DeckCover({
    id,
    term,
    url,
    topic,
    look,
    saved,
    className,
}: {
    id: string;
    term: string | null;
    url: string | null;
    topic: TestTopic | null;
    /** Instead of the topic and its colour. */
    look?: { label: string | null; ground: string };
    /** The learner has a copy of it. */
    saved?: boolean;
    className?: string;
}) {
    const t = useTranslations();
    const number = numberOf(id);
    const [left, right] = layouts[number % layouts.length];
    const ground = topic
        ? topics.indexOf(topic)
        : Math.floor(number / layouts.length);
    const text = look ? look.label : topic && t(`content.topic.${topic}`);
    const label =
        'bg-card absolute bottom-3 rounded-full px-3 py-0.5 text-sm font-extrabold';
    return (
        <div
            className={cn('relative h-32 overflow-hidden', className)}
            style={{
                background: look?.ground ?? grounds[ground % grounds.length],
            }}
        >
            <div aria-hidden>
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
            {text && <span className={cn(label, 'left-3')}>{text}</span>}
            {saved && (
                <span
                    className={cn(
                        label,
                        'bg-success-soft text-success right-3',
                    )}
                >
                    {t('vocabulary.discover.saved')}
                </span>
            )}
        </div>
    );
}
