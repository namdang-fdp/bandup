/** What stays in this browser: the game of each chapter, and what you like everywhere on the street. */
const ROOT = 'bandup.journey.street';

const read = (key: string) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const write = (key: string, value: string) => {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Private windows: it lasts as long as the tab.
    }
};

/**
 * The saved game of one chapter. `name` is its place, like `play-1`; only chapter 2 has none,
 * because it was there first. Another `v` in `fresh` forgets older games.
 */
export function createStore<M extends { v: number }>(
    fresh: () => M,
    name?: string,
) {
    const key = name ? `${ROOT}.${name}` : ROOT;
    return {
        load(): M {
            try {
                const saved = JSON.parse(read(key) ?? 'null');
                if (saved?.v === fresh().v) return { ...fresh(), ...saved };
            } catch {
                // Somebody else's text: a new game.
            }
            return fresh();
        },
        save: (game: M) => write(key, JSON.stringify(game)),
        /** The film runs by itself only once. */
        sawFilm: () => read(`${key}.film`) === '1',
        keepFilm: () => write(`${key}.film`, '1'),
    };
}
export type Store = Pick<
    ReturnType<typeof createStore>,
    'sawFilm' | 'keepFilm'
>;

/** Vietnamese under what is said, until you turn it off. */
export const loadMeanings = () => read(`${ROOT}.meanings`) !== '0';
export const saveMeanings = (on: boolean) =>
    write(`${ROOT}.meanings`, on ? '1' : '0');
/** A limit for every question but the first, until you turn it off. */
export const loadTimed = () => read(`${ROOT}.timed`) !== '0';
export const saveTimed = (on: boolean) =>
    write(`${ROOT}.timed`, on ? '1' : '0');
/** How to play is shown by itself once, before the first chapter. */
export const sawGuide = () => read(`${ROOT}.guide`) === '1';
export const keepGuide = () => write(`${ROOT}.guide`, '1');
