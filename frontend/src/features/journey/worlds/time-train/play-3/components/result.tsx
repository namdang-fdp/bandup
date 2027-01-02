import { sentence } from '../../../../street/logic/sentence';
import { addressOf } from '../../../world';
import { timeTrain } from '../..';
import { Card } from '../../place/components/panels';
import { LINKS } from '../data/talk';
import type { ChainRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: ChainRun;
    onAgain: () => void;
}) {
    const { time, missed } = run.game;
    return (
        <Card
            title={timeTrain.titles['play-3']}
            world={addressOf(timeTrain)}
            picture="time-train/an-happy"
            known={[
                {
                    en: 'It all began when somebody had opened the clock',
                    vi: 'Mọi chuyện bắt đầu từ lúc có người mở đồng hồ',
                },
                {
                    en: 'Without the screw on the floor the train does not stop',
                    vi: 'Nhặt con ốc đi thì tàu không phanh nữa',
                },
                {
                    en: 'And still the day began again: the hourglass turned over',
                    vi: 'Vậy mà ngày vẫn lặp lại: đồng hồ cát tự lật',
                },
            ]}
            open={{
                en: 'Who opened the clock, and why?',
                vi: 'Ai đã mở đồng hồ, và để làm gì?',
            }}
            time={time}
            again={LINKS.filter(({ id }) => missed[id]).map(({ ask }) =>
                sentence(ask, ask.answer),
            )}
            onAgain={onAgain}
        />
    );
}
