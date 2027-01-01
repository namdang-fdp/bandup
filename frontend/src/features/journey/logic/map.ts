/** Which places of the map are open, and which one is next. */
import { ROUTES } from '../data/map';
import { PLACES, type PlaceId } from './places';

export type PlaceState = 'done' | 'current' | 'open' | 'locked';
type Routes = Partial<Record<PlaceId, string>>;

/** The place that has to be finished first. One without a page holds nobody up. */
export const before = (id: PlaceId, routes: Routes = ROUTES) =>
    PLACES.slice(0, PLACES.indexOf(id)).findLast((each) => routes[each]);

/** Once finished, a place stays open, also when a chapter is added before it. */
function opens(id: PlaceId, done: readonly PlaceId[], routes: Routes) {
    if (!routes[id]) return false;
    const first = before(id, routes);
    return !first || done.includes(first) || done.includes(id);
}

/** Where you are: the first open place that is not done, or nothing when all are. */
export const currentPlace = (
    done: readonly PlaceId[],
    routes: Routes = ROUTES,
) => PLACES.find((id) => opens(id, done, routes) && !done.includes(id));

export function placeState(
    id: PlaceId,
    done: readonly PlaceId[],
    routes: Routes = ROUTES,
): PlaceState {
    if (!opens(id, done, routes)) return 'locked';
    if (done.includes(id)) return 'done';
    return id === currentPlace(done, routes) ? 'current' : 'open';
}

const AT = 'bandup.journey.detective-town.at';

/** Where Bu stood last in this tab, so Bu walks on from there. */
export function lastPlace(): PlaceId | undefined {
    try {
        const at = sessionStorage.getItem(AT);
        return PLACES.find((id) => id === at);
    } catch {
        return undefined;
    }
}

export function standAt(id: PlaceId) {
    try {
        sessionStorage.setItem(AT, id);
    } catch {
        // Bu starts at the current place, then.
    }
}
