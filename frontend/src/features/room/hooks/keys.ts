/** Everything about one room hangs below its key, so one call refreshes all of it. */
export const roomKeys = {
    all: ['rooms'],
    lists: ['rooms', 'list'],
    list: (...view: (string | number)[]) => ['rooms', 'list', ...view],
    room: (id: string) => ['rooms', 'one', id],
    detail: (id: string) => ['rooms', 'one', id, 'ROOM'],
    people: (id: string) => ['rooms', 'one', id, 'PEOPLE'],
    invites: (id: string) => ['rooms', 'one', id, 'PEOPLE', 'invites'],
    bans: (id: string) => ['rooms', 'one', id, 'PEOPLE', 'bans'],
    timer: (id: string) => ['rooms', 'one', id, 'TIMER'],
    tasks: (id: string) => ['rooms', 'one', id, 'TASKS'],
    call: (id: string) => ['rooms', 'one', id, 'CALL'],
    plans: (id: string) => ['rooms', 'one', id, 'PLANS'],
    scores: (id: string, planId: string) => [
        'rooms',
        'one',
        id,
        'PLANS',
        planId,
        'scores',
    ],
    attempt: (id: string, planId: string, since: string) => [
        'rooms',
        'one',
        id,
        'PLANS',
        planId,
        'attempt',
        since,
    ],
    ranking: (id: string) => ['rooms', 'one', id, 'RANKING'],
    messages: (id: string) => ['rooms', 'one', id, 'MESSAGES'],
} satisfies Record<
    string,
    string[] | ((...args: never[]) => (string | number)[])
>;

export const studyKeys = {
    now: ['study', 'now'],
    tasks: ['study', 'tasks'],
    day: (day: string) => ['study', 'tasks', day],
    stats: ['study', 'stats'],
};

export const adminKeys = {
    all: ['admin-rooms'],
    of: (...part: unknown[]) => ['admin-rooms', ...part],
};
