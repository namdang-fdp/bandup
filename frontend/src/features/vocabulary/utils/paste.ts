/**
 * The rows of a table copied from Excel or Google Sheets, or null when it is ordinary text for one
 * box. A cell that holds a line break, a tab or a quote arrives in quotes.
 */
export function parseTable(text: string): string[][] | null {
    const rows: string[][] = [[]];
    const cell =
        /(?:"((?:[^"]|"")*)"(?=[\t\r\n]|$)|([^\t\r\n]*))(\t|\r?\n|\r|$)/g;
    for (const [, quoted, bare, end] of text.matchAll(cell)) {
        rows.at(-1)!.push(
            (quoted?.replaceAll('""', '"') ?? bare ?? '')
                .replace(/\s+/g, ' ')
                .trim(),
        );
        if (!end) break;
        if (end !== '\t') rows.push([]);
    }
    const filled = rows.filter((row) => row.some(Boolean));
    return filled.length > 1 || filled[0]?.length > 1 ? filled : null;
}
