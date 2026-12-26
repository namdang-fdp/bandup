const sites: [RegExp, string][] = [
    [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
    [/(^|\.)spotify\.com$/, 'Spotify'],
    [/(^|\.)soundcloud\.com$/, 'SoundCloud'],
    [/(^|\.)zingmp3\.vn$/, 'Zing MP3'],
];

/** A link to music and what to call it, or null for anything that is not a link to a web page. */
export function toMusic(typed: string) {
    const text = typed.trim();
    const full = /^[a-z]+:/i.test(text) ? text : `https://${text}`;
    if (!URL.canParse(full)) return null;
    const url = new URL(full);
    if (!/^https?:$/.test(url.protocol) || !url.host.includes('.')) return null;
    const host = url.host.replace(/^www\./, '');
    return {
        link: url.href,
        site: sites.find(([pattern]) => pattern.test(host))?.[1] ?? host,
        rest: `${url.pathname}${url.search}`.replace(/^\/$/, ''),
    };
}
