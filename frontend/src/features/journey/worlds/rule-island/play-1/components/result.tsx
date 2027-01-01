import { Result as Card, type Story } from '../../place/result';
import { asks } from '../data/talk';
import type { WalkRun } from '../engine/run';

const story: Story = {
    title: { en: 'The first morning is over', vi: 'Hết buổi sáng thứ nhất' },
    face: { who: 'kien', pose: 'nervous' },
    known: [
        {
            en: 'The rules come out of the loudspeaker. A drum covers some of the words.',
            vi: 'Luật phát ra từ loa, và có tiếng trống át mất vài chữ.',
        },
        {
            en: 'Mr. Kien does not make them. He only feels safe with rules.',
            vi: 'Chú Kiên không đặt ra luật. Có luật thì chú bớt lo thôi.',
        },
    ],
    open: [
        {
            en: 'Who reads the rules in the tower? It is locked.',
            vi: 'Ai đọc luật trong tháp? Cửa tháp đang khoá.',
        },
        {
            en: 'And why should everybody get enough sheep?',
            vi: 'Và sao ai cũng phải có đủ cừu?',
        },
    ],
    next: {
        en: 'The clinic. Twelve sheep are in there, and the patients are asleep.',
        vi: 'Phòng khám. Mười hai con cừu chui vào đó, mà bệnh nhân đang ngủ.',
    },
};
export const Result = ({
    run,
    onAgain,
}: {
    run: WalkRun;
    onAgain: () => void;
}) => (
    <Card
        saved={run.game}
        story={story}
        asks={Object.values(asks)}
        onAgain={onAgain}
    />
);
