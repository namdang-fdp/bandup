/** Who lives in this world. Portraits: `public/journey/giant-market/<id>-<pose>.webp`. */
import type { Somebody } from '../cast';

export const cast = {
    phuc: { name: 'Mr. Phuc', voice: 'Brian', world: 'giant-market' },
    nga: { name: 'Mrs. Nga', voice: 'Kimberly', world: 'giant-market' },
    na: { name: 'Na', voice: 'Ivy', world: 'giant-market' },
    long: { name: 'Mr. Long', voice: 'Gregory', world: 'giant-market' },
    page: { name: 'The Blank Page', voice: 'Amy', world: 'giant-market' },
} as const satisfies Record<string, Somebody>;
