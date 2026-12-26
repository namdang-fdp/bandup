import type { VocabCard } from '../api/decks';
import { clean, judge, plain } from './text';

/** Verbs, and a few nouns, whose other forms no rule gives. */
const irregular = new Map(
    `arise arose arisen|awake awoke awoken|be am is are was were been being|bear bore borne born|beat beaten|become became
begin began begun|bend bent|bet|bind bound|bite bit bitten|bleed bled|blow blew blown|break broke broken|breed bred|bring brought
broadcast|build built|burn burnt|burst|buy bought|catch caught|choose chose chosen|cling clung|come came|cost|creep crept|cut
deal dealt|dig dug|do does did done|draw drew drawn|dream dreamt|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen
feed fed|feel felt|fight fought|find found|flee fled|fly flew flown|forbid forbade forbidden|forecast|foresee foresaw foreseen
forget forgot forgotten|forgive forgave forgiven|freeze froze frozen|get got gotten|give gave given|go goes went gone|grind ground
grow grew grown|hang hung|have has had|hear heard|hide hid hidden|hit|hold held|hurt|keep kept|kneel knelt|know knew known|lay laid
lead led|lean leant|leap leapt|learn learnt|leave left|lend lent|let|lie lay lain lying|light lit|lose lost|make made|mean meant
meet met|mislead misled|mistake mistook mistaken|misunderstand misunderstood|outgrow outgrew outgrown|overcome overcame
overtake overtook overtaken|pay paid|prove proven|put|quit|read|rebuild rebuilt|rewrite rewrote rewritten|ride rode ridden
ring rang rung|rise rose risen|run ran|say said|see saw seen|seek sought|sell sold|send sent|set|shake shook shaken|shed
shine shone|shoot shot|show shown|shrink shrank shrunk|shut|sing sang sung|sink sank sunk|sit sat|sleep slept|slide slid
speak spoke spoken|speed sped|spell spelt|spend spent|spill spilt|spin spun|split|spoil spoilt|spread|spring sprang sprung
stand stood|steal stole stolen|stick stuck|sting stung|strike struck stricken|strive strove striven|swear swore sworn|sweep swept
swell swollen|swim swam swum|swing swung|take took taken|teach taught|tear tore torn|tell told|think thought|throw threw thrown
undergo undergoes underwent undergone|understand understood|undertake undertook undertaken|undo undoes undid undone|uphold upheld
upset|wake woke woken|wear wore worn|weave wove woven|weep wept|win won|wind wound|withdraw withdrew withdrawn|withstand withstood
write wrote written|child children|foot feet|goose geese|half halves|knife knives|leaf leaves|life lives|man men|mouse mice
person people|shelf shelves|thief thieves|tooth teeth|wife wives|wolf wolves|woman women
one's my your his her its our their|oneself myself yourself himself herself itself ourselves yourselves themselves`
        .split(/[|\n]/)
        .map((line) => {
            const forms = line.split(' ');
            return [forms[0], forms];
        }),
);

/** What a word can look like in a sentence. Some of these do not exist, and then no sentence has them. */
function formsOf(word: string) {
    const forms = [word, ...(irregular.get(word) ?? [])];
    if (!/^[a-z]{2,}$/.test(word)) return forms;
    const stem = word.replace(/e$/, '');
    const last = word.at(-1)!;
    forms.push(`${word}s`, `${word}es`, `${word}ed`, `${word}ing`);
    forms.push(`${stem}ed`, `${stem}ing`);
    if (last === 'y')
        forms.push(`${word.slice(0, -1)}ies`, `${word.slice(0, -1)}ied`);
    if (word.endsWith('ie')) forms.push(`${word.slice(0, -2)}ying`);
    if (/[^aeiou][aeiou][b-df-hj-np-tvz]$|ui[pt]$/.test(word))
        forms.push(`${word}${last}ed`, `${word}${last}ing`);
    return forms;
}

/** Stands for whatever the sentence is about: "put something off" is "put off the meeting" there. */
const placeholder =
    /\b(someone|somebody|something|sb|sth)('s)?(\/(someone|somebody|something|sb|sth))?(?![\p{L}\p{N}])/giu;
const straight = (text: string) => text.replace(/[‘’ʼ`´]/g, "'");
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matches the term and its forms, or null when nothing is left to look for. */
function pattern(term: string) {
    const words = straight(clean(term))
        .toLowerCase()
        .replace(/\([^)]*\)/g, ' ')
        .replace(placeholder, ' ')
        .replace(/[\s.]+$/, '')
        .trim()
        .replace(/^(a|an|the|to)\s+(?=\S)/, '')
        .split(/\s+/)
        .filter(Boolean);
    if (!words.length) return null;
    return words
        .map((word) => `(?:${formsOf(word).map(escape).join('|')})`)
        .join('\\s+');
}

export type Cloze = {
    /** The sentence around the gaps: one gap between each two of these. */
    parts: string[];
    /** What stands in the first gap. */
    answer: string;
};

/** The example of a card with its word taken out, everywhere it stands. Null when it is not in there. */
export function clozeOf({
    term,
    exampleEn,
}: Pick<VocabCard, 'term' | 'exampleEn'>): Cloze | null {
    const forms = exampleEn && pattern(term);
    if (!forms) return null;
    const gap = new RegExp(
        `(?<![\\p{L}\\p{N}-])${forms}(?![\\p{L}\\p{N}-])`,
        'giu',
    );
    // Same length as the original, so the places are the same.
    const found = [...straight(exampleEn).matchAll(gap)];
    if (!found.length) return null;
    const parts: string[] = [];
    let from = 0;
    for (const { index, 0: text } of found) {
        parts.push(exampleEn.slice(from, index));
        from = index + text.length;
    }
    parts.push(exampleEn.slice(from));
    // Nothing around it would say what to type.
    if (!/\p{L}/u.test(parts.join(''))) return null;
    return {
        parts,
        answer: exampleEn.slice(
            found[0].index,
            found[0].index + found[0][0].length,
        ),
    };
}

/** Like `judge`, against the form in the sentence. Another form of the word is nearly right. */
export function judgeCloze(
    typed: string,
    { answer }: Cloze,
    card: VocabCard,
    cards: Pick<VocabCard, 'term' | 'meaningVi'>[],
): ReturnType<typeof judge> {
    if (plain(typed) === plain(answer)) return 'right';
    if (new RegExp(`^${pattern(card.term)}$`, 'iu').test(plain(typed)))
        return 'near';
    const others = cards.filter(({ term }) => plain(term) !== plain(card.term));
    const verdict = judge(typed, { ...card, term: answer }, others);
    return verdict === 'wrong' && judge(typed, card, others) === 'near'
        ? 'near'
        : verdict;
}
