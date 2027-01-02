import { useState } from 'react';
import { Result as Card } from '../../kit/panels';
import { text } from '../../kit/words';
import { forks, gates, ORDER, parts } from '../data/talk';
import type { HillRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: HillRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            time={time}
            known={[
                text(
                    'Scribble is made of paragraphs that somebody threw away.',
                    'Scribble là những đoạn văn bị người ta bỏ đi.',
                ),
            ]}
            open={[
                text('How can you make it stop?', 'Làm sao để nó chịu thôi?'),
            ]}
            next={text(
                "It is 8:28. Go up the tower, and build the real nine o'clock news.",
                'Đã 8:28. Lên tháp và ghép bản tin chín giờ thật.',
            )}
            again={[
                ...forks.filter((_, i) => missed[i]).map(({ call }) => call.en),
                ...gates
                    .filter((_, i) => missed[`g${i}`])
                    .map(({ ask }) => ask.en),
                ...(missed.news ? [parts[ORDER[3]].en] : []),
            ]}
            onAgain={onAgain}
        />
    );
}
