/** Who lives in this world. Portraits: `public/journey/time-train/<id>-<pose>.webp`. */
import type { Somebody } from '../cast';

export const cast = {
    quang: { name: 'Mr. Quang', voice: 'Stephen', world: 'time-train' },
    vy: { name: 'Ms. Vy', voice: 'Ruth', world: 'time-train' },
    an: { name: 'An', voice: 'Kevin', world: 'time-train' },
    khoa: { name: 'Khoa', voice: 'Matthew', world: 'time-train' },
    hourglass: { name: 'The Hourglass', voice: 'Arthur', world: 'time-train' },
} as const satisfies Record<string, Somebody>;
