import { useState } from 'react';
import { sentence } from '../../../../street/logic/sentence';
import { Result as Card } from '../../place/panels';
import { asks, doors, road, type DoorId } from '../data/talk';
import type { HillGame } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: HillGame;
    onAgain: () => void;
}) {
    const [{ missed, time, cat }] = useState(run.game);
    return (
        <Card
            title={{ en: 'You are the real Bu', vi: 'Đúng là Bu thật' }}
            known={[
                {
                    en: 'Kiki does not understand the questions. It only repeats sentences.',
                    vi: 'Kiki không hiểu câu hỏi, nó chỉ nhắc lại câu thuộc lòng.',
                },
                {
                    en: 'Whoever listens to the question can answer it.',
                    vi: 'Nghe kỹ câu hỏi thì đáp được, không cần học thuộc.',
                },
            ]}
            open={[
                {
                    en: 'Can a new question beat one hundred sentences?',
                    vi: 'Một câu hỏi mới có thắng nổi một trăm câu thuộc lòng?',
                },
                {
                    en: 'What is the song in the little book about?',
                    vi: 'Bài hát trong quyển sổ nhỏ nói gì?',
                },
            ]}
            next={{
                en: 'Look at “Questions and short answers” once more, then up to the roof.',
                vi: 'Xem lại bài “Hỏi gì, đáp nấy”, rồi lên sân thượng lấy lại thùng đồ.',
            }}
            time={time}
            again={[
                ...(['sau', 'minh', 'linh'] as DoorId[])
                    .filter((id) => missed[id])
                    .map(
                        (id) =>
                            doors[id].replies.find(
                                (each) => each.id === doors[id].right(cat),
                            )!.text.en,
                    ),
                ...road
                    .filter(({ id }) => missed[id])
                    .map(({ answers }) => answers[0].text),
                ...asks
                    .filter(({ id }) => missed[id])
                    .map((each) => sentence(each, each.answer)),
            ]}
            onAgain={onAgain}
        />
    );
}
