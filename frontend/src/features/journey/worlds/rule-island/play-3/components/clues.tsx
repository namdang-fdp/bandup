import { useState } from 'react';
import { useText } from '../../place/text';
import { bao, legs, orders } from '../data/talk';
import type { RaceRun } from '../engine/run';

/** What Bao can do, and the orders that are behind you. */
export function Clues({ run }: { run: RaceRun }) {
    const text = useText();
    const [{ legs: done }] = useState(run.game);
    const known = Object.values(orders).filter(({ id }) => run.desk.knows(id));
    return (
        <div className="grid gap-3">
            <p className="font-medium">
                {text({
                    en: 'The key of the tower is the prize. Up there somebody drums over the words.',
                    vi: 'Chìa khoá tháp là giải thưởng. Trên tháp có ai đó đánh trống át lời.',
                })}
            </p>
            {done === legs.length && (
                <p className="rounded-lg bg-white/60 p-3">
                    <span lang="en" className="block text-lg">
                        {bao.en}
                    </span>
                    <span lang="vi" className="font-medium">
                        {bao.vi}
                    </span>
                </p>
            )}
            {known.map(({ id, en, vi }) => (
                <p key={id} className="rounded-lg bg-white/60 p-3">
                    <span lang="en" className="block text-lg">
                        {en}
                    </span>
                    <span lang="vi" className="font-medium">
                        {vi}
                    </span>
                </p>
            ))}
        </div>
    );
}
