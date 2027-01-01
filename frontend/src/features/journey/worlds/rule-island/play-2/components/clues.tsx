import { useState } from 'react';
import { useText } from '../../place/text';
import { complaints, SIGN } from '../data/talk';
import { PATIENTS, type CareRun } from '../engine/run';

/** Who is ill, and what the sign at the door says. */
export function Clues({ run }: { run: CareRun }) {
    const text = useText();
    const [{ given, stage }] = useState(run.game);
    return (
        <div className="grid gap-3">
            {stage !== 'door' && (
                <p className="rounded-lg bg-white/60 p-3">
                    <span lang="en" className="block text-lg">
                        {SIGN.en}
                    </span>
                    <span lang="vi" className="font-medium">
                        {SIGN.vi}
                    </span>
                </p>
            )}
            {PATIENTS.map(({ who }) => {
                const { by, en, vi } = complaints[who];
                const known = given.includes(who);
                return (
                    <section
                        key={who}
                        className={
                            known
                                ? 'rounded-lg bg-white/60 p-3'
                                : 'p-3 opacity-55'
                        }
                    >
                        <h3 className="text-[#ba4374]">{text(by)}</h3>
                        {known ? (
                            <p>
                                <span
                                    lang="en"
                                    className="block text-lg leading-snug"
                                >
                                    {en}
                                </span>
                                <span lang="vi" className="font-medium">
                                    {vi}
                                </span>
                            </p>
                        ) : (
                            <p>…</p>
                        )}
                    </section>
                );
            })}
            {stage === 'done' && (
                <p className="rounded-lg bg-[#fbd452] p-3 font-semibold">
                    {text({
                        en: 'Ms. Yen read “sleep”. The island heard “sheep”.',
                        vi: 'Cô Yến đọc “sleep” (ngủ). Cả đảo nghe thành “sheep” (cừu).',
                    })}
                </p>
            )}
        </div>
    );
}
