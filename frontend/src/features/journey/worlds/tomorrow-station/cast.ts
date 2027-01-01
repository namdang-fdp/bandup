/** Who lives in this world. Portraits: `public/journey/tomorrow-station/<id>-<pose>.webp`. */
import type { Somebody } from '../cast';

export const cast = {
    ngan: { name: 'Ms. Ngan', voice: 'Joanna', world: 'tomorrow-station' },
    khang: { name: 'Khang', voice: 'Joey', world: 'tomorrow-station' },
    thu: { name: 'Thu', voice: 'Salli', world: 'tomorrow-station' },
    ba: { name: 'Mr. Ba', voice: 'Brian', world: 'tomorrow-station' },
    scribble: { name: 'Scribble', voice: 'Justin', world: 'tomorrow-station' },
} as const satisfies Record<string, Somebody>;
