import { useState } from 'react';
import { sentence } from '../../../../street/logic/sentence';
import { Result as Card } from '../../place/panels';
import { turns } from '../data/talk';
import type { LineRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: LineRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            title={{ en: 'All the way up', vi: 'Lên tới nơi rồi' }}
            known={[
                {
                    en: 'The fish are safe at number 7.',
                    vi: 'Cá đã an toàn ở số 7.',
                },
                {
                    en: 'The label was right. Kiki read it to Mr. Binh.',
                    vi: 'Nhãn ghi đúng. Kiki là người đọc nhãn cho bác Bình.',
                },
            ]}
            open={[
                {
                    en: 'Why does Kiki always say five, one, three, seven?',
                    vi: 'Vì sao lúc nào Kiki cũng đọc năm, một, ba, bảy?',
                },
                {
                    en: 'What is in the little book under its wing?',
                    vi: 'Quyển sổ nhỏ dưới cánh Kiki có gì?',
                },
            ]}
            next={{
                en: 'Look at “Who gets what?” once more, then go to the truck.',
                vi: 'Xem lại bài “Đưa cái gì cho ai?”, rồi xuống chỗ xe tải.',
            }}
            time={time}
            again={turns
                .filter(({ id }) => missed[id])
                .map((each) => sentence(each, each.answer))}
            onAgain={onAgain}
        />
    );
}
