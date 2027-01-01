/** Who lives in this world. Portraits: `public/journey/rule-island/<id>-<pose>.webp`. */
import type { Somebody } from '../cast';

export const cast = {
    kien: { name: 'Mr. Kien', voice: 'Matthew', world: 'rule-island' },
    hanh: { name: 'Hanh', voice: 'Kendra', world: 'rule-island' },
    bao: { name: 'Bao', voice: 'Joey', world: 'rule-island' },
    yen: { name: 'Ms. Yen', voice: 'Joanna', world: 'rule-island' },
    noise: { name: 'Mr. Noise', voice: 'Arthur', world: 'rule-island' },
} as const satisfies Record<string, Somebody>;
