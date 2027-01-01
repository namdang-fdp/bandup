import { useState } from 'react';
import { useText } from '../../place/text';
import { pairs, words } from '../data/talk';
import type { BossRun } from '../engine/run';

/** What he has shouted, and what is known by now. */
export function Clues({ run }: { run: BossRun }) {
    const text = useText();
    const [{ knows, stage }] = useState(run.game);
    const heard = [...Object.values(words), ...pairs]
        .map((each) => each.heard)
        .filter(({ id }) => run.desk.knows(id));
    return (
        <div className="grid gap-3">
            <p className="font-medium">
                {text(
                    knows || stage === 'end' || stage === 'done'
                        ? {
                              en: 'Mr. Noise does not hear well. He thought that his drums were quiet.',
                              vi: 'Tai ông Ồn kém đã lâu. Ông cứ tưởng trống của mình nhỏ xíu.',
                          }
                        : {
                              en: 'He plays under the loudspeaker every morning at six, when Ms. Yen reads her tips.',
                              vi: 'Sáu giờ sáng nào ông cũng chơi trống ngay dưới loa, đúng lúc cô Yến đọc lời khuyên.',
                          },
                )}
            </p>
            {heard.map(({ id, en, vi }) => (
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
