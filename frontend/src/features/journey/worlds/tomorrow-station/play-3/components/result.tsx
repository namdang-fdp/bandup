import { useState } from 'react';
import { sentence } from '../../../../street/logic/sentence';
import { Result as Card } from '../../kit/panels';
import { text } from '../../kit/words';
import { ASKS, puzzles, QUESTIONS, questions } from '../data/talk';
import type { MorningRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: MorningRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            time={time}
            known={[
                text(
                    'Thu will be there in time: she knows where everybody will be.',
                    'Thu sẽ tới kịp: bạn ấy biết sáng mai ai ở đâu.',
                ),
                text(
                    'Scribble has taken the nine o’clock news.',
                    'Scribble đã lấy bản tin chín giờ.',
                ),
            ]}
            open={[
                text(
                    'Why does Scribble want the news?',
                    'Vì sao Scribble lấy bản tin?',
                ),
            ]}
            next={text(
                'Follow it up the hill, before nine tonight.',
                'Đuổi theo nó lên đồi, trước 9:00 tối.',
            )}
            again={[
                ...ASKS.filter((id) => missed[id]).map((id) =>
                    sentence(puzzles[id], puzzles[id].answer),
                ),
                ...QUESTIONS.filter((id) => missed[id]).map(
                    (id) => questions[id].right.en,
                ),
            ]}
            onAgain={onAgain}
        />
    );
}
