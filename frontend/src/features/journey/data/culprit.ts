/** Everything that differs with who took the parcel: levels 10, 11, 14 and the end. */
import { BLAMED, NAMES } from './cast';
import type { Card, Line, Suspect, Text } from './types';

/** The three statements of level 5: everybody says the same in every game. */
export const STATEMENTS: Record<Suspect, Text[]> = {
    nam: [
        {
            en: "I got to Bu's house at five past eight.",
            vi: 'Mình đến nhà Bu lúc 8 giờ 5.',
        },
        {
            en: 'I rang the bell, but nobody came.',
            vi: 'Mình bấm chuông nhưng không ai ra.',
        },
        {
            en: 'So I left the parcel at the door and took a photo.',
            vi: 'Nên mình để gói hàng ở cửa rồi chụp một tấm ảnh.',
        },
        {
            en: 'Then I went straight to my next customer.',
            vi: 'Sau đó mình đi thẳng tới khách tiếp theo.',
        },
        {
            en: 'She lives on the other side of town, so I had to hurry.',
            vi: 'Cô ấy ở tận bên kia thành phố nên mình phải vội.',
        },
        {
            en: "I didn't come back to this street.",
            vi: 'Mình không hề quay lại con phố này.',
        },
    ],
    hoa: [
        { en: 'I was at home all evening.', vi: 'Tôi ở nhà cả buổi tối.' },
        {
            en: "I ordered some noodles because I didn't want to cook.",
            vi: 'Tôi gọi mì vì không muốn nấu.',
        },
        {
            en: "I heard a motorbike at about eight, but I didn't look out.",
            vi: 'Khoảng 8 giờ tôi nghe tiếng xe máy, nhưng không ngó ra.',
        },
        { en: 'I hate the rain, you know.', vi: 'Tôi ghét mưa lắm, biết mà.' },
        {
            en: "I didn't go outside at all.",
            vi: 'Tôi không hề bước ra ngoài.',
        },
    ],
    tu: [
        {
            en: "I started work at seven, and I've been in my booth ever since.",
            vi: 'Tôi vào ca lúc 7 giờ và ngồi trong chốt từ đó tới giờ.',
        },
        {
            en: 'One visitor came in during that time.',
            vi: 'Trong thời gian đó có một người khách vào.',
        },
        {
            en: 'I checked her name and opened the gate.',
            vi: 'Tôi kiểm tra tên cô ấy rồi mở cổng.',
        },
        { en: 'It was a quiet night.', vi: 'Đêm đó yên ắng.' },
        {
            en: "I didn't leave my booth, not even for a minute.",
            vi: 'Tôi không rời chốt, dù chỉ một phút.',
        },
    ],
};

const PAPERS: Record<
    Suspect,
    { title: Text; innocent: string; guilty: string }
> = {
    nam: {
        title: {
            en: 'Message to Nam from the next customer',
            vi: 'Tin nhắn khách kế tiếp gửi Nam',
        },
        innocent:
            'Thank you! You were right on time. 8:15 and the food was still hot.',
        guilty: "It's 8:25 and I'm still waiting! You said 8:15. Where are you?",
    },
    hoa: {
        title: {
            en: 'Noodle shop bill: Hoa',
            vi: 'Hoá đơn quán mì, tên Hoa',
        },
        innocent:
            '2 noodle soups. Delivered to the door. Signed by Hoa, 8:12 p.m.',
        guilty: '2 noodle soups. Collected at the shop by Hoa, 8:10 p.m.',
    },
    tu: {
        title: { en: "Mr. Tu's gate book", vi: 'Sổ cổng của chú Tư' },
        innocent:
            '8:10 p.m. Visitor: Lan. Checked by Tu. We talked until 8:20.',
        guilty: '8:10 p.m. Visitor: Lan. There was nobody in the booth, so I opened the gate myself.',
    },
};

export const PAPER_IDS: Record<Suspect, string> = {
    nam: 'message',
    hoa: 'bill',
    tu: 'book',
};

/** The three papers as they read in this game. */
export function papers(culprit: Suspect): Card[] {
    return (['nam', 'hoa', 'tu'] as const).map((who) => ({
        id: PAPER_IDS[who],
        who,
        title: PAPERS[who].title,
        text: PAPERS[who][who === culprit ? 'guilty' : 'innocent'],
    }));
}

export const CAMERA: Record<Suspect, { thing: string; vi: string }> = {
    nam: { thing: 'yellow backpack', vi: 'ba lô vàng' },
    hoa: { thing: 'magenta umbrella', vi: 'chiếc ô hồng' },
    tu: { thing: 'flashlight', vi: 'đèn pin' },
};

export const note = (culprit: Suspect) =>
    `I saw ${NAMES[BLAMED[culprit]]} running with a box at 8:12. Trust me.`;

/** The three conclusions of level 11. The third one clears the one the note blames. */
export const DEDUCTIONS: Record<Suspect, [Text, Text, Text]> = {
    nam: [
        {
            en: "He can't have gone straight to his customer.",
            vi: 'Anh ấy không thể đã đi thẳng tới khách.',
        },
        {
            en: "He must have come back to Bu's house.",
            vi: 'Anh ấy hẳn đã quay lại nhà Bu.',
        },
        {
            en: "Mr. Tu can't have been at the door at 8:12. He was talking to Lan.",
            vi: 'Chú Tư không thể ở cửa lúc 8:12. Chú đang nói chuyện với Lan.',
        },
    ],
    hoa: [
        {
            en: "She can't have stayed at home.",
            vi: 'Cô ấy không thể đã ở yên trong nhà.',
        },
        {
            en: 'She must have gone out in the rain.',
            vi: 'Cô ấy hẳn đã ra ngoài trời mưa.',
        },
        {
            en: "Nam can't have been at the door at 8:12. He was across town by 8:15.",
            vi: 'Nam không thể ở cửa lúc 8:12. 8:15 anh đã ở bên kia thành phố.',
        },
    ],
    tu: [
        {
            en: "He can't have been in his booth.",
            vi: 'Chú ấy không thể đã ngồi trong chốt.',
        },
        {
            en: "He must have walked to Bu's house.",
            vi: 'Chú ấy hẳn đã đi bộ tới nhà Bu.',
        },
        {
            en: "Ms. Hoa can't have been at the door at 8:12. She was signing for her noodles.",
            vi: 'Cô Hoa không thể ở cửa lúc 8:12. Cô đang ký nhận mì.',
        },
    ],
};

/** The statement the Fox reads in round 1, with one part changed. */
export const FOX_READS: Record<
    Suspect,
    { parts: string[]; answer: number; said: Text }
> = {
    nam: {
        parts: [
            "I got to Bu's house at five past eight.",
            'I rang the bell, but nobody came.',
            'So I left the parcel at the door',
            'and called Bu.',
            'Then I went straight to my next customer.',
        ],
        answer: 3,
        said: {
            en: 'He really said: "...and took a photo."',
            vi: 'Câu thật là: "...rồi chụp một tấm ảnh."',
        },
    },
    hoa: {
        parts: [
            'I was at home all evening.',
            'I ordered some noodles',
            'because my kitchen was wet.',
            "I heard a motorbike at about eight, but I didn't look out.",
            "I didn't go outside at all.",
        ],
        answer: 2,
        said: {
            en: 'She really said: "...because I didn\'t want to cook."',
            vi: 'Câu thật là: "...vì không muốn nấu."',
        },
    },
    tu: {
        parts: [
            "I started work at seven, and I've been in my booth ever since.",
            'Two visitors came in during that time.',
            'I checked her name and opened the gate.',
            'It was a quiet night.',
            "I didn't leave my booth, not even for a minute.",
        ],
        answer: 1,
        said: {
            en: 'He really said: "One visitor came in..."',
            vi: 'Câu thật là: "Một người khách vào..."',
        },
    },
};

export const CONFESSION: Record<Suspect, Line[]> = {
    nam: [
        {
            who: 'nam',
            pose: 'nervous',
            en: 'I came back to check it, and I dropped it in a puddle.',
            vi: 'Mình quay lại kiểm tra và làm rơi nó xuống vũng nước.',
        },
        {
            who: 'nam',
            pose: 'nervous',
            en: 'I took it home to dry. I was too ashamed to tell you.',
            vi: 'Mình mang về hong khô. Mình ngại quá không dám nói.',
        },
    ],
    hoa: [
        {
            who: 'hoa',
            pose: 'surprised',
            en: 'It was getting wet, so I took it inside.',
            vi: 'Nó đang bị ướt nên cô mang vào nhà.',
        },
        {
            who: 'hoa',
            pose: 'surprised',
            en: "I thought it was mine, and I opened it. Then I didn't know what to say.",
            vi: 'Cô tưởng của mình nên mở ra. Rồi không biết nói sao.',
        },
    ],
    tu: [
        {
            who: 'tu',
            pose: 'shy',
            en: 'I wanted to keep it dry, so I carried it to my booth. Then I forgot about it!',
            vi: 'Chú muốn giữ cho nó khô nên bê về chốt. Rồi quên mất!',
        },
        {
            who: 'tu',
            pose: 'shy',
            en: "I'm not supposed to leave the gate.",
            vi: 'Đáng lẽ chú không được rời cổng.',
        },
    ],
};
