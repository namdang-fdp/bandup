import { useTranslations } from 'next-intl';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { useStudyTime } from '../hooks/use-study-time';
import { axisTicks } from '../utils/axis';

export type FocusBar = {
    /** Below the bar. */
    tick: string;
    /** In full, for the tooltip and the table. */
    name: string;
    seconds: number;
};

/** Focus per day or month. Pointing at a bar, or the arrow keys, tell it exactly. */
export function FocusChart({
    label,
    bars,
}: {
    label: string;
    bars: FocusBar[];
}) {
    const t = useTranslations('room.stats');
    const time = useStudyTime();
    const { ticks, unit } = axisTicks(
        Math.max(...bars.map(({ seconds }) => seconds)),
    );
    return (
        <>
            <ChartContainer className="aspect-auto h-64 w-full" aria-hidden>
                <BarChart
                    // The table below says the same, and what is hidden may not take the focus.
                    accessibilityLayer={false}
                    data={bars.map((bar, at) => ({ ...bar, at }))}
                    margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                >
                    <CartesianGrid vertical={false} />
                    <XAxis
                        dataKey="at"
                        tickFormatter={(at: number) => bars[at]?.tick ?? ''}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={10}
                        minTickGap={12}
                    />
                    <YAxis
                        width={48}
                        domain={[0, ticks.at(-1)!]}
                        ticks={ticks}
                        tickFormatter={(seconds: number) =>
                            unit === 'hours'
                                ? t('axisHours', { count: seconds / 3600 })
                                : t('axisMinutes', { count: seconds / 60 })
                        }
                        tickLine={false}
                        axisLine={false}
                    />
                    <ChartTooltip
                        cursor={{ fill: 'var(--muted)', radius: 8 }}
                        content={({ active, payload }) => {
                            const bar = payload?.[0]?.payload as
                                FocusBar | undefined;
                            if (!active || !bar) return null;
                            return (
                                <div className="bg-popover text-popover-foreground grid gap-0.5 rounded-xl border px-3 py-2 text-sm shadow-md">
                                    <b>{time(bar.seconds)}</b>
                                    <span className="text-muted-foreground first-letter:uppercase">
                                        {bar.name}
                                    </span>
                                </div>
                            );
                        }}
                    />
                    <Bar
                        dataKey="seconds"
                        fill="var(--primary)"
                        maxBarSize={24}
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                    />
                </BarChart>
            </ChartContainer>
            <details className="text-sm">
                <summary className="text-brand-text focus-visible:ring-ring/50 w-fit cursor-pointer rounded-full font-bold outline-none focus-visible:ring-[3px]">
                    {t('asTable')}
                </summary>
                <table className="mt-3 w-full max-w-md">
                    <caption className="sr-only">{label}</caption>
                    <thead className="sr-only">
                        <tr>
                            <th scope="col">{t('when')}</th>
                            <th scope="col">{t('focus')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {bars.toReversed().map(({ name, seconds }) => (
                            <tr key={name} className="border-b last:border-0">
                                <th
                                    scope="row"
                                    className="py-1.5 text-left font-semibold first-letter:uppercase"
                                >
                                    {name}
                                </th>
                                <td className="py-1.5 text-right tabular-nums">
                                    {time(seconds)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </details>
        </>
    );
}
