import { useState } from 'react';
import { Result as Card } from '../../kit/panels';
import { text } from '../../kit/words';
import { asks, facts, report, steps } from '../data/talk';
import type { TowerRun } from '../engine/run';
import { Ticket } from './ticket';

export function Result({
    run,
    onAgain,
}: {
    run: TowerRun;
    onAgain: () => void;
}) {
    const [{ missed, time }] = useState(run.game);
    return (
        <Card
            time={time}
            known={[
                text(
                    "The nine o'clock news is saved, and Scribble has its own show at eleven.",
                    'Bản tin chín giờ đã lên sóng. Mười một giờ đêm Scribble có chương trình riêng.',
                ),
                text(
                    'The eight pieces make one ticket: the old station, tomorrow at seven.',
                    'Tám mảnh ghép thành một tấm vé: ga cũ, bảy giờ sáng mai.',
                ),
            ]}
            open={[
                text(
                    'Who is waiting under the roof of the station?',
                    'Ai đang đợi dưới mái hiên nhà ga?',
                ),
            ]}
            next={text(
                "Keep the ticket safe. And don't be late!",
                'Giữ kỹ tấm vé nhé. Và đừng trễ!',
            )}
            again={[
                ...asks
                    .filter((_, i) => missed[`1-${i}`])
                    .map(({ ask }) => ask.en),
                ...steps
                    .filter((_, i) => missed[`2-${i}`])
                    .map(({ full }) => full.en),
                ...(missed['3-0']
                    ? facts.filter(({ right }) => right).map(({ en }) => en)
                    : []),
                ...report
                    .filter((_, i) => missed[`4-${i}`])
                    .map(({ en }) => en),
            ]}
            onAgain={onAgain}
        >
            <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/journey/tomorrow-station/scribble-happy.webp"
                    alt=""
                    className="h-28 shrink-0"
                />
                <Ticket n={8} className="w-56 -rotate-3" />
            </div>
        </Card>
    );
}
