import { useState } from 'react';
import { sentence } from '../../../../street/logic/sentence';
import { Result as Card } from '../../place/panels';
import { asks } from '../data/talk';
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
            title={{ en: 'Everything is home', vi: 'Đồ đã về đúng nhà' }}
            known={[
                {
                    en: 'Who uses a thing now is not always its owner.',
                    vi: 'Người đang dùng một món chưa chắc là chủ của nó.',
                },
                {
                    en: 'Every house got the things of another house.',
                    vi: 'Nhà nào cũng bị giao nhầm đồ của nhà khác.',
                },
            ]}
            open={[
                {
                    en: "How does Linh's fish tank get home without a fall?",
                    vi: 'Bể cá của Linh nặng thế, làm sao đưa lên số 7?',
                },
                {
                    en: 'Who mixed up the addresses?',
                    vi: 'Ai đã đọc nhầm địa chỉ?',
                },
            ]}
            next={{
                en: 'Look at “Now or always?” once more, then save the fish.',
                vi: 'Xem lại bài “Lúc này hay luôn luôn?”, rồi cứu bể cá khỏi con mèo.',
            }}
            time={time}
            again={asks
                .filter(({ id }) => missed[id])
                .map((each) => sentence(each, each.answer))}
            onAgain={onAgain}
        />
    );
}
