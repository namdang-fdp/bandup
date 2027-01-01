/** The map is data: what is said, asked and shown. The components only draw it. */
import type { WorldWho } from '../worlds/cast';

export const SUSPECTS = ['nam', 'hoa', 'tu'] as const;
export type Suspect = (typeof SUSPECTS)[number];
export type Who =
    | Suspect
    | 'bu'
    | 'fox'
    | 'caller'
    | 'tom'
    | 'shop'
    | 'app'
    | 'narrator'
    /** The people of the street you can walk through. */
    | 'vendor'
    | 'auntie'
    | 'uncle'
    | 'lan'
    | WorldWho;

/** A sentence in English with its meaning in Vietnamese. */
export type Text = { en: string; vi: string };

export type Pose =
    | 'calm'
    | 'nervous'
    | 'cross'
    | 'chatty'
    | 'wary'
    | 'surprised'
    | 'sleepy'
    | 'proud'
    | 'shy'
    | 'smirk'
    | 'laugh'
    | 'lose'
    | 'tired'
    | 'confused'
    | 'worried'
    | 'whisper'
    | 'happy'
    | 'panic'
    | 'sad'
    | 'busy';

export type BuMood =
    | 'idle'
    | 'happy'
    | 'confused'
    | 'surprise'
    | 'think'
    | 'sad'
    | 'celebrate'
    | 'lookAround'
    | 'proud'
    | 'hold';

export type Line = Text & {
    who: Who;
    /** What the face of the speaker does. */
    pose?: Pose;
    /** What Bu does meanwhile. */
    bu?: BuMood;
};

type TaskBase = {
    id: string;
    /** What to do, in Vietnamese and English. */
    ask?: Text;
    /** Said after the right answer. */
    reply?: Line[];
};

export type Task = TaskBase &
    (
        | { type: 'choice'; prompt: Text; options: string[]; answer: number }
        /** A blank to type into, or to fill with a chip. */
        | {
              type: 'gap';
              /** Quoted speech that is being reported. */
              quote?: string;
              /** The sentence, with ___ for the blank. */
              prompt: Text;
              accept: string[];
              chips: string[];
          }
        /** Pieces to put in order. */
        | {
              type: 'tiles';
              prompt?: Text;
              answer: string[];
              /** Pieces that do not belong in it. */
              extra?: string[];
              /** Other orders that are right, also shorter ones. */
              also?: string[][];
          }
        /** Things to find in the picture. */
        | {
              type: 'spot';
              spots: {
                  x: number;
                  y: number;
                  label: Text;
                  right: boolean;
              }[];
          }
        /** One row of the paper on the desk. */
        | { type: 'row'; prompt: Text; answer: number }
        /** The second half of a sentence; the right one lights somebody up. */
        | {
              type: 'match';
              start: string;
              options: string[];
              answers: string[];
              light?: Suspect;
          }
        /** A sentence of your own, checked by a rule. */
        | {
              type: 'write';
              prompt: Text;
              rule: 'who' | 'might';
              sample: string;
          }
        /** Read a sentence aloud, or choose it. */
        | { type: 'speak'; prompt: Text; options: string[]; answer: number }
        /** Which sentence of one person says where they were. */
        | { type: 'mark'; who: Suspect; answer: number }
        /** Fact or rumour. */
        | { type: 'sort'; items: (Text & { fact: boolean })[] }
        /** The reply letter, step by step. */
        | {
              type: 'letter';
              openings: string[];
              ideas: { text: string; right: boolean }[];
              closings: string[];
              words: string[];
              sample: string;
          }
        /** Two cards on the board that cannot both be true. */
        | { type: 'link'; answer: [string, string] }
        /** The boss reads a statement with one part changed. */
        | {
              type: 'heard';
              parts: string[];
              /** Which part was changed. */
              answer: number;
              said: Text;
          }
        /** Pick who did it and two pieces of proof. */
        | {
              type: 'evidence';
              suspect: Suspect;
              proof: { id: string; title: Text; image: string }[];
              answer: [string, string];
          }
        /** Say what you think; every answer is taken. */
        | {
              type: 'talk';
              say: Line;
              options: (Text & { reply: Line })[];
          }
    );

export type Card = {
    id: string;
    title: Text;
    text: string;
    who?: Suspect;
    image?: string;
};

/** What lies in front of the player: one of the ten ways to play. */
export type Desk =
    | { type: 'message' }
    | { type: 'paper'; title: string; rows: string[] }
    | { type: 'interrogate' }
    | { type: 'lineup' }
    | { type: 'radio'; stations: { who: Suspect; lines: Line[] }[] }
    | { type: 'call'; lines: Line[] }
    | { type: 'notebook' }
    | { type: 'posters' }
    | { type: 'letter'; from: Text[] }
    | { type: 'documents'; cards: Card[] }
    | { type: 'board'; cards: Card[] }
    | { type: 'chat' }
    | { type: 'trial' };

export type Actor = {
    who: Suspect | 'fox' | WorldWho;
    pose: Pose;
    /** Where the feet stand, in parts of the picture. */
    x: number;
    y: number;
    /** Height in parts of the picture. */
    size: number;
    /** In shadow until something lights them. */
    dim?: boolean;
};

export type Scene = {
    background: string;
    actors: Actor[];
    /** Where Bu stands, and how big. */
    bu?: { x: number; y: number; size: number };
    rain?: boolean;
    /** The camera looks here, from 0 to 1 across the picture. */
    focus?: number;
};

export type Skill = 'vocabulary' | 'grammar' | 'listening' | 'reading';

export type ClueId =
    | 'photo'
    | 'order'
    | 'nam-words'
    | 'faces'
    | 'statements'
    | 'card'
    | 'hoa-question'
    | 'theatre'
    | 'lan-letter'
    | 'paper'
    | 'camera'
    | 'note'
    | 'nine';

export type Clue = { id: ClueId; title: Text; text: Text; image: string };

export type Level = {
    n: number;
    title: Text;
    skill?: Skill;
    scene: Scene;
    desk: Desk;
    intro: Line[];
    /** New grammar: three sentences first; all right means no explanation. */
    warmup?: { explain: Text[]; tasks: Task[] };
    tasks: Task[];
    hook: Line[];
    clues: ClueId[];
    /** The boss: what to practise after losing on each of its rounds. */
    practice?: Task[];
    /** May be left out. */
    optional?: boolean;
};
