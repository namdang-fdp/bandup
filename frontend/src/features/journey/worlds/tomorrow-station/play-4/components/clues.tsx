import { Found } from '../../kit/panels';
import { text } from '../../kit/words';
import { forks, gates, ORDER, parts } from '../data/talk';
import type { HillRun } from '../engine/run';
import { holds } from '../logic/game';

/** Who called what, what the gates asked, and the news as far as it is right. */
export function Clues({ run }: { run: HillRun }) {
    const { fork, gate, parts: mine, stage } = run.game;
    const news = stage === 'done' ? ORDER : mine.slice(0, holds(mine));
    return (
        <Found
            empty={text(
                'Nothing yet. Your friends will call to you on the way.',
                'Chưa có gì. Trên đường sẽ có bạn gọi chỉ lối.',
            )}
            list={[
                ...news.map((id, i) => ({
                    title: text(
                        `The news, sentence ${i + 1}`,
                        `Bản tin, câu ${i + 1}`,
                    ),
                    line: { who: 'bu' as const, ...parts[id] },
                })),
                ...gates.slice(0, gate).flatMap(({ ask, sheets }, i) => [
                    {
                        title: text(`Gate ${i + 1}`, `Cổng ${i + 1}`),
                        line: ask,
                    },
                    ...sheets
                        .filter(({ right }) => right)
                        .map(({ en, vi }) => ({
                            line: { who: 'bu' as const, en, vi },
                        })),
                ]),
                ...forks.slice(0, fork).map(({ call }) => ({
                    title: text('They called', 'Bạn gọi'),
                    line: call,
                })),
            ]}
        />
    );
}
