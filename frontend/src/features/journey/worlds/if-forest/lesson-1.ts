/** What chapter 1 made you use: rules that are always true, and what will happen. */
import { choice, gap, match, t, tiles, type Lesson } from '../../data/lesson';

const halves = [
    "the bees won't wake up.",
    'the fireflies wake up.',
    "you'll have to walk home.",
];
const WHY = 'Đọc lại bảng luật, rồi nghĩ vế nào hợp.';

export const lesson: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'if-forest/film-3',
        actors: [{ who: 'pip', pose: 'smirk', x: 0.64, y: 0.93, size: 0.42 }],
        bu: { x: 0.34, y: 0.93, size: 0.33 },
        rain: true,
    },
    lines: [
        {
            who: 'bu',
            en: "If you let me pass, I'll give you a biscuit.",
            vi: 'Cho mình đi qua thì mình sẽ cho bạn một cái bánh quy.',
        },
        {
            who: 'bu',
            en: "I'll give you a biscuit if you let me pass.",
            vi: 'Mình sẽ cho bạn một cái bánh quy nếu bạn cho mình đi qua.',
        },
        {
            who: 'bu',
            en: "If you lend me a branch, I'll bring it back.",
            vi: 'Cho mình mượn một cành thì mình sẽ trả lại.',
        },
        {
            who: 'bu',
            en: "I'll bring it back if you lend me a branch.",
            vi: 'Mình sẽ trả lại nếu bạn cho mình mượn một cành.',
        },
        {
            who: 'bu',
            en: "If the rain doesn't stop, the stream will cover the path.",
            vi: 'Mưa mà không tạnh thì suối sẽ ngập mất lối đi.',
        },
        {
            who: 'bu',
            en: "The stream will cover the path if the rain doesn't stop.",
            vi: 'Suối sẽ ngập mất lối đi nếu mưa không tạnh.',
        },
    ],
    rule: {
        text: [
            'Chuyện lúc nào cũng đúng: “If” + hiện tại, hiện tại.',
            'Chuyện có thể xảy ra sắp tới: “If” + hiện tại, “will”. Không đặt “will” ngay sau “If”.',
        ],
        pair: [
            t(
                'If you whistle, the fireflies wake up.',
                'Huýt sáo thì đom đóm thức dậy. (luôn đúng)',
            ),
            t(
                'If you run, the bees will wake up.',
                'Chạy thì ong sẽ thức. (lần này)',
            ),
        ],
    },
    exercises: [
        choice(
            'if1-1',
            t(
                'If you ___ a light on the mushrooms, they close.',
                'Rọi đèn vào nấm thì nấm khép lại.',
            ),
            ['will shine', 'shine', 'shone'],
            1,
            'Luật luôn đúng thì cả hai vế ở hiện tại.',
        ),
        choice(
            'if1-2',
            t(
                'Take a coat. If it rains, you ___ cold.',
                'Mang áo khoác đi. Trời mưa là bạn sẽ bị lạnh.',
            ),
            ['got', 'will get', 'would have got'],
            1,
            'Chuyện sắp tới: vế sau dùng “will”.',
        ),
        choice(
            'if1-3',
            t(
                'If the rain ___, the stream will rise.',
                'Mưa mà không tạnh thì suối sẽ dâng.',
            ),
            ['not stop', "didn't stop", "doesn't stop"],
            2,
            'Sau “If” là hiện tại: “doesn’t” + động từ.',
        ),
        tiles(
            'if1-4',
            t(
                'Put the last rule of the board together.',
                'Ghép lại luật cuối trên bảng: đứng yên thì dây leo buông ra.',
            ),
            ['If', 'you stand still,', 'the vines', 'let go'],
            'Vế có “If” là điều kiện: đứng yên. Kết quả là dây buông, và cả hai đều ở hiện tại.',
        ),
        match(
            'if1-5a',
            'If you whistle,',
            'Huýt sáo thì sao?',
            halves,
            [halves[1]],
            WHY,
        ),
        match(
            'if1-5b',
            'If you miss the last bus,',
            'Lỡ chuyến xe buýt cuối thì sao?',
            halves,
            [halves[2]],
            'Lỡ xe thì sẽ phải đi bộ về: chuyện sắp tới nên có “will”.',
        ),
        match(
            'if1-5c',
            'If we stay quiet,',
            'Tụi mình giữ im lặng thì sao?',
            halves,
            [halves[0]],
            'Im lặng thì ong sẽ không thức: “won’t” là “will not”.',
        ),
        gap(
            'if1-6',
            t(
                "If the storm ___ tonight, we'll stay in the tent.",
                'Sửa câu sai ở trên: tối nay bão tới thì tụi mình sẽ ở trong lều.',
            ),
            ['comes'],
            ['came', 'comes', 'coming'],
            'Sau “If” dùng hiện tại, dù nói chuyện tối nay. Vì vậy “will come” là sai.',
            "If the storm will come tonight, we'll stay in the tent.",
        ),
        {
            id: 'if1-7',
            type: 'speak',
            prompt: t(
                'Say this one to Pip: you want him to show you the way.',
                'Nhờ Pip chỉ đường và hứa chia bữa trưa. Đọc to câu đúng, hoặc bấm vào nó.',
            ),
            options: [
                "If you show me the way, I'll share my lunch.",
                "If you carry my bag, I'll tell you a story.",
            ],
            answer: 0,
            why: 'Cả hai câu đều đúng ngữ pháp. “Show me the way” là chỉ đường, “share my lunch” là chia bữa trưa.',
        },
    ],
    words: [
        t('path', 'lối đi'),
        t('stream', 'con suối'),
        t('branch', 'cành cây'),
        t('root', 'rễ cây'),
        t('mushroom', 'nấm'),
        t('firefly', 'đom đóm'),
        t('slip', 'trượt chân'),
        t('rise', 'dâng lên'),
    ],
};
