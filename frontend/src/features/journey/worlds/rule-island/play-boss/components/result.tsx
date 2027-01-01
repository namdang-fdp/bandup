import { Result as Card, type Story } from '../../place/result';
import { asks } from '../data/talk';
import type { BossRun } from '../engine/run';

const story: Story = {
    title: { en: 'A quiet island', vi: 'Đảo yên bình' },
    face: { who: 'kien', pose: 'happy' },
    known: [
        {
            en: 'The rules were health tips. Mr. Noise never knew how loud he was: nobody had told him.',
            vi: 'Luật là lời khuyên sức khoẻ bị nghe nhầm. Ông Ồn không biết mình ồn, vì chưa ai nói với ông.',
        },
        {
            en: 'Music every evening at six. Everybody likes this rule.',
            vi: 'Sáu giờ tối nào cũng có nhạc: luật này thì ai cũng thích.',
        },
    ],
    open: [
        {
            en: 'Who leaves the pieces of the ticket for Bu? There are four by now.',
            vi: 'Ai để lại mấy mảnh vé cho Bu? Giờ đã có bốn mảnh.',
        },
    ],
    next: {
        en: 'Detective Town. The hat is on its way to the new room.',
        vi: 'Thành Phố Thám Tử. Chiếc mũ đang được giao tới phòng mới.',
    },
};
export const Result = ({
    run,
    onAgain,
}: {
    run: BossRun;
    onAgain: () => void;
}) => (
    <Card
        saved={run.game}
        story={story}
        asks={Object.values(asks)}
        onAgain={onAgain}
    />
);
