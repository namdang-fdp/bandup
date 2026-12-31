/** Marking what the player types or says. Forgiving about everything but the English. */

const NOT: [RegExp, string][] = [
    [/\bcan't\b/g, 'can not'],
    [/\bcannot\b/g, 'can not'],
    [/\bwon't\b/g, 'will not'],
    [/n't\b/g, ' not'],
];

/** Lower case, straight apostrophes, full forms, no punctuation. */
export function normalize(text: string): string {
    let out = text.toLowerCase().replace(/[‘’ʼ`´]/g, "'");
    for (const [from, to] of NOT) out = out.replace(from, to);
    return out
        .replace(/[^a-z0-9' ]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** "'d" is "had" or "would": both readings are tried. */
const readings = (text: string) => {
    const plain = normalize(text);
    return ["'d", ' had', ' would'].map((full) =>
        full === "'d" ? plain : plain.replace(/'d\b/g, full),
    );
};

export function matches(given: string, accept: string[]): boolean {
    const wanted = accept.map(normalize);
    return readings(given).some((r) => wanted.includes(r));
}

const PAST =
    /^(?:\w+ed|took|brought|came|went|saw|left|made|had|was|were|got|found|did|ran|rode|heard|said|told|lost|ate|sat|kept|forgot|gave)$/;
/** After "who": a verb that fits one person, now or then. */
const WHO_VERB =
    /^(?:is|was|has|had|does|did|can|could|will|would|might|must|\w+[^s]s|goes|lies)$/;
const NAME = /\b(?:nam|hoa|tu|bu|tom|lan|fox)\b/;

/** "The person who … is …", with a verb after "who" and somebody's name. */
export function whoSentence(text: string): boolean {
    const found =
        /\b(?:person|one|man|woman) (?:who|that) (.+) (?:is|was) (.+)/.exec(
            normalize(text),
        );
    if (!found) return false;
    const words = found[1].split(' ');
    // "who really took", "who never goes"
    const verb = words.find((w) => !/^(?:\w+ly|never|always|just)$/.test(w));
    if (!verb || (!PAST.test(verb) && !WHO_VERB.test(verb))) return false;
    return NAME.test(found[2]) || NAME.test(found[1]);
}

const THIRD =
    'been|had|done|gone|taken|seen|forgotten|fallen|come|become|run|got|gotten|kept|left|lost|made|thought|brought|found|felt|heard|put|let|shut|cut|hurt|met|read|sent|slept|told|wanted|given|eaten|broken|chosen|known|shown|worn|hidden|driven|ridden|written|begun|drunk|swum|sat|stood|understood|held|built|bought|caught|sold|said|paid|meant|spent|won';

/** "might have" followed by a third form. */
export function mightSentence(text: string): boolean {
    const found =
        /\b(?:might|may|could) (?:not )?(?:have|'ve) (?:\w+ly )?(\w+)/.exec(
            normalize(text).replace(/(might|may|could)'ve/g, '$1 have'),
        );
    if (!found) return false;
    return new RegExp(`^(?:\\w+ed|${THIRD})$`).test(found[1]);
}

export const countWords = (text: string) =>
    normalize(text).split(' ').filter(Boolean).length;

export type LetterProblem = 'short' | 'long' | 'will' | 'words';

/** The whole letter: 40 to 60 words, "will", and two words of this level. */
export function letterProblems(
    letter: string,
    levelWords: string[],
): LetterProblem[] {
    const text = normalize(letter);
    const count = countWords(letter);
    const problems: LetterProblem[] = [];
    if (count < 40) problems.push('short');
    if (count > 60) problems.push('long');
    if (!/\bwill\b|'ll\b/.test(text)) problems.push('will');
    const used = levelWords.filter((word) =>
        new RegExp(`\\b${word}(?:s|d|ed|ing)?\\b`).test(text),
    );
    if (used.length < 2) problems.push('words');
    return problems;
}

/** How alike two sentences are, word by word, from 0 to 1. */
function likeness(a: string[], b: string[]): number {
    let row = b.map(() => 0);
    for (const word of a) {
        const next: number[] = [];
        for (let j = 0; j < b.length; j++)
            next[j] =
                word === b[j]
                    ? (row[j - 1] ?? 0) + 1
                    : Math.max(row[j], next[j - 1] ?? 0);
        row = next;
    }
    return (2 * (row[b.length - 1] ?? 0)) / (a.length + b.length || 1);
}

/**
 * Which of the sentences was heard, or -1 when none is close enough or two are as close.
 * Never a mark for pronunciation.
 */
export function pick(heard: string, sentences: string[]): number {
    const words = normalize(heard).split(' ').filter(Boolean);
    if (!words.length) return -1;
    const scores = sentences.map((s) =>
        likeness(words, normalize(s).split(' ')),
    );
    const best = Math.max(...scores);
    const second = scores.toSorted((a, b) => b - a)[1] ?? 0;
    return best >= 0.5 && best - second >= 0.08 ? scores.indexOf(best) : -1;
}
