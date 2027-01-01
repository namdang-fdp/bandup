import { Result as Card, type Story } from '../../place/result';
import { asks } from '../data/talk';
import type { RaceRun } from '../engine/run';

const story: Story = {
    title: { en: 'The key is yours', vi: 'Có chìa khoá rồi!' },
    face: { who: 'hanh', pose: 'proud' },
    known: [
        {
            en: 'The key opens the radio tower. The radio is for asking Mr. Kien.',
            vi: 'Chìa khoá mở được tháp phát thanh. Có bộ đàm để hỏi chú Kiên.',
        },
        {
            en: '“Watch both hands” may have been “wash both hands”.',
            vi: '“Watch both hands” (nhìn tay) có khi là “wash both hands” (rửa tay).',
        },
    ],
    open: [
        {
            en: 'Who drums in the tower, so loud that the door shakes?',
            vi: 'Ai đánh trống trong tháp mà rung cả cửa?',
        },
    ],
    next: {
        en: 'Up the tower. Mr. Kien has painted it once and knows every floor.',
        vi: 'Leo lên tháp. Chú Kiên từng sơn tháp nên biết rõ từng tầng.',
    },
};
export const Result = ({
    run,
    onAgain,
}: {
    run: RaceRun;
    onAgain: () => void;
}) => (
    <Card
        saved={run.game}
        story={story}
        asks={Object.values(asks)}
        onAgain={onAgain}
    />
);
