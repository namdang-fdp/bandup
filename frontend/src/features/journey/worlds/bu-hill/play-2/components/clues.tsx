import { useState } from 'react';
import { sentence } from '../../../../street/logic/sentence';
import { useText } from '../../place/panels';
import { turns } from '../data/talk';
import type { LineRun } from '../engine/run';

/** What went up the hill, and the sentences that did it. */
export function Clues({ run }: { run: LineRun }) {
    const say = useText();
    const [{ done, part }] = useState(run.game);
    return (
        <>
            <h2 className="mb-3 text-2xl">
                {say({ en: 'Up to number 7', vi: 'Đưa lên số 7' })}
            </h2>
            <ul className="grid gap-2 text-[17px] leading-snug">
                {turns.map((turn) => {
                    const ok = done.includes(turn.id);
                    return (
                        <li
                            key={turn.id}
                            className="border-b-2 border-dashed border-[#351d2d]/20 pb-1.5"
                        >
                            <span className="text-[#ba4374]">
                                {say(turn.item)}
                            </span>
                            {ok && ' ✓'}
                            {ok && (
                                <p className="text-base font-medium">
                                    <span lang="en">
                                        {sentence(turn, turn.answer)}
                                    </span>{' '}
                                    <span lang="vi">{turn.meaning}</span>
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
            <p className="mt-4 text-base font-medium">
                {part === 'done' || part === 'end'
                    ? say({
                          en: 'Kiki read the addresses to Mr. Binh.',
                          vi: 'Kiki là người đọc địa chỉ cho bác Bình.',
                      })
                    : say({
                          en: 'Who read the addresses? We do not know yet.',
                          vi: 'Ai đã đọc nhầm địa chỉ? Chưa biết.',
                      })}
            </p>
        </>
    );
}
