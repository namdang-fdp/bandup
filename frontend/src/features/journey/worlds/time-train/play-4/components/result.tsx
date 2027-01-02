import { sentence } from '../../../../street/logic/sentence';
import { addressOf } from '../../../world';
import { timeTrain } from '../..';
import { Card } from '../../place/components/panels';
import { asks, SIGNS } from '../data/talk';
import type { TornRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: TornRun;
    onAgain: () => void;
}) {
    const { time, missed } = run.game;
    return (
        <Card
            title={timeTrain.titles['play-4']}
            world={addressOf(timeTrain)}
            picture="time-train/quang-surprised"
            known={[
                {
                    en: 'Mr. Quang took the hands of the clock',
                    vi: 'Chú Quang đã lấy hai cái kim',
                },
                {
                    en: 'It is his last trip, and he has never seen the sea',
                    vi: 'Đây là chuyến cuối của chú, mà chú chưa từng thấy biển',
                },
                {
                    en: 'He wished for one more day, and the Hourglass heard him',
                    vi: 'Chú ước có thêm một ngày, và Đồng Hồ Cát đã nghe thấy',
                },
            ]}
            open={{
                en: 'How do you stop an hourglass as high as the ceiling?',
                vi: 'Làm sao ngăn được cái đồng hồ cát cao chạm trần?',
            }}
            time={time}
            again={[
                ...Object.values(asks)
                    .filter(({ id }) => missed[id])
                    .map((ask) => sentence(ask, ask.answer)),
                ...SIGNS.filter((_, i) => missed[`sign${i}`]).map(
                    ({ en }) => en,
                ),
            ]}
            onAgain={onAgain}
        />
    );
}
