/** Lesson 3: stop drinking or stop to drink? */
import { bu, choice, gap, t, tiles, type Lesson } from '../../data/lesson';

export const lesson: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'rule-island/film-2',
        actors: [{ who: 'bao', pose: 'happy', x: 0.66, y: 0.95, size: 0.56 }],
        bu: { x: 0.43, y: 0.94, size: 0.3 },
    },
    lines: [
        {
            who: 'bao',
            en: "OK! So, how's your mum?",
            vi: 'Ừ! Thế mẹ bạn khoẻ không?',
            pose: 'happy',
        },
        bu(
            'Would you like to be our coach?',
            'Bạn muốn làm huấn luyện viên của bọn mình không?',
        ),
        bu('Do you enjoy climbing?', 'Bạn có thích leo trèo không?'),
        bu('We want to win the key.', 'Bọn cháu muốn thắng chìa khoá.'),
        bu('Stop talking and start running!', 'Thôi nói và chạy đi!'),
        bu('Start running and stop talking!', 'Thôi nói và chạy đi!'),
        bu("Don't forget to touch the flag!", 'Đừng quên chạm vào lá cờ!'),
    ],
    rule: {
        text: [
            "Dùng “-ing” sau enjoy, keep, avoid, don't mind, can't stand và sau giới từ. Dùng “to” sau want, hope, would like.",
            '“stop doing” là thôi không làm nữa. “stop to do” là dừng lại để làm.',
        ],
        pair: [
            t('Stop drinking!', 'Đừng uống nữa!'),
            t('Stop to drink.', 'Dừng lại mà uống.'),
        ],
    },
    exercises: [
        choice(
            'ri3-1',
            t('Bao enjoys ___ games.', 'Bảo thích chơi game.'),
            ['to play', 'play', 'playing'],
            2,
            'Sau “enjoy” dùng “-ing”: “enjoys playing”.',
        ),
        choice(
            'ri3-2',
            t('Hanh wants ___ the race.', 'Hạnh muốn thắng cuộc đua.'),
            ['winning', 'to win', 'win'],
            1,
            'Sau “want” dùng “to” + động từ: “wants to win”.',
        ),
        choice(
            'ri3-3',
            t(
                "Mr. Kien stopped ___. Now it's quiet again.",
                'Chú Kiên thôi hét rồi. Giờ lại yên tĩnh.',
            ),
            ['shouting', 'to shout', 'shout'],
            0,
            'Giờ im rồi, tức là chú thôi hét: “stopped shouting”. “stopped to shout” là dừng lại để hét.',
        ),
        choice(
            'ri3-4',
            t(
                'We were thirsty, so we stopped ___ some water.',
                'Bọn mình khát nên dừng lại uống nước.',
            ),
            ['drinking', 'drink', 'to drink'],
            2,
            'Khát nên dừng lại để uống: “stopped to drink”. “stopped drinking” là thôi không uống nữa.',
        ),
        gap(
            'ri3-5',
            t(
                "Don't forget ___ the door when you leave!",
                'Đừng quên khoá cửa lúc đi nhé!',
            ),
            ['to lock'],
            ['locking', 'to lock', 'lock'],
            'Đừng quên việc sắp phải làm: “forget to lock”. Việc chưa làm thì dùng “to”.',
        ),
        tiles(
            'ri3-6',
            t('She jumps very well.', 'Cô ấy nhảy giỏi.'),
            ['she', 'is good', 'at', 'jumping'],
            'Sau giới từ “at” dùng “-ing”: “good at jumping”.',
            { extra: ['to jump'] },
        ),
        tiles(
            'ri3-7',
            t(
                'Invite a friend to play with you.',
                'Bạn muốn chơi cùng bọn mình không?',
            ),
            ['would', 'you', 'like', 'to play', 'with us'],
            'Mời thì nói “Would you like to…?”, sau đó là động từ nguyên mẫu.',
            { extra: ['playing'] },
        ),
    ],
    words: [
        t('race', 'cuộc đua'),
        t('coach', 'huấn luyện viên'),
        t('beat', 'đánh bại'),
        t('climb', 'leo'),
        t('avoid', 'tránh'),
        t("can't stand", 'chịu không nổi'),
        t('proud', 'tự hào'),
        t('winner', 'người thắng'),
    ],
};
