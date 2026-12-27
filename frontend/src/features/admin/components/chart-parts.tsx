import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

export type Series = {
    key: string;
    name: string;
    /** A chart colour token. It stays with the series, also when others are gone. */
    color: string;
};

/** In the order that keeps neighbours apart for every kind of colour sight. */
export const palette = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-5)',
    'var(--chart-4)',
    'var(--muted-foreground)',
];

const Mark = ({ color }: { color: string }) => (
    <span
        aria-hidden
        className="size-2.5 shrink-0 rounded-full"
        style={{ background: color }}
    />
);

export const Legend = ({ series }: { series: Series[] }) =>
    series.length > 1 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-semibold">
            {series.map(({ key, name, color }) => (
                <li key={key} className="flex items-center gap-2">
                    <Mark color={color} />
                    {name}
                </li>
            ))}
        </ul>
    );

/** What the pointer is on, in words. */
export function Tip({
    title,
    rows,
    children,
}: {
    title: string;
    rows: { name: string; value: string; color?: string }[];
    children?: ReactNode;
}) {
    return (
        <div className="bg-popover grid min-w-44 gap-2 rounded-2xl border px-4 py-3 text-sm shadow-lg">
            <p className="text-muted-foreground font-semibold first-letter:uppercase">
                {title}
            </p>
            <ul className="grid gap-1">
                {rows.map(({ name, value, color }) => (
                    <li key={name} className="flex items-center gap-2">
                        {color && <Mark color={color} />}
                        <span>{name}</span>
                        <b className="ml-auto pl-6 tabular-nums">{value}</b>
                    </li>
                ))}
            </ul>
            {children}
        </div>
    );
}

/** The same numbers for whoever cannot point at a chart. */
export function AsTable({
    label,
    head,
    rows,
}: {
    label: string;
    head: string[];
    rows: string[][];
}) {
    const t = useTranslations('admin.chart');
    return (
        <details className="text-sm">
            <summary className="text-brand-text focus-visible:ring-ring/50 w-fit cursor-pointer rounded-full font-bold outline-none focus-visible:ring-[3px]">
                {t('asTable')}
            </summary>
            <div className="mt-3 max-h-80 overflow-auto">
                <table className="w-full">
                    <caption className="sr-only">{label}</caption>
                    <thead>
                        <tr className="border-b">
                            {head.map((name, column) => (
                                <th
                                    key={name}
                                    scope="col"
                                    className={
                                        column
                                            ? 'py-1.5 pl-4 text-right'
                                            : 'py-1.5 text-left'
                                    }
                                >
                                    {name}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(([name, ...values]) => (
                            <tr key={name} className="border-b last:border-0">
                                <th
                                    scope="row"
                                    className="py-1.5 text-left font-semibold"
                                >
                                    {name}
                                </th>
                                {values.map((value, column) => (
                                    <td
                                        key={column}
                                        className="py-1.5 pl-4 text-right tabular-nums"
                                    >
                                        {value}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}
