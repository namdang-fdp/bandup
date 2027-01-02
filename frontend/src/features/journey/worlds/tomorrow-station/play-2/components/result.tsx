import { useState } from 'react';
import { Result as Card } from '../../kit/panels';
import { text } from '../../kit/words';
import { BULBS, said, wires } from '../data/talk';
import type { StationRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: StationRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            time={time}
            known={[
                text(
                    'A monster made of waste paper mixes up the news.',
                    'Một con quái bằng giấy vụn đã trộn tin.',
                ),
                text(`“${said.news.en}”`, `“${said.news.vi}”`),
            ]}
            open={[
                text(
                    'What does the paper monster want?',
                    'Con quái giấy đó muốn gì?',
                ),
            ]}
            next={text(
                'Look at tomorrow morning first, and find the three things.',
                'Xem trước sáng mai để tìm ba món đồ cho Thu.',
            )}
            again={BULBS.filter((id) => missed[id]).map(
                (id) => wires[id].line.en,
            )}
            onAgain={onAgain}
        />
    );
}
