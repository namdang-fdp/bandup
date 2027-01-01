/** Who lives in this world. Portraits: `public/journey/bu-hill/<id>-<pose>.webp`. */
import type { Somebody } from '../cast';

export const cast = {
    sau: { name: 'Mrs. Sau', voice: 'Emma', world: 'bu-hill' },
    minh: { name: 'Minh', voice: 'Joey', world: 'bu-hill' },
    linh: { name: 'Linh', voice: 'Salli', world: 'bu-hill' },
    binh: { name: 'Mr. Binh', voice: 'Brian', world: 'bu-hill' },
    kiki: { name: 'Kiki', voice: 'Justin', world: 'bu-hill' },
} as const satisfies Record<string, Somebody>;
