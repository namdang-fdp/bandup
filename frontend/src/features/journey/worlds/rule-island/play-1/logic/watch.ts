/** Mr. Kien writes, puts the whistle to his mouth, and looks. Only then he sees you. */
export type Look = 'writes' | 'warns' | 'looks';
export type Watch = {
    look: Look;
    left: number;
    /** Seconds that something is wrong which he could hear or see. */
    wrong: number;
    /** He has heard it: you are caught as soon as he looks. */
    sure: boolean;
};
export const LOOKS = { writes: [4, 6], warns: 1, looks: 2 } as const;
/** He hears it after so many seconds, turns round, and then it is too late to stop. */
const HEARS = 0.7;
const TURNS = 0.45;
/** So long you may be wrong under his eyes: a step too far is no crime. */
const GRACE = 0.3;

export const watch = (left: number = LOOKS.writes[0]): Watch => ({
    look: 'writes',
    left,
    wrong: 0,
    sure: false,
});

/** One moment. `caught` is true once, and he starts to write again. */
export function tick(
    { look, left, wrong, sure }: Watch,
    isWrong: boolean,
    dt: number,
    random: () => number,
): { watch: Watch; caught: boolean } {
    const now = isWrong ? wrong + dt : 0;
    const next = left - dt;
    const [least, most] = LOOKS.writes;
    const writes = () => watch(least + random() * (most - least));
    const on = (to: Partial<Watch>) => ({
        watch: { look, left: next, wrong: now, sure, ...to },
        caught: false,
    });
    if (look === 'looks')
        return sure || now > GRACE
            ? { watch: writes(), caught: true }
            : next > 0
              ? on({})
              : { watch: { ...writes(), wrong: now }, caught: false };
    if (!sure && now > HEARS)
        return on({ look: 'warns', left: TURNS, sure: true });
    if (next > 0) return on({});
    return look === 'writes'
        ? on({ look: 'warns', left: LOOKS.warns })
        : // What is wrong is wrong from now on.
          on({ look: 'looks', left: LOOKS.looks, wrong: 0 });
}
