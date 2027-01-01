import type { Suspect, Who } from './types';

/** The Amazon Polly neural voice of everybody who speaks aloud. */
export const VOICES: Partial<Record<Who, string>> = {
    bu: 'Olivia',
    nam: 'Stephen',
    hoa: 'Joanna',
    tu: 'Brian',
    fox: 'Arthur',
    // Nobody else has this voice, so the caller cannot be told by it.
    caller: 'Gregory',
    tom: 'Matthew',
    vendor: 'Salli',
    auntie: 'Kimberly',
    uncle: 'Joey',
    lan: 'Kendra',
};

export const NAMES: Record<Who, string> = {
    bu: 'Bu',
    nam: 'Nam',
    hoa: 'Ms. Hoa',
    tu: 'Mr. Tu',
    fox: 'Cáo Bẫy',
    caller: '???',
    tom: 'Tom',
    shop: 'Parcel shop',
    app: 'App',
    narrator: '',
    vendor: 'Noodle seller',
    auntie: 'Auntie',
    uncle: 'Uncle',
    lan: 'Lan',
};

/** Who the Fox blames, by culprit. The one blamed is always innocent. */
export const BLAMED: Record<Suspect, Suspect> = {
    nam: 'tu',
    hoa: 'nam',
    tu: 'hoa',
};

/** The file name of a sentence in a voice: a changed sentence is a new file. */
export function voiceKey(who: Who, text: string): string {
    const source = `${VOICES[who]}|${text}`;
    let hash = 0x811c9dc5;
    for (let i = 0; i < source.length; i++)
        hash = Math.imul(hash ^ source.charCodeAt(i), 0x01000193);
    return `${who}-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}
