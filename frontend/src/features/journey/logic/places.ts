/** The nine places of Detective Town, what is done, and the sentences you built in play. Kept in this browser. */
export const PLACES = [
    'play-1',
    'lesson-1',
    'play-2',
    'lesson-2',
    'play-3',
    'lesson-3',
    'play-4',
    'lesson-4',
    'boss',
] as const;
export type PlaceId = (typeof PLACES)[number];

/** A sentence you put together in a chapter, and how often it went wrong first. */
export type Built = { place: PlaceId; text: string; misses: number };

type Saved = { done: PlaceId[]; built: Built[] };

const KEY = 'bandup.journey.detective-town.v1';

export function loadPlaces(): Saved {
    try {
        const saved = JSON.parse(
            localStorage.getItem(KEY) ?? '{}',
        ) as Partial<Saved> | null;
        return {
            done: PLACES.filter((id) => saved?.done?.includes(id)),
            built: Array.isArray(saved?.built) ? saved.built : [],
        };
    } catch {
        return { done: [], built: [] };
    }
}

function save(saved: Saved) {
    try {
        localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
        // Storage is off or full: you can still play, it is only not remembered.
    }
}

export function finishPlace(id: PlaceId) {
    const saved = loadPlaces();
    if (!saved.done.includes(id))
        save({ ...saved, done: [...saved.done, id] });
}

/** Playing again replaces what was kept of the same sentence. */
export function keepBuilt(next: Built) {
    const saved = loadPlaces();
    const others = saved.built.filter(
        ({ place, text }) => place !== next.place || text !== next.text,
    );
    save({ ...saved, built: [...others, next] });
}
