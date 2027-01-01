import { useState } from 'react';
import { Evening } from '../../components/evening';
import { Suspect } from '../../components/suspect';
import type { StreetState } from '../../engine/state';
import { inShop } from '../../data/street';
import { person } from '../../engine/person';
import { TU } from '../data/map';
import type { CaseRun } from '../engine/run';
import { Caller } from './caller';
import { Items } from './items';
import { Shadows } from './shadows';

export function Scene({ street }: { street: StreetState<CaseRun> }) {
    const { run } = street;
    const [tu] = useState(() => person(TU));
    return (
        <>
            <Evening
                street={street}
                open={(door) => door === 'shop'}
                // Nobody else is on the tape.
                away={() => run.onTape}
                dark={() => inShop(run.you) || run.onTape}
            />
            <Suspect
                street={street}
                who="tu"
                at={() => (run.onTape ? undefined : tu)}
                mood={() => (run.nap === 'awake' ? 'proud' : 'sleepy')}
            />
            <Shadows street={street} />
            <Items street={street} />
            <Caller street={street} />
        </>
    );
}
