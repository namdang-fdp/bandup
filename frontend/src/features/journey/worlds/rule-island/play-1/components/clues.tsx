import { useState } from 'react';
import { useText } from '../../place/text';
import { passed, rules } from '../data/talk';
import type { WalkRun } from '../engine/run';

/** The rules that were read out and understood. */
export function Clues({ run }: { run: WalkRun }) {
    const text = useText();
    const [listed] = useState(
        run.game.stage === 'done' ? rules.length : run.listed,
    );
    return (
        <>
            <p className="mb-3 font-medium">
                {text({
                    en: 'Every morning the loudspeaker reads new rules. Nobody knows who makes them.',
                    vi: 'Sáng nào loa cũng đọc luật mới. Không ai biết ai đặt ra.',
                })}
            </p>
            <ol className="grid gap-3">
                {rules.map((rule, i) => (
                    <li
                        key={rule.id}
                        className={
                            i < listed
                                ? 'rounded-lg bg-white/60 p-3'
                                : 'p-3 opacity-55'
                        }
                    >
                        {i < listed ? (
                            <>
                                <span lang="en" className="block text-lg">
                                    {rule.en}
                                </span>
                                <span lang="vi" className="block font-medium">
                                    {rule.vi}
                                </span>
                                <span className="mt-1 block font-medium text-[#1d7a72]">
                                    {text(passed[rule.id])}
                                </span>
                            </>
                        ) : (
                            `${i + 1}. …`
                        )}
                    </li>
                ))}
            </ol>
        </>
    );
}
