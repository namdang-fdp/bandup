/** What the backend accepts as the address of a public page. */
export const handleFormat = /^(?=.{3,30}$)[a-z0-9]+(-[a-z0-9]+)*$/;

/** A first idea for the address, made from a name. Empty when nothing usable is left. */
export function toHandle(name: string) {
    const handle = name
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 30)
        .replace(/^-|-$/g, '');
    return handleFormat.test(handle) ? handle : '';
}
