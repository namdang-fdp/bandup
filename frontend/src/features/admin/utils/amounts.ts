import type { Setting } from '../api/admin';

/** "12,5" and "12.5" are the same here. Empty means no limit. */
export const amountOf = (typed: string) =>
    typed.trim() ? Number(typed.trim().replace(',', '.')) : null;

/** Why Spring would refuse a number, or undefined when it takes it. */
export function refuses(
    {
        min,
        max,
        whole,
        optional,
    }: Pick<Setting, 'min' | 'max' | 'whole' | 'optional'>,
    typed: string,
) {
    const amount = amountOf(typed);
    if (amount === null) return optional ? undefined : 'needed';
    if (Number.isNaN(amount)) return 'notNumber';
    if (amount < min || amount > max) return 'range';
    const digits = typed.trim().split(/[.,]/)[1]?.length ?? 0;
    if (whole && !Number.isInteger(amount)) return 'whole';
    return digits > 2 ? 'cents' : undefined;
}
