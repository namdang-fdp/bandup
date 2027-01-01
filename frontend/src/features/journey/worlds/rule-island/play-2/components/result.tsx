import { Result as Card, type Story } from '../../place/result';
import { asks } from '../data/talk';
import type { CareRun } from '../engine/run';

const story: Story = {
    title: { en: 'Sleep, not sheep', vi: 'Ngủ, chứ không phải cừu' },
    face: { who: 'yen', pose: 'surprised' },
    known: [
        {
            en: 'Ms. Yen reads the voice of the loudspeaker. She reads tips, not rules.',
            vi: 'Giọng trên loa là của cô Yến. Cô đọc lời khuyên, không phải luật.',
        },
        {
            en: 'She read “enough sleep”. The island heard “enough sheep”.',
            vi: 'Cô đọc “enough sleep”, cả đảo nghe thành “enough sheep”.',
        },
    ],
    open: [
        {
            en: 'What happens to her words on the way through the tower?',
            vi: 'Lời cô đọc đi qua tháp thì bị làm sao?',
        },
        { en: 'And who drums up there?', vi: 'Và ai đánh trống trên đó?' },
    ],
    next: {
        en: 'The tower is locked. Mr. Kien gives the key to whoever wins the race tomorrow.',
        vi: 'Tháp đang khoá. Mai chú Kiên treo chìa khoá làm giải cho cuộc đua.',
    },
};
export const Result = ({
    run,
    onAgain,
}: {
    run: CareRun;
    onAgain: () => void;
}) => (
    <Card
        saved={run.game}
        story={story}
        asks={Object.values(asks)}
        onAgain={onAgain}
    />
);
