type Query<T> = {
    data: T | undefined;
    error: Error | null;
    refetch: () => unknown;
    isFetching: boolean;
};

/** Several questions to the server that only make sense together, as one for `Load`. */
export function together<T extends unknown[]>(
    ...queries: { [Place in keyof T]: Query<T[Place]> }
) {
    const all = queries as Query<unknown>[];
    const complete = all.every(({ data }) => data !== undefined);
    return {
        data: complete ? (all.map(({ data }) => data) as T) : undefined,
        error: all.find(({ error }) => error)?.error ?? null,
        isFetching: all.some(({ isFetching }) => isFetching),
        refetch: () => all.forEach(({ refetch }) => void refetch()),
    };
}
