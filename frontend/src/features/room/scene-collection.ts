import type { Scene } from './stores/room-preferences';

/** A picture everybody can study in front of. */
export type Photo = {
    /** Its file in `public/scenes`. */
    file: string;
    name: { vi: string; en: string };
    /** Who made it, and the licence when it is not ours: this repository is public. */
    by: string;
};

/**
 * To add a picture: put the file into `frontend/public/scenes`, then a line here.
 *
 * WebP or JPEG, landscape, best 2560 × 1440, at most 1.5 MB. The clock stands in the middle, so keep
 * that part calm. Learners darken a picture themselves, it does not have to be dark already.
 *
 * { file: 'ha-long.webp', name: { vi: 'Vịnh Hạ Long', en: 'Ha Long Bay' }, by: 'BandUp' },
 */
export const collection: Photo[] = [];

/** What somebody sees who has not chosen yet. For a picture of the collection: `photo:ha-long.webp`. */
export const firstScene: Scene = 'dusk';
