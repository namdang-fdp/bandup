import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { known, useListFilters } from '@/components/list-filters';
import { Segments } from '@/components/segments';
import { daysOf, ranges, type Range } from '../utils/days';

/** The days a page is about. In the address, so a link shows the same. */
export function useRange(first: Range = '30') {
    const range = known(useSearchParams().get('days'), [...ranges]) ?? first;
    return { range, first, days: daysOf(range) };
}

export function RangeSegments({
    range,
    first,
}: {
    range: Range;
    first: Range;
}) {
    const t = useTranslations('admin.range');
    const { filter } = useListFilters();
    return (
        <Segments
            label={t('label')}
            value={range}
            items={ranges.map((value) => ({
                value,
                text:
                    value === 'month'
                        ? t('month')
                        : t('last', { count: value }),
            }))}
            onChange={(next) =>
                filter({ days: next === first ? undefined : next })
            }
        />
    );
}
