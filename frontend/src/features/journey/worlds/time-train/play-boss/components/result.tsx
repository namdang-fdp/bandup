import { addressOf } from '../../../world';
import { timeTrain } from '../..';
import { Card, useLang } from '../../place/components/panels';
import { fullOf, GATES, PAPERS, questions } from '../data/talk';
import type { BossRun } from '../engine/run';

export function Result({
    run,
    onAgain,
}: {
    run: BossRun;
    onAgain: () => void;
}) {
    const vi = useLang() === 'vi';
    const { time, missed } = run.game;
    return (
        <Card
            title={{ en: '5:41', vi: '5:41' }}
            world={addressOf(timeTrain)}
            picture="time-train/quang-happy"
            known={[
                {
                    en: 'Mr. Quang took the hands: he wanted one more day to see the sea',
                    vi: 'Chú Quang lấy hai cái kim, vì muốn có thêm một ngày để ngắm biển',
                },
                {
                    en: 'The Hourglass gave him the same day again and again. Now it is 5:41',
                    vi: 'Đồng Hồ Cát cho chú đúng một ngày đó, lặp lại mãi. Giờ đã là 5:41',
                },
            ]}
            open={{
                en: 'Who left the other piece of the ticket behind the clock?',
                vi: 'Ai để mảnh vé kia sau cái đồng hồ?',
            }}
            extra={
                <div className="flex items-center gap-3 rounded-md border-2 border-[#351d2d] bg-white p-3">
                    <div>
                        <h3 className="mb-1 text-lg text-[#d8354a]">
                            {vi ? 'Đi tiếp' : 'Go on'}
                        </h3>
                        <p className="text-base">
                            {vi
                                ? 'Theo dấu quả táo khổng lồ.'
                                : 'Follow the giant apple.'}
                        </p>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/journey/item-ticket.webp"
                        alt=""
                        className="w-24 shrink-0 rotate-6"
                    />
                </div>
            }
            time={time}
            again={[
                ...PAPERS.filter((_, i) => missed[`paper${i}`]).map(
                    ({ en }) => en,
                ),
                ...GATES.filter((_, i) => missed[`gate${i}`]).map(fullOf),
                ...questions
                    .filter(({ id }) => missed[id])
                    .map(({ why }) => why.en),
            ]}
            onAgain={onAgain}
        />
    );
}
