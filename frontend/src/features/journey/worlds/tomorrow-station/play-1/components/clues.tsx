import { Found } from '../../kit/panels';
import { text } from '../../kit/words';
import { HELPS, NEWS, news, puzzles, said } from '../data/talk';
import type { SquareRun } from '../engine/run';
import { sentence } from '../../../../street/logic/sentence';

/** What you have said, and the news that is whole again. */
export function Clues({ run }: { run: SquareRun }) {
    const { helped, solved, met } = run.game;
    return (
        <Found
            empty={text(
                'Nothing yet. Somebody in the square needs help.',
                'Chưa có gì. Trong quảng trường có người cần giúp.',
            )}
            list={[
                ...NEWS.filter((id) => solved.includes(id)).map((id) => ({
                    title: text('News for tomorrow', 'Tin của ngày mai'),
                    line: news[id].line,
                })),
                ...(met
                    ? said.khang.map((line) => ({
                          title: text('Khang', 'Khang'),
                          line,
                      }))
                    : []),
                ...(helped.includes('thu')
                    ? [{ title: text('Thu', 'Thu'), line: said.thu }]
                    : []),
                ...HELPS.filter((id) => helped.includes(id)).map((id) => ({
                    title: text('You said', 'Bu đã nói'),
                    line: {
                        who: 'bu' as const,
                        en: sentence(puzzles[id], puzzles[id].answer),
                        vi: puzzles[id].meaning,
                    },
                })),
            ]}
        />
    );
}
