/** How deep Mr. Kien sleeps: three noises close together, and he blows his whistle in his sleep. */
export type Nap = {
    /** 0 to 3. */
    stir: number;
    /** Seconds until he sleeps deeper again. */
    calm: number;
};
export const WAKES = 3;
const CALM = 8;
export const deep = (): Nap => ({ stir: 0, calm: 0 });
export function noise({ stir }: Nap): { nap: Nap; blows: boolean } {
    return stir + 1 >= WAKES
        ? { nap: deep(), blows: true }
        : { nap: { stir: stir + 1, calm: CALM }, blows: false };
}
export function sleep({ stir, calm }: Nap, dt: number): Nap {
    if (!stir) return { stir, calm };
    const left = calm - dt;
    return left > 0 ? { stir, calm: left } : { stir: stir - 1, calm: CALM };
}
