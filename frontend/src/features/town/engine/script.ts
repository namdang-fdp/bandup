import {
    differences,
    type Doubt,
    type Drink,
    type DrinkName,
    type Story,
    type StoryEvent,
    type Topic,
} from './story';

/*
 * The words for `story.ts`, written beforehand. Always English: hearing it is the game.
 * About B1, short sentences, one idea at a time.
 */

export type Reply = { text: string } & Omit<
    Extract<StoryEvent, { type: 'said' }>,
    'type'
>;

const HELLO = [
    'Hello! Wow, it smells good in here.',
    'Hi there! Are you open?',
    'Good to see you! So many stairs to get here!',
];

const ASK = [
    "I'm Tom. I'm staying at the homestay, and I've never had Vietnamese coffee. What should I try?",
    "It's my first time in a Vietnamese café. What do people here usually drink?",
    "I'm Tom, I just got here. I can't read the menu yet! What do you recommend?",
];

/** `{drink}` is the one that suddenly looks better. */
const DOUBTS: Record<Doubt, string[]> = {
    strong: [
        "Hmm, wait. Is it very strong? I'd like to sleep tonight.",
        'Is it strong? When I have too much caffeine, my hands shake.',
        'Hold on. My host says the drinks here can wake up a buffalo. Is that true?',
    ],
    sweet: [
        'Is it very sweet? My dentist worries about me.',
        "One question. How sweet is it? I'm not a big fan of sugar.",
        'Wait, is it sweet? At home I never put sugar in anything.',
    ],
    cold: [
        'Is it hot or cold? I can never decide which one I want.',
        'Does it come with ice? Cold drinks hurt my teeth a little.',
        "Oh, is it a cold drink? I'm still thinking about something warm.",
    ],
    other: [
        'Hmm, what about the {drink}? It suddenly sounds better.',
        'Wait, someone told me to try the {drink}. Is it better?',
        'Actually, the {drink} on the menu looks nice too. Which one is better?',
    ],
};

const ON_THE_MENU: Record<DrinkName, string> = {
    iced: 'cà phê sữa đá',
    bacXiu: 'bạc xỉu',
    tea: 'trà đá',
};

/** What you can say about each drink, when he asks and for each of his doubts. */
const ADVICE: Record<'ask' | Doubt, Record<DrinkName, string[]>> = {
    ask: {
        iced: [
            "Try cà phê sữa đá. It's iced coffee with a little sweet milk.",
            'Most people here drink cà phê sữa đá. It wakes you up!',
        ],
        bacXiu: [
            "How about bạc xỉu? It's coffee with lots of milk.",
            'Bạc xỉu is good for the first time. The milk makes it soft.',
        ],
        tea: [
            "Trà đá is simple. It's iced tea, and it's very cheap.",
            "It's hot today. I'd have trà đá, our iced tea.",
        ],
    },
    strong: {
        iced: [
            'Cà phê sữa đá is a little strong, but the milk helps.',
            "Yes, cà phê sữa đá is strong. That's why we love it!",
        ],
        bacXiu: [
            'Then try bạc xỉu. It has more milk than coffee.',
            "Bạc xỉu isn't strong at all. It's mostly milk.",
        ],
        tea: [
            'Trà đá is very light. You will sleep like a baby.',
            'Have trà đá, then. There is no coffee in it.',
        ],
    },
    sweet: {
        iced: [
            'Cà phê sữa đá is sweet, but the coffee is bitter too.',
            'A bit. In cà phê sữa đá, all the sugar is in the milk.',
        ],
        bacXiu: [
            'Bạc xỉu is quite sweet, but I can put in less milk.',
            "Yes, bạc xỉu is sweet. It's a bit like dessert.",
        ],
        tea: [
            'Trà đá has no sugar at all.',
            'Then take trà đá. Nothing sweet in there.',
        ],
    },
    cold: {
        iced: [
            'Cà phê sữa đá comes with ice, but I can leave it out.',
            'Cold! Cà phê sữa đá is best with lots of ice.',
        ],
        bacXiu: [
            'You can have bạc xỉu hot or cold.',
            "Bạc xỉu is nice when it's warm, too.",
        ],
        tea: [
            'Trà đá is a cold drink, but I can make it hot.',
            'Trà đá means iced tea. It feels great after the stairs.',
        ],
    },
    other: {
        iced: [
            "I'd go for cà phê sữa đá. It's the classic one.",
            'My favourite is cà phê sữa đá.',
        ],
        bacXiu: [
            "I'd take bạc xỉu. It's soft and creamy.",
            "Bạc xỉu is better if you're new to our coffee.",
        ],
        tea: [
            "If you're thirsty, trà đá is the best.",
            'Trà đá. You can drink it all day long.',
        ],
    },
};

const ORDER = [
    "Okay, I've decided! {drink} {with}, please.",
    "Right, that's enough thinking. I'd like {drink} {with}.",
    "You know what? I'll have {drink}, please. That's {drink} {with}.",
];
const AGAIN = [
    'Sure! {drink} {with}.',
    'No problem. I asked for {drink} {with}.',
    "Of course. It's {drink}, {with}, please.",
];

/** Bạc xỉu keeps its name: knowing what it is made of is part of the game. */
const ORDERED: Record<DrinkName, string> = {
    iced: 'the coffee',
    bacXiu: 'the bạc xỉu',
    tea: 'the tea',
};
const MILK: Record<Drink['milk'], string> = {
    none: 'no milk',
    little: 'a little milk',
    lots: 'lots of milk',
};

const WAITING: Record<'soon' | 'chat', string[]> = {
    soon: [
        "No hurry. I'm on holiday!",
        'Take your time. I like watching you work.',
        "That's fine. It's so peaceful in here.",
    ],
    chat: [
        'I love it! A cat followed me all the way up the stairs.',
        "It's lovely. Everybody says hello, and I still can't say it back properly.",
        'So far so good! I got lost twice, and both times somebody gave me fruit.',
    ],
};

const RIGHT = [
    "Mmm! That's exactly what I asked for.",
    'Oh, perfect. Just the way I ordered it.',
    'Wow. This is just what I wanted.',
];
const TASTE: Record<'tea' | 'milkTea' | Drink['milk'], string> = {
    tea: 'So light and fresh.',
    milkTea: 'Tea with milk, like at home!',
    none: "Now I'm really awake!",
    little: 'Strong and sweet at the same time.',
    lots: "It's like dessert in a glass.",
};

const SURPRISE = ['Oh! A surprise.', 'Hmm! Interesting.', 'Whoa, hang on.'];
const STILL = [
    'But you know what? I like it!',
    "It's still delicious, though.",
    'I think I just found a new favourite.',
];

const BYE = [
    'Thank you! Have a lovely day. Bye!',
    "I'll drink it on the stairs. See you around!",
    'Now I have to tell my host about this place. Bye!',
];
const NO_WORRIES = [
    "Don't worry about it! It was fun.",
    'No problem at all. Happy accident!',
    "That's all right. Now I have a story to tell.",
];
const NOBODY = [
    "Hmm, nobody's here. I'll come back another time. Bye!",
    "You look busy. I'll try again later!",
    "I think I'll go for a walk first. See you!",
];

/** Answers that suggest nothing: what they are about, and how you can put them. */
const CHAT: [Topic, string[]][] = [
    [
        'order',
        [
            'Sorry, could you say your order again?',
            'Sorry, what did you order?',
            'Can you repeat that, please?',
        ],
    ],
    [
        'soon',
        ["It won't take long.", 'Just a moment, please.', "I'm working on it!"],
    ],
    [
        'chat',
        [
            'How do you like it here?',
            'How is your holiday so far?',
            'What do you think of our alley?',
        ],
    ],
];
const THANKS = [
    "You're welcome!",
    "I'm glad you like it.",
    'Enjoy your drink!',
];
const OOPS: [Topic, string[]][] = [
    [
        'sorry',
        [
            "I'm so sorry, I got it wrong.",
            'Oh no, sorry about that!',
            'Sorry! I mixed it up.',
        ],
    ],
    [
        'another',
        [
            'Let me make you another one.',
            'Wait, I will make a new one for you.',
            'Give it back, I can do better!',
        ],
    ],
    [
        'thanks',
        [
            "That's our special of the day!",
            "I'm glad you like it anyway.",
            'You have to try new things on holiday!',
        ],
    ],
];

/** Visits in a row, and lines in one step, never get the same one. */
const turn = <T>(list: readonly T[], { seed, said }: Story) =>
    list[(seed + said) % list.length];

function inOrder(template: string, { lean, order }: Story) {
    const { milk, ice } = order!;
    const parts = [MILK[milk], ice ? 'ice' : 'no ice'];
    // "No milk and ice" could mean neither.
    if (milk === 'none' && ice) parts.reverse();
    return (
        template
            .replaceAll('{drink}', ORDERED[lean])
            .replace('{with}', `with ${parts.join(' and ')}`)
            // Whatever begins a sentence
            .replace(/([.!?] )(\p{Ll})/gu, (start) => start.toUpperCase())
    );
}

function review(story: Story) {
    const [order, glass] = [story.order!, story.glass!];
    const wrong = differences(order, glass);
    if (!wrong.length) {
        const { base, milk } = glass;
        const tea = milk === 'none' ? 'tea' : 'milkTea';
        return `${turn(RIGHT, story)} ${TASTE[base === 'tea' ? tea : milk]}`;
    }
    const about: Record<keyof Drink, string> = {
        base: `This is ${glass.base}, and I asked for ${order.base}.`,
        milk:
            glass.milk === 'none'
                ? "There's no milk in it."
                : order.milk === 'none'
                  ? "There's milk in it!"
                  : glass.milk === 'lots'
                    ? "There's so much milk!"
                    : "There's only a little milk.",
        ice: glass.ice ? "It's full of ice!" : "Where's the ice?",
    };
    return [
        turn(SURPRISE, story),
        ...wrong.map((part) => about[part]),
        turn(STILL, story),
    ].join(' ');
}

/** Tom's words right now. He says nothing while he waits, until you talk to him. */
export function tomSays(story: Story): string | undefined {
    const { step, heard, lean, doubts, glass } = story;
    switch (step) {
        case 'arrive':
            return turn(HELLO, story);
        case 'ask':
            return turn(ASK, story);
        case 'waver':
            return turn(DOUBTS[doubts[0]], story).replace(
                '{drink}',
                ON_THE_MENU[lean],
            );
        case 'order':
            return inOrder(turn(ORDER, story), story);
        case 'wait':
            if (heard === 'order') return inOrder(turn(AGAIN, story), story);
            if (heard === 'soon' || heard === 'chat')
                return turn(WAITING[heard], story);
            return undefined;
        case 'taste':
            return review(story);
        case 'leave':
            if (!glass) return turn(NOBODY, story);
            return heard === 'sorry'
                ? turn(NO_WORRIES, story)
                : turn(BYE, story);
        case 'gone':
            return undefined;
    }
}

/** The three things you can say, or none when it is not your turn. */
export function repliesTo(story: Story): Reply[] {
    const { step, seed, said, doubts, order, glass } = story;
    const about = (list: [Topic, string[]][]) =>
        list.map(([topic, texts]): Reply => ({
            text: turn(texts, story),
            answered: true,
            topic,
        }));
    switch (step) {
        case 'ask':
        case 'waver': {
            const advice = ADVICE[step === 'ask' ? 'ask' : doubts[0]];
            const names: DrinkName[] = ['iced', 'bacXiu', 'tea'];
            // Turned round, or the same key would always mean the same drink.
            return names.map((_, i): Reply => {
                const name = names[(i + seed + doubts.length) % names.length];
                const texts = advice[name];
                return {
                    text: texts[(seed + said + i) % texts.length],
                    answered: true,
                    suggested: name,
                };
            });
        }
        case 'wait':
            return about(CHAT);
        case 'taste':
            return differences(order!, glass!).length
                ? about(OOPS)
                : THANKS.map((text) => ({
                      text,
                      answered: true,
                      topic: 'thanks',
                  }));
        default:
            return [];
    }
}
