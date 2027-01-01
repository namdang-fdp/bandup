'use client';

/** What every screen of the map shares: sound, the saved game, and a few pieces of paper and ink. */
import { Languages, Volume2 } from 'lucide-react';
import {
    createContext,
    useContext,
    useState,
    type ComponentProps,
} from 'react';
import { voiceKey, VOICES } from '../data/cast';
import type { Line, Text, Who } from '../data/types';
import voices from '../data/voices.json';
import type { JourneySound } from '../engine/sound';
import { cn } from '@/lib/utils';

type Game = {
    sound: JourneySound;
    /** The system asks for less motion. */
    calm: boolean;
};

export const GameContext = createContext<Game | null>(null);
export const useGame = () => useContext(GameContext)!;

const made = new Set<string>(voices);

/** The file of a sentence, or nothing when no voice was made for it. */
export function voiceUrl(who: Who, text: string): string | undefined {
    if (!VOICES[who]) return;
    const key = voiceKey(who, text);
    return made.has(key) ? `/journey/voice/${key}.mp3` : undefined;
}

/** With the voice of the device. Resolves false when there is none. */
export function sayOnDevice(line: { en: string }, rate = 1): Promise<boolean> {
    if (typeof speechSynthesis === 'undefined') return Promise.resolve(false);
    speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance(line.en);
    words.lang = 'en-US';
    words.rate = rate * 0.95;
    return new Promise((done) => {
        // A browser without any voice never answers.
        const giveUp = setTimeout(() => done(false), 12_000);
        const end = (heard: boolean) => () => {
            clearTimeout(giveUp);
            done(heard);
        };
        words.onend = end(true);
        words.onerror = end(false);
        speechSynthesis.speak(words);
    });
}
export const hushDevice = () => globalThis.speechSynthesis?.cancel();

/**
 * Says a sentence with its made voice, or with the voice of the device when there is
 * none. Resolves false when neither can be heard.
 */
export function useSpeak() {
    const { sound } = useGame();
    return (line: { who: Who; en: string }, rate = 1): Promise<boolean> => {
        const url = voiceUrl(line.who, line.en);
        if (url) return sound.say(url, { rate });
        // The app and the narrator are read, not heard.
        if (!VOICES[line.who]) return Promise.resolve(false);
        return sayOnDevice(line, rate);
    };
}

/** Marks the right answer for the play-through script, on a developer's machine only. */
export const answerKey = <T,>(value: T) =>
    process.env.NODE_ENV === 'development' ? value : undefined;

/** Cream paper with a plum ink line, like the pictures. */
export const paper =
    'rounded-2xl border-[2.5px] border-[#3b1d4f] bg-[#fff6e6] text-[#3b1d4f] shadow-[0_5px_0_0_rgba(40,12,60,0.45)]';

export function InkButton({
    className,
    tone = 'paper',
    ...props
}: ComponentProps<'button'> & {
    tone?: 'paper' | 'pink' | 'night' | 'right' | 'wrong';
}) {
    const { sound } = useGame();
    return (
        <button
            type="button"
            {...props}
            onClick={(event) => {
                sound.start();
                sound.effect('tap');
                props.onClick?.(event);
            }}
            className={cn(
                'min-h-11 rounded-xl border-[2.5px] border-[#3b1d4f] px-4 py-2 text-left font-bold shadow-[0_3px_0_0_#3b1d4f] outline-offset-2 transition-transform select-none focus-visible:outline-3 focus-visible:outline-[#ffd36b] active:translate-y-0.5 active:shadow-none enabled:cursor-pointer disabled:opacity-55',
                tone === 'paper' &&
                    'bg-[#fffdf6] text-[#3b1d4f] enabled:hover:bg-[#fff0cf]',
                tone === 'pink' &&
                    'bg-[#e8468a] text-white enabled:hover:bg-[#f0569a]',
                tone === 'night' &&
                    'bg-[#4b2a72] text-[#fff6e6] enabled:hover:bg-[#5b3588]',
                tone === 'right' && 'bg-[#bff0c8] text-[#173f2a]',
                tone === 'wrong' && 'animate-shake bg-[#ffd0d4] text-[#6d1023]',
                className,
            )}
        />
    );
}

/** English with its meaning behind a tap. */
export function Meaning({
    text,
    className,
    children,
}: {
    text: Text;
    className?: string;
    children?: React.ReactNode;
}) {
    const [open, setOpen] = useState(false);
    return (
        <button
            type="button"
            aria-expanded={open}
            onClick={(event) => {
                event.stopPropagation();
                setOpen(!open);
            }}
            className={cn(
                'relative block w-full cursor-pointer rounded-lg pr-5 text-left outline-offset-2 focus-visible:outline-3 focus-visible:outline-[#e8468a]',
                className,
            )}
        >
            <span className="decoration-[#c98ab0] decoration-dotted underline-offset-4">
                {children ?? text.en}
            </span>
            {text.en !== text.vi && (
                <Languages
                    aria-hidden
                    className="absolute top-1 right-0 size-3.5 opacity-45"
                />
            )}
            {open && text.en !== text.vi && (
                <span
                    lang="vi"
                    className="mt-1 block text-[0.86em] font-semibold text-[#7a4f8f]"
                >
                    {text.vi}
                </span>
            )}
        </button>
    );
}

export function Replay({ line, label }: { line: Line; label: string }) {
    const speak = useSpeak();
    if (!VOICES[line.who]) return null;
    return (
        <button
            type="button"
            aria-label={label}
            onClick={(event) => {
                event.stopPropagation();
                void speak(line);
            }}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-[#7a4f8f] outline-offset-2 hover:bg-[#3b1d4f]/8 focus-visible:outline-3 focus-visible:outline-[#e8468a]"
        >
            <Volume2 className="size-5" />
        </button>
    );
}
