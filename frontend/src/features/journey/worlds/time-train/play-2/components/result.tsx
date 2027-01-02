import { sentence } from '../../../../street/logic/sentence';
import { addressOf } from '../../../world';
import { timeTrain } from '../..';
import { Card } from '../../place/components/panels';
import { asks } from '../data/talk';
import type { DifferencesRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: DifferencesRun;
    onAgain: () => void;
}) {
    const { time, missed } = run.game;
    return (
        <Card
            title={timeTrain.titles['play-2']}
            world={addressOf(timeTrain)}
            picture="time-train/vy-happy"
            known={[
                {
                    en: 'Somebody else remembers, and helps the others',
                    vi: 'Có một người nữa cũng nhớ, và đang giúp mọi người',
                },
                {
                    en: 'The picture of the sea is in the old locker',
                    vi: 'Ảnh biển nằm trong cái tủ cũ ở toa cuối',
                },
                {
                    en: 'Somebody has counted 31 days on its door',
                    vi: 'Trên cánh tủ có 31 vạch: có người đếm từng ngày',
                },
            ]}
            open={{
                en: 'Why does the train stop at 5:40, every single day?',
                vi: 'Vì sao ngày nào tàu cũng phanh gấp lúc 5:40?',
            }}
            time={time}
            again={Object.values(asks)
                .filter(({ id }) => missed[id])
                .map((ask) => sentence(ask, ask.answer))}
            onAgain={onAgain}
        />
    );
}
