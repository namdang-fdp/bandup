import { Found } from '../../kit/panels';
import { same, text } from '../../kit/words';
import { ASKS, replies, said, things, type AskId } from '../data/talk';
import type { MorningRun } from '../engine/run';

const AT: Record<AskId, string> = { khang: '8:00', ngan: '8:30', ba: '8:45' };
const NAMES = {
    khang: text('Khang', 'Khang'),
    ngan: text('Ms. Ngan', 'Cô Ngân'),
    ba: text('Mr. Ba', 'Chú Ba'),
};

/** Tomorrow as a line of times: only when, and what they said. Where it is you find out yourself. */
export function Clues({ run }: { run: MorningRun }) {
    const { asked, got, stage } = run.game;
    return (
        <Found
            empty={text(
                'Nothing yet. Thu is by the big clock.',
                'Chưa có gì. Thu đang ở cạnh đồng hồ lớn.',
            )}
            list={[
                ...ASKS.filter((id) => asked.includes(id)).map((id) => ({
                    title: text(
                        `${AT[id]} · ${NAMES[id].en} · ${things[id].en}`,
                        `${AT[id]} · ${NAMES[id].vi} · ${things[id].vi}`,
                    ),
                    // In Vietnamese too, once you have been there
                    ...(got.includes(id)
                        ? { line: replies[id] }
                        : { note: same(`“${replies[id].en}”`) }),
                })),
                ...(asked.length === ASKS.length
                    ? [
                          {
                              title: text('8:55 · the bus', '8:55 · xe buýt'),
                              note: text(
                                  'It leaves for the bakery. The interview is at nine.',
                                  'Xe chạy tới tiệm bánh. Chín giờ phỏng vấn.',
                              ),
                          },
                      ]
                    : []),
                ...(stage === 'thu'
                    ? []
                    : [{ title: text('Thu', 'Thu'), line: said.thu }]),
            ]}
        />
    );
}
