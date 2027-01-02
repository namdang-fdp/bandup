import type { AiUsage, Days } from '../api/admin';
import { eachDay } from './days';

/** What a feature of the ledger belongs to: the ledger keeps every step on its own line. */
export const aiGroups = [
    'writing',
    'speaking',
    'tests',
    'pronunciation',
    'ideas',
    'other',
] as const;
export type AiGroup = (typeof aiGroups)[number];

export const groupOf = (feature: string): AiGroup => {
    if (feature.startsWith('writing')) return 'writing';
    if (feature.startsWith('speaking')) return 'speaking';
    if (feature.startsWith('test-')) return 'tests';
    if (feature === 'speech-assessment' || feature.startsWith('clip-'))
        return 'pronunciation';
    return feature.startsWith('idea') ? 'ideas' : 'other';
};

const none = () =>
    Object.fromEntries(aiGroups.map((group) => [group, 0])) as Record<
        AiGroup,
        number
    >;

/** Preparing published content. It does not count against AI_CAP_USD: keep in step with AiGate. */
const content = ['clip-preparation', 'clip-translation', 'word-sound'];

/** What counts against AI_CAP_USD. */
export const towardsCap = (rows: AiUsage[]) =>
    rows
        .filter(({ feature }) => !content.includes(feature))
        .reduce((sum, { usd }) => sum + usd, 0);

/** The rows of the ledger as one row per day and one sum per group. */
export function sumUp(rows: AiUsage[], range: Days) {
    const days = new Map(
        eachDay(range).map((day) => [day, { day, ...none() }]),
    );
    const groups = none();
    let usd = 0;
    let calls = 0;
    let failed = 0;
    for (const row of rows) {
        const group = groupOf(row.feature);
        const day = days.get(row.day);
        if (day) day[group] += row.usd;
        groups[group] += row.usd;
        usd += row.usd;
        calls += row.calls;
        failed += row.failed;
    }
    return { days: [...days.values()], groups, usd, calls, failed };
}
