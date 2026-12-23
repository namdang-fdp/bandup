/** A calendar day in local time. `new Date('2027-01-05')` would be UTC and can show the day before. */
export function fromIsoDate(value: string) {
    if (!value) return undefined;
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
}

export const toIsoDate = (date: Date) =>
    [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
    ].join('-');
