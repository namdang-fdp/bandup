import { Result as Card, type Story } from '../../place/result';
import { asks } from '../data/talk';
import type { TowerRun } from '../engine/run';

const story: Story = {
    title: { en: 'They were never rules', vi: 'Chưa bao giờ là luật' },
    face: { who: 'kien', pose: 'nervous' },
    known: [
        {
            en: 'Every rule was a health tip that the drums had covered.',
            vi: 'Luật nào cũng là một lời khuyên sức khoẻ bị tiếng trống át mất chữ.',
        },
        {
            en: 'An old man sits under the loudspeaker and plays.',
            vi: 'Ngay dưới loa có một ông già đang chơi nhạc.',
        },
    ],
    open: [
        {
            en: 'Does he know how loud he is?',
            vi: 'Ông có biết mình ồn tới mức nào không?',
        },
        {
            en: 'And why does he not hear Bu?',
            vi: 'Và sao ông không nghe thấy Bu?',
        },
    ],
    next: {
        en: 'Talk to him, in the middle of his drums.',
        vi: 'Nói chuyện với ông, giữa tiếng trống.',
    },
};
export const Result = ({
    run,
    onAgain,
}: {
    run: TowerRun;
    onAgain: () => void;
}) => (
    <Card
        saved={run.game}
        story={story}
        asks={Object.values(asks)}
        onAgain={onAgain}
    />
);
