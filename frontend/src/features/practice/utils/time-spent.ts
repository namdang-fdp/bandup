/** Seconds spent on each part of one attempt, kept in this browser only. */
export function timeSpent(userId: string, attemptId: string) {
    const key = `bandup.time.${userId}.${attemptId}`;
    /** Only when the browser stores nothing. */
    let memory: Record<string, number> = {};

    function all(): Record<string, number> {
        try {
            const kept = JSON.parse(localStorage.getItem(key) ?? '{}');
            return kept && typeof kept === 'object' ? kept : {};
        } catch {
            return memory;
        }
    }
    return {
        of(section: string) {
            const seconds = all()[section];
            return Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
        },
        write(section: string, seconds: number) {
            memory = { ...all(), [section]: seconds };
            try {
                localStorage.setItem(key, JSON.stringify(memory));
            } catch {
                // It is in memory for as long as the page lives.
            }
        },
        forget() {
            memory = {};
            try {
                localStorage.removeItem(key);
            } catch {
                // Nothing was stored.
            }
        },
    };
}
export type TimeSpent = ReturnType<typeof timeSpent>;
