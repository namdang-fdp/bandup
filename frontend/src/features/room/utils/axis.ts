const minute = 60;
const hour = 3600;
const steps = [
    5 * minute,
    10 * minute,
    15 * minute,
    30 * minute,
    hour,
    2 * hour,
    4 * hour,
    6 * hour,
    12 * hour,
    24 * hour,
    48 * hour,
];

/** Three or four round steps of time up to at least the longest bar, all in one unit. */
export function axisTicks(most: number) {
    const step =
        steps.find((one) => one * 4 >= most) ??
        Math.ceil(most / 4 / (48 * hour)) * 48 * hour;
    const count = Math.max(1, Math.ceil(most / step));
    return {
        ticks: Array.from(
            { length: Math.max(count, 2) + 1 },
            (_, i) => i * step,
        ),
        unit: step >= hour ? ('hours' as const) : ('minutes' as const),
    };
}
