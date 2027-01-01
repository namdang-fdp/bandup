/**
 * Every sentence the game says aloud, as JSON for journey-voices.py:
 * bun scripts/journey-voices.ts > lines.json
 */
import { voiceKey, VOICES } from '../src/features/journey/data/cast';
import { LESSONS } from '../src/features/journey/data/lessons';
import { levels } from '../src/features/journey/data/levels';
import { sideLevel } from '../src/features/journey/data/side';
import { ending, FRAMES } from '../src/features/journey/data/story';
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
import { sentence } from '../src/features/journey/street/logic/sentence';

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

for (const { lines, words } of LESSONS) {
    walk(lines);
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

console.log(JSON.stringify([...said.values()]));
