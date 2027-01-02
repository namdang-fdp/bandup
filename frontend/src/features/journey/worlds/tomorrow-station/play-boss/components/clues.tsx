import { Found } from '../../kit/panels';
import { text } from '../../kit/words';
import { asks, facts, fair, report, said, steps } from '../data/talk';
import type { TowerRun } from '../engine/run';
import { END } from '../engine/run';

/** What you have answered on the tower, the newest first. */
export function Clues({ run }: { run: TowerRun }) {
    const { round, turn, got, end } = run.game;
    const so = (n: number, all: number) =>
        round > n ? all : round === n ? turn : 0;
    const lines = report.slice(0, so(4, report.length));
    return (
        <Found
            empty={text(
                'Nothing yet. What you answer on the tower is written here.',
                'Chưa có gì. Những câu bạn trả lời trên tháp sẽ ghi ở đây.',
            )}
            list={[
                ...(round === 5 && end > END.old
                    ? [
                          {
                              title: text('The old news', 'Bản tin cũ'),
                              line: said.old,
                          },
                      ]
                    : []),
                ...lines.map((line, i) => ({
                    title: text(
                        `The report, line ${i + 1}`,
                        `Bản tin, câu ${i + 1}`,
                    ),
                    line,
                })),
                ...(got.length ? [{ line: fair }] : []),
                ...got.map((i) => ({
                    line: {
                        who: 'bu' as const,
                        en: facts[i].en,
                        vi: facts[i].vi,
                    },
                })),
                ...steps.slice(0, so(2, steps.length)).map(({ full }) => ({
                    line: { who: 'bu' as const, ...full },
                })),
                ...asks
                    .slice(0, so(1, asks.length))
                    .flatMap(({ ask, sheets }) => [
                        {
                            title: text('The loudspeaker asked', 'Loa hỏi'),
                            line: ask,
                        },
                        ...sheets
                            .filter((sheet) => 'right' in sheet)
                            .map(({ en, vi }) => ({
                                line: { who: 'bu' as const, en, vi },
                            })),
                    ]),
            ]}
        />
    );
}
