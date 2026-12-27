import { plateau, pulse } from './maths';
import type { GestureName } from './gestures';

/** One word: the text, when it starts and how long it is, in milliseconds. */
export type Word = readonly [text: string, ms: number, length: number];

export type SpeechPlan = {
    nods: { at: number; much: number; side: number }[];
    glances: { at: number; side: number }[];
    questions: { from: number; to: number }[];
    /** Small strokes of the hands on the words that carry the meaning. */
    beats: { at: number; much: number }[];
    gestures: { at: number; name: GestureName }[];
};

export const silentPlan: SpeechPlan = {
    nods: [],
    glances: [],
    questions: [],
    beats: [],
    gestures: [],
};

/** Words without stress. A head that nods to them looks like a machine. */
const LIGHT = new Set(
    'a an and are as at be but by can could did do does for from had has have how i if in into is it its me my of on or our so than that the their them then there these they this to us was we were what when where which while who why will with would you your'.split(
        ' ',
    ),
);
const plain = (text: string) =>
    text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Milliseconds. */
const NOD_GAP = 1100;
const BEAT_GAP = 480;
const GESTURE_GAP = 3200;

/** Where each sentence begins and ends in the list of words. */
function sentencesOf(words: readonly Word[], text: string) {
    const found: { first: number; last: number; question: boolean }[] = [];
    let at = 0;
    for (const sentence of text.split(/(?<=[.!?])\s+/)) {
        let first = -1;
        let last = -1;
        for (const token of sentence.split(/\s+/).map(plain).filter(Boolean)) {
            // The voice may cut a word in another way: look two words ahead, or skip it.
            const step = words
                .slice(at, at + 3)
                .findIndex(([word]) => plain(word) === token);
            if (step < 0) continue;
            last = at + step;
            if (first < 0) first = last;
            at = last + 1;
        }
        if (first >= 0)
            found.push({ first, last, question: /\?\s*$/.test(sentence) });
    }
    if (!found.length && words.length)
        found.push({
            first: 0,
            last: words.length - 1,
            question: /\?\s*$/.test(text),
        });
    return found;
}

const ASKING: GestureName[] = ['offer', 'open', 'offerLeft'];
const TELLING: GestureName[] = ['explain', 'open', 'explainLeft', 'settle'];

/** Decides once what head and hands do during a line, from the words and their times. */
export function planSpeech(
    words: readonly Word[],
    text: string,
    random: () => number = Math.random,
): SpeechPlan {
    const plan: SpeechPlan = {
        nods: [],
        glances: [],
        questions: [],
        beats: [],
        gestures: [],
    };
    const sentences = sentencesOf(words, text);
    const starts = new Set(sentences.map(({ first }) => first));
    let previous: GestureName | undefined;
    let lastGesture = -Infinity;
    sentences.forEach(({ first, last, question }, index) => {
        const from = words[first][1];
        const [, lastAt, lastLength] = words[last];
        plan.glances.push({ at: from, side: index % 2 ? -1 : 1 });
        if (question)
            plan.questions.push({
                from: lastAt - 260,
                to: lastAt + lastLength + 500,
            });
        const long = lastAt + lastLength - from;
        if (long < 900 || from - lastGesture < GESTURE_GAP) return;
        const choices = (question ? ASKING : TELLING).filter(
            (name) => name !== previous,
        );
        previous = choices[Math.floor(random() * choices.length)];
        lastGesture = from;
        plan.gestures.push({ at: Math.max(0, from - 180), name: previous });
    });
    let lastNod = -Infinity;
    let lastBeat = -Infinity;
    words.forEach(([word, at, length], index) => {
        const token = plain(word);
        const heavy = length >= 260 || token.length >= 6;
        if (!token || LIGHT.has(token) || !heavy) return;
        const much = Math.min(1, 0.55 + length / 1200);
        if (at - lastBeat >= BEAT_GAP) {
            lastBeat = at;
            plan.beats.push({ at, much });
        }
        if (starts.has(index) || at - lastNod < NOD_GAP) return;
        lastNod = at;
        const side = [0, 1, 0, -1][plan.nods.length % 4];
        plan.nods.push({ at, much, side });
    });
    return plan;
}

export type SpeechMoment = {
    nod: number;
    side: number;
    /** -1 to 1: a short look aside when a sentence begins. */
    glance: number;
    brow: number;
    beat: number;
};

/** What the plan asks for at one moment, each from 0 to 1. */
export function speechAt(plan: SpeechPlan, ms: number): SpeechMoment {
    const moment = { nod: 0, side: 0, glance: 0, brow: 0, beat: 0 };
    for (const { at, much, side } of plan.nods) {
        const now = pulse(ms, at - 80, at + 360) * much;
        moment.nod += now;
        moment.side += now * side;
    }
    for (const { at, side } of plan.glances)
        moment.glance += plateau(ms, at - 60, at + 820, 160, 320) * side;
    for (const { from, to } of plan.questions)
        moment.brow = Math.max(moment.brow, plateau(ms, from, to, 220, 420));
    for (const { at, much } of plan.beats)
        moment.beat += pulse(ms, at - 120, at + 300) * much;
    return moment;
}
