'use client';

import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { Tip } from './chart-parts';

export type Rank = {
    name: string;
    value: number;
    /** More about it, for the pointer. */
    more?: { name: string; value: string }[];
};

/** The largest first. Every bar carries its number, so there is no axis to read. */
export function RankChart({
    label,
    unit,
    data,
    format,
    color = 'var(--chart-1)',
}: {
    label: string;
    /** What the value is, for the pointer. */
    unit: string;
    data: Rank[];
    format: (value: number) => string;
    color?: string;
}) {
    return (
        <>
            <ChartContainer
                className="aspect-auto w-full"
                style={{ height: data.length * 40 + 8 }}
                aria-hidden
            >
                <BarChart
                    layout="vertical"
                    // The list below says the same, and what is hidden may not take the focus.
                    accessibilityLayer={false}
                    data={data}
                    margin={{ top: 0, right: 72, bottom: 0, left: 0 }}
                >
                    <XAxis type="number" hide domain={[0, 'dataMax']} />
                    <YAxis
                        type="category"
                        dataKey="name"
                        width={148}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(name: string) =>
                            name.length > 22 ? `${name.slice(0, 21)}…` : name
                        }
                        tick={{ textAnchor: 'start', dx: -140, fontSize: 14 }}
                    />
                    <ChartTooltip
                        cursor={{ fill: 'var(--muted)', radius: 8 }}
                        content={({ active, payload }) => {
                            const row = payload?.[0]?.payload as
                                Rank | undefined;
                            if (!active || !row) return null;
                            return (
                                <Tip
                                    title={row.name}
                                    rows={[
                                        {
                                            name: unit,
                                            value: format(row.value),
                                        },
                                        ...(row.more ?? []),
                                    ]}
                                />
                            );
                        }}
                    />
                    <Bar
                        dataKey="value"
                        fill={color}
                        maxBarSize={18}
                        minPointSize={3}
                        radius={[0, 4, 4, 0]}
                        animationDuration={700}
                        animationEasing="ease-out"
                    >
                        <LabelList
                            dataKey="value"
                            position="right"
                            formatter={(value: unknown) =>
                                format(Number(value))
                            }
                            className="fill-foreground text-sm font-bold"
                        />
                    </Bar>
                </BarChart>
            </ChartContainer>
            <ol className="sr-only" aria-label={label}>
                {data.map(({ name, value, more }) => (
                    <li key={name}>
                        {[
                            `${name}: ${format(value)} ${unit}`,
                            ...(more ?? []).map(
                                (one) => `${one.name} ${one.value}`,
                            ),
                        ].join(', ')}
                    </li>
                ))}
            </ol>
        </>
    );
}
