import { useState } from 'react';
import { sentence } from '../../../../street/logic/sentence';
import { Result as Card } from '../../kit/panels';
import { text } from '../../kit/words';
import { HELPS, puzzles, said } from '../data/talk';
import type { SquareRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: SquareRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            time={time}
            known={[
                text(
                    'The station is always right about tomorrow.',
                    'Đài nói đúng về ngày mai.',
                ),
                text(
                    `But the last news was three stories in one: “${said.hook.en}”`,
                    `Nhưng tin cuối là ba tin trộn lại: “${said.hook.vi}”`,
                ),
            ]}
            open={[
                text('Who mixes up the news?', 'Ai trộn tin?'),
                text(
                    'Will Thu really be late?',
                    'Thu có trễ buổi phỏng vấn thật không?',
                ),
            ]}
            next={text(
                'Go up to the radio station.',
                'Lên đài phát thanh xem chuyện gì xảy ra.',
            )}
            again={HELPS.filter((id) => missed[id]).map((id) =>
                sentence(puzzles[id], puzzles[id].answer),
            )}
            onAgain={onAgain}
        />
    );
}
