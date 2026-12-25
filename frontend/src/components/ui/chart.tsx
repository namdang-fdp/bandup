'use client';

// The container and tooltip of the shadcn chart. Its config is left out: it writes a <style> element,
// and our colours are CSS variables already.
import type { ComponentProps } from 'react';
import { ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';

export function ChartContainer({
    className,
    children,
    ...props
}: ComponentProps<'div'> & {
    children: ComponentProps<typeof ResponsiveContainer>['children'];
}) {
    return (
        <div
            data-slot="chart"
            className={cn(
                "[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border [&_.recharts-surface:focus-visible]:outline-ring flex aspect-video justify-center text-xs font-semibold tabular-nums [&_.recharts-layer]:outline-hidden [&_.recharts-surface]:rounded-lg [&_.recharts-surface]:outline-hidden [&_.recharts-surface:focus-visible]:outline-2",
                className,
            )}
            {...props}
        >
            <ResponsiveContainer initialDimension={{ width: 320, height: 200 }}>
                {children}
            </ResponsiveContainer>
        </div>
    );
}

export const ChartTooltip = Tooltip;
