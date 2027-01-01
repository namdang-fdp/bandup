/** What the rain does to the words you carry. Nothing here knows the street. */

/** Words that run, for every second in the open, and for every puddle. */
export const WASH = { drizzle: 0.3, pour: 1.4, puddle: 1 };
/** Seconds of thunder before it pours: time to get under a roof. */
export const WARNING = 1.3;

/** Seconds of drizzle and of pouring, round after round harder. */
const SHOWERS = [
    { drizzle: 6.5, pour: 2 },
    { drizzle: 5, pour: 2.5 },
    { drizzle: 4.2, pour: 2.8 },
] as const;

export type Shower = 'drizzle' | 'thunder' | 'pour';
/** What it does after so many seconds of a round. It always starts with a drizzle. */
export function shower(round: number, seconds: number): Shower {
    const { drizzle, pour } = SHOWERS[Math.min(round, SHOWERS.length - 1)];
    const at = seconds % (drizzle + pour);
    if (at >= drizzle) return 'pour';
    return at >= drizzle - WARNING ? 'thunder' : 'drizzle';
}

/** How many words have run after this moment. Never more than there are. */
export function soak(
    lost: number,
    words: number,
    { dry, pours, splash }: { dry: boolean; pours: boolean; splash?: boolean },
    dt: number,
) {
    const rain = dry ? 0 : (pours ? WASH.pour : WASH.drizzle) * dt;
    return Math.min(words, lost + rain + (splash ? WASH.puddle : 0));
}

/** How clear every word still is, from 1 to 0. They run one after another, here and there. */
export function inkOf(lost: number, words: number): number[] {
    const order = Array.from({ length: words }, (_, i) => i).sort(
        (a, b) => ((a * 0.618 + 0.3) % 1) - ((b * 0.618 + 0.3) % 1),
    );
    const ink: number[] = [];
    order.forEach((word, i) => {
        ink[word] = Math.max(0, Math.min(1, 1 - (lost - i)));
    });
    return ink;
}

export const wordsOf = (text: string) => text.split(' ');
