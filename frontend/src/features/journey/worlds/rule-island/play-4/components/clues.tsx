import { useState } from 'react';
import { useText } from '../../place/text';
import { calls, tapes } from '../data/talk';
import type { TowerRun } from '../engine/run';

/** What Ms. Yen read, and what Mr. Kien said on each floor. */
export function Clues({ run }: { run: TowerRun }) {
    const text = useText();
    const [{ tapes: n }] = useState(run.game);
    return (
        <div className="grid gap-3">
            {n > 0 && (
                <ul className="grid gap-2 rounded-lg bg-[#fbd452] p-3">
                    {tapes.slice(0, n).map(({ heard }) => (
                        <li key={heard.id}>
                            <span lang="en" className="block text-lg">
                                {heard.en}
                            </span>
                            <span lang="vi" className="font-medium">
                                {heard.vi}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {calls.map(({ id, en, vi }, i) =>
                run.desk.knows(id) ? (
                    <p key={id} className="rounded-lg bg-white/60 p-3">
                        <span lang="en" className="block text-lg">
                            {i + 1}. {en}
                        </span>
                        <span lang="vi" className="font-medium">
                            {vi}
                        </span>
                    </p>
                ) : (
                    <p key={id} className="p-3 opacity-55">
                        {text({ en: 'Floor', vi: 'Tầng' })} {i + 1}: …
                    </p>
                ),
            )}
        </div>
    );
}
