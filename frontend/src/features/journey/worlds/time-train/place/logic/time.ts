/** The same forty minutes, again and again. Here a minute takes three seconds. */
export const MINUTE = 3;
/** Minutes after five. */
export const TUNNEL = 20;
export const WHISTLE = 40;
/** Seconds it is dark. */
export const DARK = 18;
/** Seconds everything runs backwards. */
export const BACK = 3;

export const clockOf = (minutes: number) => {
    const all = Math.max(0, Math.floor(minutes));
    return `${5 + Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`;
};
