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
 */
export const collection: Photo[] = [
    {
        file: 'trang-an.webp',
        name: { vi: 'Tràng An', en: 'Trang An' },
        by: 'BandUp',
    },
    {
        file: 'ha-long.webp',
        name: { vi: 'Vịnh Hạ Long', en: 'Ha Long Bay' },
        by: 'BandUp',
    },
    { file: 'da-lat.webp', name: { vi: 'Đà Lạt', en: 'Da Lat' }, by: 'BandUp' },
    {
        file: 'phu-yen.webp',
        name: { vi: 'Phú Yên', en: 'Phu Yen' },
        by: 'BandUp',
    },
    {
        file: 'sai-gon.webp',
        name: { vi: 'Sài Gòn', en: 'Saigon' },
        by: 'BandUp',
    },
];

/** What somebody sees who has not chosen yet. */
export const firstScene: Scene = 'photo:trang-an.webp';
