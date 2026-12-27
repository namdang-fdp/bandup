'use client';

import { useTranslations } from 'next-intl';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    XAxis,
    YAxis,
} from 'recharts';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { useFormats } from '../utils/format';
import { AsTable, Legend, Tip, type Series } from './chart-parts';

type Row = { day: string };

/** One value per day: an area for one series that goes on, stacked columns for parts of a sum. */
export function DayChart<T extends Row>({
    label,
    data,
    series,
    as,
    format,
    axis = format,
    total,
    height = 'h-56',
}: {
    label: string;
    data: T[];
    series: (Series & { key: keyof T & string })[];
    as: 'area' | 'columns';
    format: (value: number) => string;
    /** Shorter words along the axis. */
    axis?: (value: number) => string;
    /** The name of the sum of all series, when it means something. */
    total?: string;
    height?: string;
}) {
    const t = useTranslations('admin.chart');
    const { day } = useFormats();
    const value = (row: T, key: string) => Number(row[key as keyof T]);
    const sum = (row: T) =>
        series.reduce((all, { key }) => all + value(row, key), 0);
    const Chart = as === 'area' ? AreaChart : BarChart;
    return (
        <div className="grid gap-4">
            <Legend series={series} />
            <ChartContainer className={`aspect-auto w-full ${height}`}>
                <Chart
                    data={data}
                    margin={{ top: 8, right: 20, bottom: 0, left: 0 }}
                    aria-label={label}
                >
                    <CartesianGrid vertical={false} />
                    <XAxis
                        dataKey="day"
                        tickFormatter={(value: string) => day(value)}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={10}
                        minTickGap={28}
                    />
                    <YAxis
                        width={52}
                        tickCount={4}
                        // A quiet month still needs a line to stand on.
                        domain={[0, data.some((row) => sum(row)) ? 'auto' : 1]}
                        allowDecimals={data.some((row) => sum(row) % 1 > 0)}
                        tickFormatter={axis}
                        tickLine={false}
                        axisLine={false}
                    />
                    <ChartTooltip
                        cursor={
                            as === 'area'
                                ? { stroke: 'var(--ring)', strokeWidth: 2 }
                                : { fill: 'var(--muted)', radius: 8 }
                        }
                        content={({ active, payload }) => {
                            const row = payload?.[0]?.payload as T | undefined;
                            if (!active || !row) return null;
                            const shown = series.filter(
                                ({ key }) =>
                                    series.length < 3 || value(row, key),
                            );
                            return (
                                <Tip
                                    title={day(row.day, true)}
                                    rows={[
                                        ...shown.map(
                                            ({ key, name, color }) => ({
                                                name,
                                                color,
                                                value: format(value(row, key)),
                                            }),
                                        ),
                                        ...(total
                                            ? [
                                                  {
                                                      name: total,
                                                      value: format(sum(row)),
                                                  },
                                              ]
                                            : []),
                                    ]}
                                />
                            );
                        }}
                    />
                    {series.map(({ key, name, color }, index) =>
                        as === 'area' ? (
                            <Area
                                key={key}
                                dataKey={(row: T) => value(row, key)}
                                name={name}
                                type="monotone"
                                stroke={color}
                                strokeWidth={2}
                                fill={color}
                                fillOpacity={series.length > 1 ? 0 : 0.1}
                                dot={data.length === 1}
                                activeDot={{
                                    r: 5,
                                    stroke: 'var(--card)',
                                    strokeWidth: 2,
                                }}
                                animationDuration={900}
                                animationEasing="ease-out"
                            />
                        ) : (
                            <Bar
                                key={key}
                                dataKey={(row: T) => value(row, key)}
                                name={name}
                                stackId="all"
                                fill={color}
                                stroke="var(--card)"
                                strokeWidth={series.length > 1 ? 1 : 0}
                                maxBarSize={24}
                                radius={
                                    index === series.length - 1
                                        ? [4, 4, 0, 0]
                                        : undefined
                                }
                                animationDuration={700}
                                animationEasing="ease-out"
                            />
                        ),
                    )}
                </Chart>
            </ChartContainer>
            <AsTable
                label={label}
                head={[t('day'), ...series.map(({ name }) => name)]}
                rows={data
                    .toReversed()
                    .map((row) => [
                        day(row.day),
                        ...series.map(({ key }) => format(value(row, key))),
                    ])}
            />
        </div>
    );
}
