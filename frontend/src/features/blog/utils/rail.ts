/** One entry of the table of contents, measured in its list. */
export type Entry = { x: number; top: number; bottom: number };

export type Rail = {
    /** The line beside all entries, stepping in and out with their level. */
    path: string;
    width: number;
    height: number;
    entries: (Entry & {
        /** How far along the line its end is. */
        end: number;
    })[];
};

/** Draws the line. The idea is the "clerk" table of contents of Fumadocs. */
export function railOf(entries: Entry[]): Rail {
    let path = '';
    let length = 0;
    const measured = entries.map((entry, i) => {
        const before = entries[i - 1];
        if (before)
            length += Math.hypot(entry.x - before.x, entry.top - before.bottom);
        length += entry.bottom - entry.top;
        path += `${before ? 'L' : 'M'}${entry.x} ${entry.top}L${entry.x} ${entry.bottom}`;
        return { ...entry, end: length };
    });
    return {
        path,
        width: Math.max(0, ...entries.map(({ x }) => x)) + 4,
        height: entries.at(-1)?.bottom ?? 0,
        entries: measured,
    };
}
