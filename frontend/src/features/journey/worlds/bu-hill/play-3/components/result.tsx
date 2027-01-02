import { useState } from 'react';
import { sentence } from '../../../../street/logic/sentence';
import { Result as Card } from '../../place/panels';
import { answers, noises } from '../data/talk';
import type { YardRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: YardRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            title={{ en: 'You have the list', vi: 'Có tờ danh sách rồi' }}
            known={[
                {
                    en: 'The list is right. Kiki does not read it: he sings a song.',
                    vi: 'Danh sách ghi đúng. Kiki không đọc nó, chỉ hát một bài thuộc lòng.',
                },
                {
                    en: 'Kiki repeats what it hears, even in Bu’s voice.',
                    vi: 'Kiki nghe gì nhắc nấy, nhắc bằng cả giọng của Bu.',
                },
            ]}
            open={[
                {
                    en: 'Who will believe the real Bu now?',
                    vi: 'Giờ ai còn tin Bu thật nữa?',
                },
                {
                    en: 'What is the song in the little book about?',
                    vi: 'Bài hát trong quyển sổ nhỏ nói gì?',
                },
            ]}
            next={{
                en: 'Look at “Where, which way, what time?” once more, then knock at the doors.',
                vi: 'Xem lại bài “Ở đâu, đi lối nào, lúc mấy giờ?”, rồi đi gõ cửa từng nhà.',
            }}
            time={time}
            again={[
                ...noises
                    .filter(({ id }) => missed[id])
                    .map((each) => sentence(each, each.answer)),
                ...(missed.answer ? [answers[2].text.en] : []),
            ]}
            onAgain={onAgain}
        />
    );
}
