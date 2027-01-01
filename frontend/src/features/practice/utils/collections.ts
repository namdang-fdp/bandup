// A book or collection of tests is only told by the title: "Cambridge IELTS 18 – Test 3".
// shortcut: read from the title, give tests a real collection field before the bulk import.
const numbered = /^(.*?)\s*[–—-]\s*((?:Test|Đề)\s*(\d+))\s*$/i;

export type Collection<T> = {
    name: string;
    tests: { test: T; label?: string }[];
};

/** The newest book first, its tests by number. Titles that name no book go last, under `other`. */
export function collectionsOf<T extends { title: string }>(
    tests: T[],
    other: string,
): Collection<T>[] {
    const books = new Map<string, { test: T; label: string; at: number }[]>();
    const rest: Collection<T>['tests'] = [];
    for (const test of tests) {
        const [, book, label, at] = numbered.exec(test.title) ?? [];
        if (!book) rest.push({ test });
        else {
            if (!books.has(book)) books.set(book, []);
            books.get(book)!.push({ test, label, at: Number(at) });
        }
    }
    const sorted: Collection<T>[] = [...books]
        .sort(([a], [b]) => b.localeCompare(a, 'vi', { numeric: true }))
        .map(([name, own]) => ({
            name,
            tests: own.sort((a, b) => a.at - b.at),
        }));
    if (rest.length) sorted.push({ name: other, tests: rest });
    return sorted;
}

/** "Cambridge IELTS 18" and "Cambridge IELTS 17" make one series. The books keep their order. */
export function seriesOf<T>(books: Collection<T>[]) {
    const series = new Map<string, Collection<T>[]>();
    for (const book of books) {
        const name = book.name.replace(/\s+\d+$/, '');
        series.set(name, [...(series.get(name) ?? []), book]);
    }
    return [...series].map(([name, books]) => ({ name, books }));
}

export type Taken = 'doing' | 'done';

/** Tests not taken yet, those of the book last worked on first. */
export function suggestedTests<T extends { id: string }>(
    collections: Collection<T>[],
    taken: Map<string, Taken>,
    latest: string | undefined,
) {
    const own = (collection: Collection<T>) =>
        collection.tests.some(({ test }) => test.id === latest) ? 0 : 1;
    return collections
        .toSorted((a, b) => own(a) - own(b))
        .flatMap((collection) =>
            collection.tests
                .filter(({ test }) => !taken.has(test.id))
                .map((entry) => ({ ...entry, collection })),
        );
}
