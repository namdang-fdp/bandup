import { useState } from 'react';
import { Result as Card } from '../../place/panels';
import { said, surprises, tricks } from '../data/talk';
import type { BossRun } from '../engine/run';
import { Ticket } from './hud';

export function Result({
    run,
    onAgain,
}: {
    run: BossRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            title={{ en: 'The hill today', vi: 'Con Dốc hôm nay' }}
            known={[
                {
                    en: 'Kiki sang instead of reading. Now everything is in the right house.',
                    vi: 'Kiki hát thay vì đọc nên đồ mới lộn. Giờ đồ đã về đúng nhà.',
                },
                {
                    en: 'Who does not understand can ask: Could you say that again, please?',
                    vi: 'Nghe không hiểu thì cứ hỏi lại, không cần giả vờ hiểu.',
                },
            ]}
            open={[
                {
                    en: 'Who put the piece of a ticket into Bu’s box?',
                    vi: 'Ai bỏ mảnh vé vào thùng của Bu?',
                },
            ]}
            next={{
                en: 'Follow the whistle of the train.',
                vi: 'Đi theo tiếng còi tàu.',
            }}
            time={time}
            again={[
                ...surprises
                    .filter(({ id }) => missed[id])
                    .map(
                        ({ replies, answer }) =>
                            replies.find((each) => each.id === answer)!.text.en,
                    ),
                ...tricks
                    .filter(({ id }) => missed[id])
                    .map(
                        ({ questions }) =>
                            questions.find(({ page }) => page === undefined)!
                                .text.en,
                    ),
                ...(missed.again ? [said.again.en] : []),
            ]}
            onAgain={onAgain}
        >
            <div className="flex items-center gap-4">
                <Ticket back small />
                <p className="font-medium">
                    <span lang="en">{said.ticket.en}</span>
                </p>
            </div>
        </Card>
    );
}
