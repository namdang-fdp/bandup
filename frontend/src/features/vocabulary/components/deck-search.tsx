import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { useListFilters } from '@/components/list-filters';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function DeckSearch({
    filters: { typed, search },
    label,
    className,
}: {
    filters: ReturnType<typeof useListFilters>;
    /** What it searches, when that is not only the names of decks. */
    label?: string;
    className?: string;
}) {
    const t = useTranslations('vocabulary.list');
    return (
        <div
            role="search"
            className={cn(
                'bg-card focus-within:ring-ring/50 flex h-11 items-center rounded-full pl-4 shadow-sm focus-within:ring-[3px] max-md:w-full md:w-80',
                className,
            )}
        >
            <Search
                aria-hidden
                className="text-muted-foreground size-5 shrink-0"
            />
            <Input
                type="search"
                value={typed}
                maxLength={200}
                aria-label={label ?? t('search')}
                placeholder={label ?? t('search')}
                className="h-full border-0 bg-transparent px-3 focus-visible:ring-0"
                onChange={({ target }) => search(target.value)}
            />
        </div>
    );
}
