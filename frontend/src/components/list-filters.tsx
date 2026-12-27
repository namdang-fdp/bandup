import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { ExamCode } from '@/lib/exam/exam-structure';

export const exams: ExamCode[] = ['VSTEP', 'IELTS'];

/** A value of the address, unless it is not one of the allowed ones. */
export const known = <T extends string>(
    value: string | null,
    allowed: readonly T[],
) => allowed.find((item) => item === value);

type Filters = ReturnType<typeof useListFilters>;

/** Filters of a list. They live in the address so Back brings them back. */
export function useListFilters() {
    const router = useRouter();
    const path = usePathname();
    const params = useSearchParams();
    const title = (params.get('title') ?? '').slice(0, 200);
    const page = Math.max(0, Math.floor(Number(params.get('page')) || 1) - 1);
    const [typed, type] = useState(title);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    /** Reads the address when it runs: a search still waiting must not undo a newer filter. */
    function filter(changes: Record<string, string | undefined>) {
        const next = new URLSearchParams(window.location.search);
        next.delete('page');
        for (const [name, value] of Object.entries(changes)) {
            if (value) next.set(name, value);
            else next.delete(name);
        }
        router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
    }
    function search(value: string) {
        type(value);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => filter({ title: value.trim() }), 300);
    }
    /** Drops every filter, except those in `rest`. */
    function clear(rest: Record<string, string> = {}) {
        clearTimeout(timer.current);
        type('');
        const next = new URLSearchParams(rest);
        router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
    }
    return { params, title, page, typed, filter, search, clear };
}

/** Searches by title, next to the exam. */
export function SearchBar({
    filters,
    exam,
    defaultExam,
}: {
    filters: Filters;
    exam?: ExamCode;
    /** The exam of a list without a filter. */
    defaultExam?: ExamCode;
}) {
    const t = useTranslations('content.list');
    return (
        <div
            role="search"
            className="bg-card focus-within:ring-ring/50 flex h-11 w-full items-center rounded-full pl-4 shadow-sm focus-within:ring-[3px] md:w-auto"
        >
            <Search
                aria-hidden
                className="text-muted-foreground size-5 shrink-0"
            />
            <Input
                type="search"
                value={filters.typed}
                maxLength={200}
                aria-label={t('search')}
                placeholder={t('search')}
                className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 focus-visible:ring-0 md:w-44"
                onChange={({ target }) => filters.search(target.value)}
            />
            <Select
                value={exam ?? 'ALL'}
                onValueChange={(next) =>
                    filters.filter({
                        exam:
                            next === (defaultExam ?? 'ALL') ? undefined : next,
                    })
                }
            >
                <SelectTrigger
                    aria-label={t('exam')}
                    className="h-6! rounded-none border-0 border-l bg-transparent py-0 shadow-none focus-visible:underline focus-visible:ring-0"
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                    <SelectItem value="ALL">{t('allExams')}</SelectItem>
                    {exams.map((code) => (
                        <SelectItem key={code} value={code}>
                            {code}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

/** Nothing for a single page. */
export function Pager({
    filters: { page, filter },
    total,
    size,
}: {
    filters: Filters;
    total: number;
    size: number;
}) {
    const t = useTranslations('content.list');
    const pages = Math.ceil(total / size);
    if (pages < 2) return null;
    return (
        <nav
            aria-label={t('pages')}
            className="flex items-center justify-end gap-3"
        >
            <Button
                variant="outline"
                size="icon"
                disabled={!page}
                aria-label={t('previous')}
                onClick={() => filter({ page: String(page) })}
            >
                <ChevronLeft />
            </Button>
            <span aria-live="polite" className="tabular-nums">
                {page + 1} / {pages}
            </span>
            <Button
                variant="outline"
                size="icon"
                disabled={page + 1 >= pages}
                aria-label={t('next')}
                onClick={() => filter({ page: String(page + 2) })}
            >
                <ChevronRight />
            </Button>
        </nav>
    );
}
