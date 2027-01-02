import { Found } from '../../kit/panels';
import { text } from '../../kit/words';
import { BULBS, bulbs, said, wires } from '../data/talk';
import type { StationRun } from '../engine/run';

/** The bulbs you have, and the lines that shine. */
export function Clues({ run }: { run: StationRun }) {
    const { taken, joined, stage } = run.game;
    return (
        <Found
            empty={text(
                'Nothing yet. Ms. Ngan is in the studio.',
                'Chưa có gì. Cô Ngân đang ở trong phòng thu.',
            )}
            list={[
                ...BULBS.filter((id) => joined.includes(id)).map((id) => ({
                    title: text('News that is whole again', 'Tin đã nối xong'),
                    line: wires[id].line,
                })),
                ...taken
                    .filter((id) => !joined.includes(id))
                    .map((id) => ({
                        title: text(bulbs[id].word, bulbs[id].word),
                        note: bulbs[id].does,
                    })),
                ...(stage === 'meet'
                    ? []
                    : [
                          {
                              title: text('Ms. Ngan', 'Cô Ngân'),
                              line: said.meet[1],
                          },
                      ]),
            ]}
        />
    );
}
