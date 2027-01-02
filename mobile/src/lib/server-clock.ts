/** How far the clock of the server is ahead of this phone, in milliseconds. */
let ahead = 0;

/** Takes the `Date` header of an answer. */
export function followServer(date: string) {
    const next = Date.parse(date) - Date.now();
    // The header has whole seconds and spent a moment on its way. Following each one would make a
    // countdown jump to and fro.
    if (Number.isFinite(next) && Math.abs(next - ahead) > 1500) ahead = next;
}

/** The time on the server, which alone decides when an attempt is over. */
export const serverNow = () => Date.now() + ahead;

/** Whole seconds until a moment, and 0 once it has passed. */
export const secondsTo = (moment: string) =>
    Math.max(0, Math.ceil((Date.parse(moment) - serverNow()) / 1000));

/** "04:09", or "1:04:09" from an hour on. */
export function digits(seconds: number) {
    const two = (value: number) => String(value).padStart(2, '0');
    const hours = Math.floor(seconds / 3600);
    const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
    return hours ? `${hours}:${rest}` : rest;
}
