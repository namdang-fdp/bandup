/** Who lives in this world. Portraits: `public/journey/strange-factory/<id>-<pose>.webp`. */
import type { Somebody } from '../cast';

export const cast = {
    cuc: { name: 'Mrs. Cuc', voice: 'Amy', world: 'strange-factory' },
    thoa: { name: 'Ms. Thoa', voice: 'Ruth', world: 'strange-factory' },
    vinh: { name: 'Vinh', voice: 'Kevin', world: 'strange-factory' },
    bolt: { name: 'Bolt', voice: 'Stephen', world: 'strange-factory' },
    reword: { name: 'Reword', voice: 'Arthur', world: 'strange-factory' },
} as const satisfies Record<string, Somebody>;
