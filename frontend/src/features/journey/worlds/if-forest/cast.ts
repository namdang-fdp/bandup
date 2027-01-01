/** Who lives in this world. Portraits: `public/journey/if-forest/<id>-<pose>.webp`. */
import type { Somebody } from '../cast';

export const cast = {
    lam: { name: 'Ms. Lam', voice: 'Joanna', world: 'if-forest' },
    duy: { name: 'Duy', voice: 'Matthew', world: 'if-forest' },
    bay: { name: 'Mrs. Bay', voice: 'Emma', world: 'if-forest' },
    pip: { name: 'Pip', voice: 'Justin', world: 'if-forest' },
    tree: { name: 'Maybe Tree', voice: 'Gregory', world: 'if-forest' },
    // Colonel only honks.
    colonel: { name: 'Colonel', world: 'if-forest' },
} as const satisfies Record<string, Somebody>;
