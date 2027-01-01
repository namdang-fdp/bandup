/** The nine places of a world, what is done, and the sentences you built in play. Kept in this browser. */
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

/** `world` is the id of a world, here and below. */
const keyOf = (world: string) => `bandup.journey.${world}.v1`;

export function loadPlaces(world: string): Saved {
    try {
        const saved = JSON.parse(
            localStorage.getItem(keyOf(world)) ?? '{}',
        ) as Partial<Saved> | null;
        return {
            done: PLACES.filter((id) => saved?.done?.includes(id)),
            built: Array.isArray(saved?.built) ? saved.built : [],
        };
    } catch {
        return { done: [], built: [] };
    }
}

function save(world: string, saved: Saved) {
    try {
        localStorage.setItem(keyOf(world), JSON.stringify(saved));
    } catch {
        // Storage is off or full: you can still play, it is only not remembered.
    }
}

export function finishPlace(world: string, id: PlaceId) {
    const saved = loadPlaces(world);
    if (!saved.done.includes(id))
        save(world, { ...saved, done: [...saved.done, id] });
}

/** Playing again replaces what was kept of the same sentence. */
export function keepBuilt(world: string, next: Built) {
    const saved = loadPlaces(world);
    const others = saved.built.filter(
        ({ place, text }) => place !== next.place || text !== next.text,
    );
    save(world, { ...saved, built: [...others, next] });
}
