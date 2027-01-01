import { Card } from '../../place/components/panels';
import { sentence } from '../../../../street/logic/sentence';
import { timeTrain } from '../..';
import { addressOf } from '../../../world';
import { asks, photos, WITNESSES } from '../data/talk';
import type { TunnelRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: TunnelRun;
    onAgain: () => void;
}) {
    const { time, missed } = run.game;
    return (
        <Card
            title={timeTrain.titles['play-1']}
            world={addressOf(timeTrain)}
            picture="time-train/quang-surprised"
            known={[photos.hand.shows, photos.slip.shows, photos.box.shows]}
            open={{
                en: 'Everybody forgets when time runs back. Did the one with the glove forget, too?',
                vi: 'Thời gian quay lại là ai cũng quên. Người đeo găng có quên không?',
            }}
            time={time}
            again={WITNESSES.filter((id) => missed[id]).map((id) =>
                sentence(asks[id], asks[id].answer),
            )}
            onAgain={onAgain}
        />
    );
}
