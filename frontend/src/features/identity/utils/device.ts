const browsers: [RegExp, string][] = [
    // Order matters: most browsers also claim to be Chrome and Safari.
    [/Edg(e|A|iOS)?\//, 'Edge'],
    [/OPR\/|Opera/, 'Opera'],
    [/SamsungBrowser\//, 'Samsung Internet'],
    [/coc_coc_browser/, 'Cốc Cốc'],
    [/Firefox\/|FxiOS\//, 'Firefox'],
    [/Chrome\/|CriOS\//, 'Chrome'],
    [/Safari\//, 'Safari'],
];
const systems: [RegExp, string][] = [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Windows/, 'Windows'],
    [/CrOS/, 'ChromeOS'],
    [/Mac OS X/, 'macOS'],
    [/Linux/, 'Linux'],
];
const find = (list: [RegExp, string][], text: string) =>
    list.find(([pattern]) => pattern.test(text))?.[1];

/** A short name for a browser session. Anything unknown stays undefined. */
export function describeDevice(userAgent: string | null) {
    const text = userAgent ?? '';
    return {
        browser: find(browsers, text),
        system: find(systems, text),
        mobile: /iPhone|iPad|Android/.test(text),
    };
}
