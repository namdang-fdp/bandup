export type Collection<T> = {
    name: string;
    tests: { test: T; label?: string }[];
};

/** A test says itself which book it is printed in, and which test of it it is. */
type Booked = {
    examCode: string;
    book?: string | null;
    bookTest?: number | null;
};

/** The newest book first, its tests by number. Tests of no book go last, under `other`. */
export function collectionsOf<T extends Booked>(
    tests: T[],
    other: string,
): Collection<T>[] {
    const books = new Map<string, T[]>();
    const rest: Collection<T>['tests'] = [];
    for (const test of tests) {
        // The previous backend sends no book.
        if (!test.book) rest.push({ test });
        else {
            if (!books.has(test.book)) books.set(test.book, []);
            books.get(test.book)!.push(test);
        }
    }
    const sorted: Collection<T>[] = [...books]
        .sort(([a], [b]) => b.localeCompare(a, 'vi', { numeric: true }))
        .map(([name, own]) => ({
            name,
            tests: own
                .toSorted((a, b) => (a.bookTest ?? 1000) - (b.bookTest ?? 1000))
                .map((test) => ({
                    test,
                    // Printed so in the books themselves.
                    label: test.bookTest
                        ? `${test.examCode === 'VSTEP' ? 'Đề' : 'Test'} ${test.bookTest}`
                        : undefined,
                })),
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
