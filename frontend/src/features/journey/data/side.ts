/** The four side paths: for who got three or more wrong in one level. */
import { STATEMENTS } from './culprit';
import type { Level, Skill, Task, Text } from './types';

const t = (en: string, vi: string): Text => ({ en, vi });
const q = (
    id: string,
    en: string,
    vi: string,
    options: string[],
    answer: number,
): Task => ({
    id: `side-${id}`,
    type: 'choice',
    prompt: t(en, vi),
    options,
    answer,
});

const GRAMMAR: Task[] = [
    q(
        'g1',
        '"I am at home." → She said she ___ at home.',
        'Cô ấy nói đang ở nhà.',
        ['is being', 'was', 'had'],
        1,
    ),
    q(
        'g2',
        '"I took a photo." → He said he ___ a photo.',
        'Anh nói đã chụp ảnh.',
        ['had taken', 'has taken', 'was take'],
        0,
    ),
    q(
        'g3',
        '"Where is Bu?" → He asked where ___.',
        'Anh hỏi Bu ở đâu.',
        ['was Bu', 'is Bu', 'Bu was'],
        2,
    ),
    q(
        'g4',
        '"Do you like rain?" → She asked ___ I liked rain.',
        'Cô hỏi mình có thích mưa không.',
        ['that', 'if', 'what'],
        1,
    ),
    q(
        'g5',
        '"Don\'t open it!" → He told me ___ it.',
        'Chú dặn đừng mở.',
        ["don't open", 'to not opening', 'not to open'],
        2,
    ),
    q(
        'g6',
        'The floor is wet. Somebody ___ come in.',
        'Sàn ướt. Hẳn có người vào.',
        ['must have', "can't have", 'must has'],
        0,
    ),
    q(
        'g7',
        'He was with me. He ___ done it.',
        'Anh ấy ở với mình. Không thể là anh ấy.',
        ['must have', "can't have", 'might'],
        1,
    ),
    q(
        'g8',
        "I don't know. She ___ forgotten.",
        'Không rõ. Có thể cô ấy quên.',
        ['might has', 'must', 'might have'],
        2,
    ),
];

const VOCABULARY: Task[] = [
    q(
        'v1',
        'You can ___ the shop by phone or email.',
        'liên hệ',
        ['contact', 'deny', 'assume'],
        0,
    ),
    q(
        'v2',
        'We were ___ in the middle of the call.',
        'bị ngắt máy',
        ['printed out', 'cut off', 'left out'],
        1,
    ),
    q(
        'v3',
        'Please ___ the form. I need it on paper.',
        'in ra',
        ['log on', 'hang up', 'print out'],
        2,
    ),
    q(
        'v4',
        "It's only a ___. Nobody has proof.",
        'tin đồn',
        ['rumour', 'purpose', 'signal'],
        0,
    ),
    q(
        'v5',
        'He ___ it: "I never went there."',
        'phủ nhận',
        ['claims', 'denies', 'warns'],
        1,
    ),
    q(
        'v6',
        'The police will ___ the noise.',
        'điều tra',
        ['pretend', 'refuse', 'investigate'],
        2,
    ),
    q(
        'v7',
        'She tried to ___ me that it was true.',
        'thuyết phục',
        ['convince', 'complain', 'doubt'],
        0,
    ),
    q(
        'v8',
        'Can you ___ this problem ___?',
        'giải quyết',
        ['log … on', 'sort … out', 'leave … out'],
        1,
    ),
];

const READING: Task[] = [
    q(
        'r1',
        'Message: "Dear Sir, your table for two is booked for 7:30." A bill from the same place: "Table for four, 6:00." What does not match?',
        'Tin nhắn và hoá đơn lệch nhau ở đâu?',
        [
            'Only the time',
            'Only the number of people',
            'The time and the number of people',
        ],
        2,
    ),
    q(
        'r2',
        'Message: "I will be at the library until 9." Ticket: "Cinema, 8 p.m., one seat." What can you say?',
        'Kết luận được gì?',
        [
            'The message might not be true.',
            'The library is a cinema.',
            'The ticket must be free.',
        ],
        0,
    ),
    q(
        'r3',
        'Note: "Parcel left with the neighbour at 3." Neighbour: "I was at work until 6." What follows?',
        'Suy ra điều gì?',
        [
            'The neighbour took it at 3.',
            "The neighbour can't have taken it at 3.",
            'The parcel was never sent.',
        ],
        1,
    ),
    q(
        'r4',
        'Bill: "Paid at the shop, 8:10." She said: "It was delivered to my door." Which is right?',
        'Hoá đơn nói gì?',
        [
            'She was at the shop at 8:10.',
            'She was at home at 8:10.',
            'Nobody paid.',
        ],
        0,
    ),
];

const LISTENING: Task[] = [
    q(
        'l1',
        'What time did Nam get there?',
        'Nam tới lúc mấy giờ?',
        ['5:08', '8:05', '8:50'],
        1,
    ),
    q(
        'l2',
        'Did anybody open the door?',
        'Có ai mở cửa không?',
        ['No, nobody came.', 'Yes, Bu did.', 'Yes, a neighbour did.'],
        0,
    ),
    q(
        'l3',
        'Where does his next customer live?',
        'Khách kế tiếp ở đâu?',
        ['Next door', 'Near the theatre', 'On the other side of town'],
        2,
    ),
    q(
        'l4',
        'Why did he have to hurry?',
        'Vì sao anh phải vội?',
        ['It was far away.', 'His phone was off.', 'The shop was closing.'],
        0,
    ),
];

const PATHS: Record<Skill, { title: Text; tasks: Task[] }> = {
    listening: { title: t('Listen again', 'Nghe lại'), tasks: LISTENING },
    grammar: { title: t('Grammar detour', 'Ôn ngữ pháp'), tasks: GRAMMAR },
    vocabulary: { title: t('Word detour', 'Ôn từ vựng'), tasks: VOCABULARY },
    reading: { title: t('Read it twice', 'Đọc lại'), tasks: READING },
};

/**
 * A side path as a level. The questions answered wrong come first, then new ones
 * of the same skill, eight at most.
 */
export function sideLevel(skill: Skill, wrong: string[], all: Level[]): Level {
    const missed = all
        .filter((level) => level.skill === skill)
        .flatMap((level) => level.tasks)
        .filter(
            (task) =>
                wrong.includes(task.id) &&
                // Only what stands on its own, without the desk of its level.
                (task.type === 'choice' || task.type === 'gap'),
        );
    const path = PATHS[skill];
    const extra = path.tasks.slice(0, Math.max(4, 8 - missed.length));
    const listening = skill === 'listening';
    return {
        n: 0,
        title: path.title,
        skill,
        scene: {
            background: listening ? 'booth' : 'room',
            actors: [],
            bu: { x: 0.4, y: 0.92, size: 0.36 },
            rain: true,
        },
        desk: listening
            ? {
                  type: 'radio',
                  stations: [
                      {
                          who: 'nam',
                          lines: STATEMENTS.nam.map((s) => ({
                              who: 'nam' as const,
                              ...s,
                          })),
                      },
                  ],
              }
            : { type: 'chat' },
        intro: [
            {
                who: 'bu',
                bu: 'happy',
                en: 'A small detour. A good detective checks twice.',
                vi: 'Đi đường vòng một chút. Thám tử giỏi thì kiểm tra hai lần.',
            },
        ],
        // Nothing is read slowly from a new list when the radio is the desk.
        tasks: listening ? path.tasks : [...missed.slice(0, 4), ...extra],
        hook: [
            {
                who: 'bu',
                bu: 'celebrate',
                en: 'Sharper than before. Back to the case!',
                vi: 'Sắc bén hơn rồi. Quay lại vụ án thôi!',
            },
        ],
        clues: [],
    };
}
