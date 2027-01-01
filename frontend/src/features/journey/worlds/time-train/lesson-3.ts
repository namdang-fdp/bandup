/** After chapter 3: what had happened before that. */
import { bu, choice, gap, t, tiles, type Lesson } from '../../data/lesson';

export const lesson: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'time-train/film-4',
        actors: [],
        bu: { x: 0.5, y: 0.97, size: 0.34 },
    },
    lines: [
        bu(
            'The train stopped because An had pulled the red handle.',
            'Tàu dừng vì An đã kéo cái tay cầm đỏ.',
        ),
        bu(
            'Because An had pulled the red handle the train stopped.',
            'Vì An đã kéo cái tay cầm đỏ nên tàu dừng.',
        ),
        bu(
            'An pulled it because his turtle had disappeared.',
            'An kéo nó vì con rùa đã biến mất.',
        ),
        bu(
            'Because his turtle had disappeared An pulled it.',
            'Vì con rùa đã biến mất nên An kéo nó.',
        ),
        bu(
            'The box fell over because Ms. Vy had dropped the soup.',
            'Cái hộp đổ vì chị Vy đã làm rơi súp.',
        ),
        bu(
            'Because Ms. Vy had dropped the soup the box fell over.',
            'Vì chị Vy đã làm rơi súp nên cái hộp đổ.',
        ),
        bu(
            'She dropped it because she had slipped on a screw.',
            'Chị ấy làm rơi vì đã trượt phải con ốc.',
        ),
        bu(
            'Because she had slipped on a screw she dropped it.',
            'Vì đã trượt phải con ốc nên chị ấy làm rơi.',
        ),
        bu(
            'Somebody had opened the clock before the tunnel.',
            'Có người đã mở đồng hồ trước khi vào hầm.',
        ),
        bu(
            'Before the tunnel somebody had opened the clock.',
            'Trước khi vào hầm, có người đã mở đồng hồ.',
        ),
        bu('Somebody had opened the clock.', 'Có người đã mở đồng hồ.'),
    ],
    rule: {
        text: [
            'Khi đang kể chuyện quá khứ mà nhắc tới việc xảy ra trước đó nữa, dùng had + V3.',
            'Mọi chủ ngữ đều dùng “had”.',
        ],
        pair: [
            t('When I arrived, the train left.', 'Mình tới rồi tàu mới chạy.'),
            t(
                'When I arrived, the train had left.',
                'Mình tới thì tàu đã đi mất rồi.',
            ),
        ],
    },
    exercises: [
        choice(
            'tt3-1',
            t(
                'When we got to the platform, it was empty. The train ___.',
                'Bọn mình ra tới sân ga thì không còn ai. Tàu đã đi rồi.',
            ),
            ['has left', 'had left', 'leaves'],
            1,
            'Tàu đi trước khi mình tới, mà chuyện đang kể ở quá khứ: “had left”.',
        ),
        choice(
            'tt3-2',
            t(
                'Vy slipped because somebody had left a screw on the floor. Which happened first?',
                'Vy trượt chân vì có người đã để con ốc trên sàn. Việc nào xảy ra trước?',
            ),
            ['Vy slipped.', 'Somebody left a screw on the floor.'],
            1,
            'Việc có “had” xảy ra trước: con ốc nằm đó rồi chị Vy mới trượt.',
        ),
        choice(
            'tt3-3',
            t(
                'An was crying because his turtle ___.',
                'An khóc vì con rùa đã biến mất.',
            ),
            ['had disappeared', 'disappears', 'has disappeared'],
            0,
            'Đang kể quá khứ (“was crying”) nên việc trước đó dùng “had disappeared”.',
        ),
        gap(
            'tt3-4',
            t(
                'It was my first trip. I had never ___ on a train before.',
                'Đó là chuyến đi đầu tiên. Trước đó mình chưa từng đi tàu.',
            ),
            ['been', 'travelled', 'traveled', 'gone', 'ridden'],
            ['was', 'been', 'be'],
            'Sau “had never” là V3. V3 của “be” là “been”.',
        ),
        tiles(
            'tt3-5',
            t(
                'Ghép câu: Chú ấy đã mở đồng hồ trước khi bọn mình lên tàu.',
                'Dùng hết các mảnh.',
            ),
            ['he', 'had opened', 'the clock', 'before', 'we got on'],
            'Mở đồng hồ xảy ra trước nên dùng “had opened”. “before” đi với việc sau.',
            {
                also: [
                    ['before', 'we got on', 'he', 'had opened', 'the clock'],
                ],
            },
        ),
        tiles(
            'tt3-6',
            t(
                'Ghép câu: Súp nguội vì chị ấy đã nấu từ quá sớm.',
                'Dùng hết các mảnh.',
            ),
            ['the soup was cold', 'because', 'she', 'had made it', 'too early'],
            '“because” đứng trước nguyên nhân: nấu quá sớm, xảy ra trước, nên là “had made”.',
            {
                also: [
                    [
                        'because',
                        'she',
                        'had made it',
                        'too early',
                        'the soup was cold',
                    ],
                ],
            },
        ),
        choice(
            'tt3-7',
            t(
                "I ___ my breakfast before I left home, so I wasn't hungry on the train.",
                'Mình đã ăn sáng trước khi ra khỏi nhà nên trên tàu không đói.',
            ),
            ['have had', 'had had', 'have'],
            1,
            'Ăn sáng xong rồi mới ra khỏi nhà. “have breakfast” ở quá khứ hoàn thành là “had had”.',
        ),
    ],
    words: [
        t('handle', 'tay cầm'),
        t('pull', 'kéo'),
        t('disappear', 'biến mất'),
        t('drop', 'làm rơi'),
        t('screw', 'con ốc'),
        t('empty', 'trống'),
        t('stop', 'dừng'),
        t('backwards', 'ngược'),
    ],
};
