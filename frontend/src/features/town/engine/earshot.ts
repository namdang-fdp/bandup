/** Metres: somebody this close is heard. */
export const HEARD = 10;
/** Whoever is heard stays so until here, or walking along the edge would turn them on and off. */
export const LOST = 13;
/** Voices at once. */
export const MOST = 5;
/** Metres: how much nearer a new voice has to be before it takes the place of another. */
const CLEARLY = 1;

/** Whose voices to get, the nearest ones. */
export function earshot(
    away: Iterable<readonly [id: string, metres: number]>,
    before: ReadonlySet<string>,
): ReadonlySet<string> {
    const rank = ([id, metres]: readonly [string, number]) =>
        metres - (before.has(id) ? CLEARLY : 0);
    return new Set(
        [...away]
            .filter(([id, metres]) => metres <= (before.has(id) ? LOST : HEARD))
            .sort((a, b) => rank(a) - rank(b))
            .slice(0, MOST)
            .map(([id]) => id),
    );
}
