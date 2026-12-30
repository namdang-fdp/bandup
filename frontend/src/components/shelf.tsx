import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** How many cards a shelf holds. The rest is behind `action`. */
export const shelfSize = 8;

/** A row of cards to scroll sideways. Its children are {@link ShelfItem}s. */
export function Shelf({
    name,
    count,
    action,
    children,
}: {
    name: string;
    count: string;
    /** The way to all of them. */
    action?: ReactNode;
    children: ReactNode;
}) {
    const t = useTranslations('shelf');
    const list = useRef<HTMLUListElement>(null);
    const scroll = (direction: 1 | -1) =>
        list.current?.scrollBy({
            left: direction * list.current.clientWidth * 0.9,
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'auto'
                : 'smooth',
        });
    return (
        <section className="grid min-w-0 gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="text-2xl">{name}</h2>
                <span className="text-muted-foreground text-sm font-semibold">
                    {count}
                </span>
                <div className="ml-auto flex items-center gap-3">
                    {action}
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label={t('back', { name })}
                        onClick={() => scroll(-1)}
                    >
                        <ChevronLeft />
                    </Button>
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label={t('forward', { name })}
                        onClick={() => scroll(1)}
                    >
                        <ChevronRight />
                    </Button>
                </div>
            </div>
            <ul
                ref={list}
                className="-mx-1 flex snap-x snap-mandatory scroll-px-1 [scrollbar-width:none] gap-4 overflow-x-auto px-1 pt-1 pb-5"
            >
                {children}
            </ul>
        </section>
    );
}

export const ShelfItem = ({ children }: { children: ReactNode }) => (
    <li className="w-[min(17rem,82%)] shrink-0 snap-start">{children}</li>
);
