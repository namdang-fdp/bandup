/**
 * Every sentence the game says aloud, as JSON for journey-voices.py:
 * bun scripts/journey-voices.ts > lines.json
 */
import { voiceKey, VOICES } from '../src/features/journey/data/cast';
import { LESSONS } from '../src/features/journey/data/lessons';
import { levels } from '../src/features/journey/data/levels';
import { sideLevel } from '../src/features/journey/data/side';
import { ending, FRAMES } from '../src/features/journey/data/story';
import { WORLDS } from '../src/features/journey/worlds';
import { SUSPECTS, type Who } from '../src/features/journey/data/types';
import {
    forks,
    questions,
    said as street,
} from '../src/features/journey/street/play-2/data/mission';
import {
    greetings,
    night,
} from '../src/features/journey/street/play-2/data/night';
import { film as parcelFilm } from '../src/features/journey/street/play-1/data/film';
import * as parcel from '../src/features/journey/street/play-1/data/talk';
import { film as secretsFilm } from '../src/features/journey/street/play-3/data/film';
import * as secrets from '../src/features/journey/street/play-3/data/mission';
import * as ten from '../src/features/journey/street/play-4/data/case';
import { film as tenFilm } from '../src/features/journey/street/play-4/data/film';
import { film as bossFilm } from '../src/features/journey/street/play-boss/data/film';
import * as boss from '../src/features/journey/street/play-boss/data/talk';
import {
    sentence,
    type Question,
} from '../src/features/journey/street/logic/sentence';

const said = new Map<string, { key: string; voice: string; text: string }>();

function add(who: Who, text: string) {
    const voice = VOICES[who];
    if (!voice) return;
    const key = voiceKey(who, text);
    said.set(key, { key, voice, text });
}

/** A line is anything with a speaker and words; a text read back is read by the Fox. */
function walk(value: unknown) {
    if (!value || typeof value !== 'object') return;
    const item = value as Record<string, unknown>;
    if (typeof item.who === 'string' && typeof item.en === 'string')
        add(item.who as Who, item.en);
    if (item.type === 'heard') add('fox', (item.parts as string[]).join(' '));
    Object.values(item).forEach(walk);
}

walk(FRAMES);
for (const culprit of SUSPECTS) {
    walk(levels(culprit));
    walk(ending(culprit));
}
for (const skill of ['vocabulary', 'grammar', 'listening', 'reading'] as const)
    walk(sideLevel(skill, [], []));

const lessons = [...LESSONS];
for (const { id, lessons: others } of WORLDS)
    if (id !== 'detective-town')
        for (const load of Object.values(others))
            lessons.push((await load!()).lesson);
for (const { lines, words, exercises } of lessons) {
    walk(lines);
    for (const { hear } of exercises) walk(hear);
    for (const word of words) add('bu', word.en);
}

// The walk to Nam. Questions with a mistake in them are only to be read.
walk(street);
walk(questions);
walk(forks);
// The power cut after it
walk(night);
walk(greetings);
for (const question of [...questions, ...Object.values(greetings)])
    add('bu', sentence(question, question.answer));

/** Bu says every form that counts as right. */
const built = (question: Question & { full?: { en: string } }) => {
    walk(question);
    for (const answer of [question.answer, ...(question.also ?? [])])
        add('bu', question.full?.en ?? sentence(question, answer));
};

// Chapters 1, 3 and 4. What Bu thinks when nothing happens is only to be read.
walk([parcelFilm, parcel.said, parcel.steps]);
for (const step of parcel.steps)
    // The shop only writes, the order is only touched, and Bu's own line follows the theatre.
    if (
        step.from === 'bu' &&
        !['theatre', 'request', 'strange'].includes(step.id)
    )
        built(step);
walk([
    secretsFilm,
    secrets.originals,
    secrets.opens,
    secrets.hurries,
    secrets.shouts,
    secrets.points,
    secrets.said,
    secrets.phrases,
]);
// In the rumour you only give the missing word: they say the sentence.
for (const question of Object.values(secrets.questions))
    if (secrets.isCarried(question.id) || question.id === 'doubt')
        built(question);
    else walk(question);
walk([tenFilm, ten.CALL, ten.said]);
for (const culprit of SUSPECTS)
    for (const id of ten.QUESTIONS) built(ten.questionOf(culprit, id));

// The boss. What he reads out is in the story already.
walk([bossFilm, boss.said, boss.looksBehind, boss.guests, boss.notMe]);
walk([boss.gasp, boss.forks]);
for (const culprit of SUSPECTS) {
    walk(boss.claims(culprit));
    for (const id of boss.QUESTIONS) built(boss.questionOf(culprit, id));
}

for (const { spoken } of WORLDS) {
    const all = await spoken?.();
    walk(all?.lines);
    all?.built.forEach(built);
}

console.log(JSON.stringify([...said.values()]));
