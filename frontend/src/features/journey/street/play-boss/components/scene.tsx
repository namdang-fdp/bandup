import type { StreetState } from '../../engine/state';
import type { BossRun } from '../engine/run';
import { Fox } from './fox';
import { Party, Puffs } from './party';
import { People } from './people';
import { Stage } from './stage';
import { Wings } from './wings';

export function Scene({ street }: { street: StreetState<BossRun> }) {
    return (
        <>
            <Wings street={street} />
            <Stage street={street} />
            <People street={street} />
            <Fox street={street} />
            <Party street={street} />
            <Puffs street={street} />
        </>
    );
}
