/** The big horn on the top: it is silent, draws in its breath, and blows. */
export type Horn = { phase: 'quiet' | 'breath' | 'blows'; left: number };
export const TIMES = { quiet: 10, breath: 1.4, blows: 1.7 } as const;
const NEXT = { quiet: 'breath', breath: 'blows', blows: 'quiet' } as const;
export const silent = (left: number = TIMES.quiet): Horn => ({
    phase: 'quiet',
    left,
});
/** `turns` when another phase begins. */
export function blow(
    { phase, left }: Horn,
    dt: number,
): { horn: Horn; turns: boolean } {
    const now = left - dt;
    if (now > 0) return { horn: { phase, left: now }, turns: false };
    const next = NEXT[phase];
    return { horn: { phase: next, left: TIMES[next] }, turns: true };
}
