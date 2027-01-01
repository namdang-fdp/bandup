/** Where a chapter and the street meet. The README next to this file tells how to add one. */
import type { FC } from 'react';
import type { MoodLight } from '@/features/town/engine/sky';
import type { Box, Circle, Place } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import type { Input } from '@/features/town/engine/player';
import type { Line, Text } from '../data/types';
import type { PlaceId } from '../logic/places';
import type { JourneySound } from '../engine/sound';
import type { Shot as FilmShot } from './data/film';
import type { Extra } from './data/street';
import type { MoreSound, StreetSound } from './engine/noise';
import type { StreetState } from './engine/state';
import type { Walker } from './engine/walker';
import type { Store } from './logic/save';
import type { Area, Spot } from './logic/spot';

export type Point = Spot & { y: number };

/* The map */

/** Things that answer when you touch them, or somebody who only says one thing. */
export type ToyKind =
    'chime' | 'cat' | 'machine' | 'radio' | 'bike' | 'lantern';
export type Toy = Point & { id: string } & (
        { kind: ToyKind } | { kind: 'person'; says: Line }
    );

/** Something the camera may have to look through: it sinks into the ground. */
export type Group = {
    /** The group `always` never sinks. */
    key: string;
    list: readonly Placed[];
    /** Sinks while you are here, even when it does not stand before you. */
    sinks?: (you: Spot) => boolean;
    /** Lies flat when it has sunk, like a roof: then it is gone. */
    flat?: boolean;
};

/** You look into it from above while the group `front` is down, and no drop is drawn inside. */
export type Room = { area: Area; h: number; front: string };

export type StreetMap = {
    /** Where you start, too: `toPlace(groups, START)`. */
    place: Place;
    groups: readonly Group[];
    rooms: readonly Room[];
    /** No rain below these. */
    roofs: readonly Area[];
    toys: readonly Toy[];
    /** Water on the road: slower, and it splashes. */
    puddles: readonly Circle[];
    /** Wet sheets on a line: walk around them, or push through. */
    sheets: readonly Area[];
    /** Low enough to jump over. */
    crates: readonly Box[];
    /** Lanterns and other light: the wet road shows them again. */
    lamps: readonly (Spot & { pole?: boolean })[];
    shines: readonly (Spot & { w: number; color: string })[];
    /** Shadows are sharp 24 metres to the north and south of this `z`. */
    middle: number;
    /** The first look at the street in a new game. `face` is where Bu looks. */
    intro?: { from: Point; at: Point; face: number };
    /** The light: half past eight in the rain when there is none. */
    mood?: MoodLight;
    dry?: boolean;
    /** Shared things of the street that are not there. */
    without?: readonly Extra[];
    /** On the clock in the shop: hours and minutes. Twenty-five past eight when there is none. */
    time?: readonly [hours: number, minutes: number];
};

/* What moves */

/** What E does something with. The nearest one within reach is offered. */
export type Target = Point & {
    kind: string;
    id?: string;
    /** What E does: a word of `journey.street.key`, or your own. */
    word: 'take' | 'knock' | 'ring' | 'hold' | 'touch' | 'talk' | Text;
    /** The word is shown always or never. Without it: until you have pressed E once. */
    tells?: boolean;
    /** How much higher the key hangs, in metres. */
    over?: number;
    /** E is held: how much is done, how near it is to going wrong, and whether now is a bad time. */
    hold?: {
        part: () => number;
        strain?: () => number;
        bad?: () => boolean;
    };
};
export type ToyTarget = Target & { kind: 'toy'; id: string; toy: Toy['kind'] };

/** What the street itself understands. A chapter adds events of its own. */
export type StreetEvent =
    | { type: 'say'; lines: readonly Line[]; from?: Point }
    | { type: 'near'; near?: Target }
    | { type: 'toy'; id: string; toy: Toy['kind']; at: Spot }
    | { type: 'step'; wet: boolean; run: boolean }
    | { type: 'splash'; at: Spot }
    /** One of the noises. `slam` and `burst` also shake the camera. */
    | { type: 'effect'; name: string; at: Spot }
    | { type: 'teach'; key: Teaching }
    /** Something is done that a reload must not undo: the street saves. */
    | { type: 'mission' }
    /** The camera has flown in, and you may walk. */
    | { type: 'landed' };
export type Teaching = 'F' | 'Shift' | 'Space';
export type AnyEvent = StreetEvent | { type: string };

/** How the camera looks. Without anything it follows Bu. */
export type Shot = {
    /** Times as far away as usual. */
    zoom?: number;
    /** Comes low and near, with this one and Bu in the picture. */
    talk?: Spot;
    /** Leaves Bu and looks from one point to another: a view, a photo, somebody far away. */
    still?: { from: Point; at: Point };
};

/** What Bu does with its paws. */
export type Pose = {
    /** Holds `Held` up, half turned to this one. */
    shows?: Spot;
    digs?: boolean;
};

export type Sky = {
    /** A power cut, a flash, another time. The same object for as long as it stays the same. */
    mood?: MoodLight;
    /** The rain stands still. */
    still?: boolean;
};

/**
 * The chapter while it runs: its rules, its people and where they are, without drawing. `step` is
 * called for every picture; all else is only read.
 */
export type Run = {
    walk: Walker;
    /** Usually ends in `walk.step`. Give that other keys, or call nothing, and Bu stands still. */
    step: (keys: Input & { hold?: boolean }, dt: number) => void;
    /** What you are doing right now. It is always on the screen. */
    readonly goal?: Text;
    /** Why you do it: the question of this chapter, over the goal. */
    readonly quest?: Text;
    /** An arrow points there: who or what you have to go to. */
    readonly mark?: Point;
    /** You answer something or look at something: no hints and no keys over things. */
    readonly busy?: boolean;
    /** The chapter is over. The street marks its place on the map. */
    readonly done: boolean;
    /** Nothing has happened yet. */
    readonly isNew: boolean;
    readonly shot?: Shot;
    readonly pose?: Pose;
    /** Everything goes slower, for a moment. */
    readonly slow?: boolean;
    /** Other light than that of the map, and drops that hang in the air. */
    readonly sky?: Sky;
    /** The music that belongs here. */
    readonly tune?: string;
    /** Somebody is about to speak or has just stopped. */
    talks?: (on: boolean) => void;
    /** The player wants questions with a time limit, or without. Gives the button in the menu. */
    timed?: (on: boolean) => void;
    /** What Bu thinks aloud when nothing happens for a while. */
    nudge?: () => Line | undefined;
    /** Only in English, because to understand it is the game. */
    hidesMeaning?: (line: Line) => boolean;
    /** Speech bubbles stay off these if they can. `size` in metres. */
    things?: () => readonly (Point & { size: number })[];
    save: () => void;
    /** For `[data-street]`. */
    probe?: () => object;
};

/* What is seen */

/** Written at the bottom for a moment. */
export type News =
    /** What a line meant. */
    | { line: Line }
    /** Flies into the notebook. `by` is who says so. */
    | { note: Text; by?: Text };

/** What a chapter may ask of the street. */
export type Game<R extends Run = Run> = {
    street: StreetState<R>;
    run: R;
    sound: JourneySound;
    noise: StreetSound;
    say: (lines: readonly Line[], from?: Point) => void;
    tell: (news?: News) => void;
    /** The picture is dark for a moment: you are somewhere else now, or later. */
    blink: () => void;
    /** Shows `Ending`. */
    end: () => void;
    /** Shows a paper in the corner, until E or Esc. `Hud` draws it. */
    paper: (id?: string) => void;
    /** The notebook calls, and opens at this page of `grammar`. Nothing: it has helped. */
    help: (page?: number) => void;
    /** No need to teach this key any more. */
    knows: (key: Teaching) => void;
    /** A sentence was put together, after so many wrong tries. The lesson uses it. */
    built: (text: string, misses: number) => void;
};

export type HudProps<R extends Run = Run> = {
    game: Game<R>;
    paper?: string;
    /** The notebook, the menu or a window that is too small covers the game. */
    covered: boolean;
    /** The film runs, or the ending is there. */
    off: boolean;
};

/** What a chapter does when something happens. Made once for each visit. */
export type Director<E extends { type: string }> = {
    hear?: (event: E) => void;
    /** A line begins. */
    line?: (line: Line) => void;
    /** Goes on by itself, so it does not mean that you are getting anywhere. */
    routine?: (event: E) => boolean;
};

export type Chapter<
    R extends Run = Run,
    E extends { type: string } = AnyEvent,
> = {
    place: PlaceId;
    /** In the film and in the notebook. */
    title: Text;
    map: StreetMap;
    film?: readonly FilmShot[];
    /** Said when a new game starts. */
    opening?: readonly Line[];
    /** What you have to know here besides the keys. */
    tip?: Text;
    /** The right page of the notebook. */
    grammar: readonly { title: Text; note: Text }[];
    store: Store;
    /** From the saved game on. */
    start: (emit: (event: E) => void) => R;
    /** Forgets the saved game. */
    restart: () => void;
    direct?: (game: Game<R>) => Director<E>;
    /** Your own noises and tunes. */
    sound?: MoreSound;
    /** The device reads lines without a file. Away with it when the files are made. */
    unvoiced?: boolean;
    /** People and things, in the 3D picture. */
    Scene: FC<{ street: StreetState<R> }>;
    /** What `pose.shows` holds up. */
    Held?: FC<{ street: StreetState<R> }>;
    /** Panels over the picture. */
    Hud?: FC<HudProps<R>>;
    /** The left page of the notebook. */
    Clues: FC<{ run: R }>;
    Ending: FC<{ run: R; onAgain: () => void }>;
};

/** Forgets what only the chapter knows about itself: the street never asks for it. */
export const defineChapter = <R extends Run, E extends { type: string }>(
    chapter: Chapter<R, E>,
) => chapter as unknown as Chapter;
