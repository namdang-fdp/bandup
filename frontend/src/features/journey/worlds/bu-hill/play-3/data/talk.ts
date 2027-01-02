/** All words of chapter 3. The English sentences are those of the script. */
import type { Line, Text } from '../../../../data/types';
import { ask, type Ask } from '../../place/ask';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const linh = line('linh');
const binh = line('binh');
const kiki = line('kiki');

export const said = {
    where: bu(
        "Mr. Binh, where's the list of names and houses?",
        'Bác Bình ơi, danh sách tên và số nhà ở đâu ạ?',
    ),
    folder: binh(
        'In a folder under the seat, next to my lunch box.',
        'Trong bìa hồ sơ dưới ghế, cạnh hộp cơm của bác.',
    ),
    guard: binh(
        'But Kiki is guarding the truck. He repeats everything he hears!',
        'Nhưng Kiki đang canh xe. Nghe gì nó cũng nhắc lại!',
    ),
    balcony: linh(
        "I'm on my balcony. I can see him. Follow my directions.",
        'Mình ở ban công. Mình thấy nó. Cứ đi theo lời mình.',
    ),
    who: kiki("Who's there? Who's there?", 'Ai đó? Ai đó?'),
    alone: kiki(
        "Hello! How are you? I'm fine, thank you!",
        'Xin chào! Bạn khoẻ không? Tôi khoẻ, cảm ơn!',
    ),
    book: bu(
        "He's talking to himself. Is that a book?",
        'Nó đang nói chuyện một mình. Kia là quyển sách à?',
    ),
    list: bu(
        'Here it is! Linh is at number seven. Minh is at number three.',
        'Đây rồi! Linh ở số bảy. Minh ở số ba.',
    ),
    song: bu(
        "The list is right. So Kiki doesn't read it. He sings a song!",
        'Danh sách đúng mà. Vậy là Kiki không đọc. Nó hát một bài thôi!',
    ),
    eating: linh(
        "It's ten past four. He's eating. Go!",
        'Bốn giờ mười rồi. Nó đang ăn. Đi đi!',
    ),
    stop: kiki('Stop! What are you doing?', 'Đứng lại! Bạn đang làm gì đó?'),
    learns: kiki(
        "I'm looking for a list! I'm looking for a list!",
        'Mình đang tìm tờ danh sách! Mình đang tìm tờ danh sách!',
    ),
    voice: bu("That's my voice!", 'Đó là giọng của mình mà!'),
    out: binh(
        "Out you go, Bu. He's shouting in my ear.",
        'Ra thôi Bu. Nó đang hét vào tai bác đây.',
    ),
    open: kiki(
        "Hello! It's Bu! Open the door!",
        'Xin chào! Bu đây! Mở cửa ra!',
    ),
} as const satisfies Record<string, Line>;

/** What Linh whispers, leg by leg. The meaning comes when you have gone the right way. */
export type LegId = 'hole' | 'tanks' | 'table' | 'ladders';
export const legs: readonly {
    id: LegId;
    whisper: Line;
    goal: Text;
    because: Text;
    wrong: Text;
}[] = [
    {
        id: 'hole',
        whisper: linh(
            "Go through the hole in the fence. Don't climb over it!",
            'Chui qua lỗ hổng ở hàng rào. Đừng trèo qua!',
        ),
        goal: {
            en: 'Get past the fence as Linh says',
            vi: 'Qua hàng rào đúng như Linh dặn',
        },
        because: {
            en: '“through” goes in at one side and out at the other.',
            vi: '“through” là xuyên qua, vào bên này ra bên kia: chui qua lỗ. “over” là vượt lên trên.',
        },
        wrong: {
            en: '“over” is above it. Tins hang on top!',
            vi: '“climb over” là trèo qua phía trên, mà Linh nói “Don’t”. Trên đó treo đầy lon! Đi “through the hole”.',
        },
    },
    {
        id: 'tanks',
        whisper: linh(
            'Walk along the wall, behind the water tanks.',
            'Đi dọc bức tường, phía sau hai bồn nước.',
        ),
        goal: {
            en: 'Go on as Linh says, to the last water tank',
            vi: 'Đi tiếp đúng như Linh dặn, tới hết bồn nước',
        },
        because: {
            en: '“along the wall” goes beside it, all the way.',
            vi: '“along the wall” là đi men theo bờ tường. Có bồn nước che nên Kiki không thấy: “behind the tanks”.',
        },
        wrong: {
            en: 'You are in front of the tanks. Dry leaves are loud!',
            vi: 'chỗ này là “in front of”, phía trước bồn, lá khô kêu rào rạo. “behind” là phía sau, sát bờ tường.',
        },
    },
    {
        id: 'table',
        whisper: linh(
            "Hide under the long table. He's looking at you!",
            'Trốn dưới cái bàn dài. Nó đang nhìn cậu!',
        ),
        goal: {
            en: 'Hide where Linh says, quick!',
            vi: 'Trốn vào chỗ Linh dặn, nhanh!',
        },
        because: {
            en: '“under” is below it, with the table over your ears.',
            vi: '“under” là ở bên dưới, mặt bàn che trên đầu. Đứng cạnh bàn là “next to”, Kiki thấy ngay.',
        },
        wrong: {
            en: 'Next to the table he can see you.',
            vi: 'đứng cạnh bàn là “next to”. “under” là chui hẳn xuống dưới.',
        },
    },
    {
        id: 'ladders',
        whisper: linh(
            "Don't walk between the ladders. Go around them.",
            'Đừng đi giữa hai cái thang. Đi vòng qua.',
        ),
        goal: {
            en: 'Get to the nose of the truck as Linh says',
            vi: 'Tới sát đầu xe tải đúng như Linh dặn',
        },
        because: {
            en: '“around them” stays outside, past both ladders.',
            vi: '“around” là đi vòng bên ngoài. “between” là lọt vào giữa hai cái thang.',
        },
        wrong: {
            en: 'That was between the ladders.',
            vi: 'đó là “between”: lọt vào giữa hai cái thang, mà Linh nói “Don’t”. Đi “around”, vòng bên ngoài.',
        },
    },
];

export type NoiseId = 'wall' | 'bin' | 'bell';
const ok = linh('OK.', 'Được.');
const otherwise = {
    line: linh('Where? Say it again, quietly.', 'Ở đâu? Nói lại đi, khẽ thôi.'),
    because: {
        en: 'say what to do, then where: on, into, at, behind.',
        vi: 'Linh chưa rõ chỗ nào. Nói việc trước, rồi tới nơi: “on the wall”, “into the bin”, “at the top of the stairs”.',
    },
};
/** Noises somewhere else, in the order you need them. */
export const noises: readonly Ask<NoiseId>[] = [
    ask({
        id: 'bin',
        item: { en: 'A loud noise', vi: 'Một tiếng thật to' },
        why: {
            en: 'He stares at the table. Linh has a stone: where should it go?',
            vi: 'Kiki nhìn chằm chằm phía cái bàn. Linh có hòn đá: nhờ làm một tiếng thật to trong thùng rác rỗng.',
        },
        meaning: 'Thả một hòn đá vào thùng rác rỗng.',
        end: '.',
        pieces: ['the empty bin', 'a stone', 'along', 'drop', 'into'],
        answer: ['drop', 'a stone', 'into', 'the empty bin'],
        reply: ok,
        because: {
            en: '“into” goes from outside to inside.',
            vi: '“into” là từ ngoài vào trong: hòn đá rơi vào thùng. “along” là đi dọc theo, không rơi vào đâu cả.',
        },
        otherwise,
        page: 0,
    }),
    ask({
        id: 'wall',
        item: { en: 'Behind the truck', vi: 'Ra phía sau xe' },
        why: {
            en: 'Bu is in front of the truck. Kiki should look the other way.',
            vi: 'Bu đang ở trước đầu xe, Kiki ngó ngay xuống. Nhờ Linh gõ vào tường để nó nhìn ra phía sau xe.',
        },
        meaning: 'Gõ vào bức tường phía sau xe tải.',
        end: '.',
        pieces: [
            'the truck',
            'on',
            'knock',
            'in front of',
            'the wall',
            'behind',
        ],
        answer: ['knock', 'on', 'the wall', 'behind', 'the truck'],
        also: [['behind', 'the truck', 'knock', 'on', 'the wall']],
        reply: ok,
        because: {
            en: 'Bu is in front of it, so the noise must be behind it.',
            vi: 'Bu ở “in front of the truck”, nên tiếng động phải ở “behind the truck”. Gõ vào đâu thì nói “knock on”.',
        },
        near: [
            ['Knock on the wall in front of the truck.'],
            ['In front of the truck knock on the wall.'],
        ].map(([says]) => ({
            says,
            line: ok,
            because: {
                en: 'Linh knocked in front of the truck, and that is where you are!',
                vi: 'Linh gõ đúng như vậy: “in front of” là phía trước xe, ngay chỗ Bu! Cần phía sau: “behind”.',
            },
        })),
        otherwise,
        page: 0,
    }),
    ask({
        id: 'bell',
        item: { en: 'Up the stairs', vi: 'Nhìn lên trên' },
        why: {
            en: 'Bu wants to run to the foot of the stairs. Kiki should look up.',
            vi: 'Bu sắp chạy ra chân cầu thang. Nhờ Linh bấm chuông để Kiki nhìn lên trên.',
        },
        meaning: 'Bấm chuông ở đầu trên cầu thang.',
        end: '.',
        pieces: [
            'the stairs',
            'ring',
            'at the bottom of',
            'your bell',
            'at the top of',
        ],
        answer: ['ring', 'your bell', 'at the top of', 'the stairs'],
        also: [['at the top of', 'the stairs', 'ring', 'your bell']],
        reply: ok,
        because: {
            en: 'Bu runs to the bottom, so the bell must ring at the top.',
            vi: '“at the top of” là đầu trên, “at the bottom of” là chân cầu thang, chỗ Bu sắp chạy ra.',
        },
        near: [
            'Ring your bell at the bottom of the stairs.',
            'At the bottom of the stairs ring your bell.',
        ].map((says) => ({
            says,
            line: ok,
            because: {
                en: 'The bell rang at the bottom: just where you want to go.',
                vi: 'chuông kêu ở chân cầu thang, đúng chỗ Bu sắp chạy ra, nên Kiki nhìn ngay về phía này. Cần đầu trên: “at the top of”.',
            },
        })),
        otherwise,
        page: 0,
    }),
];

export type FolderId = 'map' | 'duck' | 'list' | 'news';
export const folders: Record<FolderId, { word: Text; found: Text }> = {
    map: {
        word: { en: 'Search on the seat', vi: 'Giữ để lục trên ghế' },
        found: {
            en: 'An old map. “On the seat” is on top; Mr. Binh said “under”.',
            vi: 'chỉ có bản đồ cũ. Đây là “on the seat”, trên ghế. Bác Bình nói “under the seat”.',
        },
    },
    duck: {
        word: {
            en: 'Search under the seat, by the bottle',
            vi: 'Giữ để lục dưới ghế, cạnh bình nước',
        },
        found: {
            en: 'A rubber duck! Under the seat is right, but next to what?',
            vi: 'con vịt cao su, bóp vào là kêu! Đúng là dưới ghế, nhưng bác nói cạnh “my lunch box”, hộp cơm.',
        },
    },
    list: {
        word: {
            en: 'Search under the seat, by the lunch box',
            vi: 'Giữ để lục dưới ghế, cạnh hộp cơm',
        },
        found: {
            en: '“under the seat, next to my lunch box”: here it is.',
            vi: '“under the seat, next to my lunch box”: dưới ghế, cạnh hộp cơm. Đúng chỗ bác Bình nói.',
        },
    },
    news: {
        word: { en: 'Search behind the seat', vi: 'Giữ để lục sau ghế' },
        found: {
            en: 'Old newspapers. “Behind the seat” is at its back.',
            vi: 'toàn báo cũ. Đây là “behind the seat”, sau ghế. Bác Bình nói “under”.',
        },
    },
};

/** On the door of the truck. */
export const paper: Text = {
    en: 'KIKI eats at ten past four. He sleeps in the afternoon. No visitors on Sundays!',
    vi: 'KIKI ăn lúc bốn giờ mười. Nó ngủ vào buổi chiều. Chủ nhật không tiếp khách!',
};

export type AnswerId = 'list' | 'every' | 'fine';
export const answers: readonly {
    id: AnswerId;
    text: Text;
    because: Text;
    reply?: Line;
}[] = [
    {
        id: 'every',
        text: {
            en: 'I look for a list every day.',
            vi: 'Ngày nào mình cũng tìm một tờ danh sách.',
        },
        because: {
            en: 'He asks about now. “every day” is a habit.',
            vi: 'Kiki hỏi “What are you doing?”: lúc này đang làm gì. “I look… every day” là thói quen, ngày nào cũng vậy.',
        },
        reply: kiki(
            'Every day? Every day?',
            'Ngày nào cũng thế? Ngày nào cũng thế?',
        ),
    },
    {
        id: 'fine',
        text: { en: "I'm fine, thank you.", vi: 'Mình khoẻ, cảm ơn.' },
        because: {
            en: 'That answers “How are you?”.',
            vi: 'câu này để đáp “How are you?”. Kiki đang hỏi “What are you doing?”.',
        },
        reply: kiki(
            "I'm fine, thank you! That's my sentence!",
            'Tôi khoẻ, cảm ơn! Câu đó của tôi!',
        ),
    },
    {
        id: 'list',
        text: {
            en: "I'm looking for a list.",
            vi: 'Mình đang tìm tờ danh sách.',
        },
        because: {
            en: '“What are you doing?” asks about now: I’m looking.',
            vi: 'hỏi “are you doing” thì đáp việc đang làm lúc này: “I’m looking for…”.',
        },
    },
];

export const tip: Text = {
    en: 'Linh whispers the way on the phone. Kiki sees you when it looks up, and hears tins and leaves. Hide before its crest goes up!',
    vi: 'Linh thì thầm đường đi qua điện thoại. Kiki ngẩng lên là thấy Bu, giẫm lon hay lá khô là nó nghe. Nấp kín trước khi nó nhìn quanh! Đứng yên bấm E để nghe lại.',
};
export const grammar = [
    {
        title: { en: 'Where is it?', vi: 'Nó ở đâu?' },
        note: {
            en: 'on, under, behind, in front of, next to, between two things. at the top of the stairs, at the bottom of the stairs.',
            vi: 'on (trên), under (dưới), behind (sau), in front of (trước), next to (cạnh), between (giữa hai vật). at the top of (ở đầu trên), at the bottom of (ở chân).',
        },
    },
    {
        title: { en: 'Which way?', vi: 'Đi lối nào?' },
        note: {
            en: 'through the hole, over the fence, along the wall, around the ladders, into the bin.',
            vi: 'through (xuyên qua), over (vượt lên trên), along (đi dọc theo), around (đi vòng), into (vào trong).',
        },
    },
    {
        title: { en: 'at, on, in with time', vi: 'at, on, in với thời gian' },
        note: {
            en: 'at ten past four, on Sundays, in the afternoon.',
            vi: 'at + giờ: at ten past four. on + ngày: on Sundays. in + buổi, tháng, năm: in the afternoon.',
        },
    },
] as const;
