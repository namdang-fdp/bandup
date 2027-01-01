/** What stands over the picture in every chapter of the island: what is heard, asked and explained. */
import { Check, Ear as EarIcon, Lightbulb, X } from 'lucide-react';
import {
    useEffect,
    useEffectEvent,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import { button, plate } from '@/features/town/components/plate';
import { voiceUrl } from '../../../components/game';
import type { Text } from '../../../data/types';
import { loadMuted } from '../../../logic/progress';
import { Key } from '../../../street/components/key';
import { WordBar } from '../../../street/components/word-bar';
import type { HudProps } from '../../../street/chapter';
import { loadMeanings } from '../../../street/logic/save';
import type { Desk } from './desk';
import type { IslandRun } from './direct';
import { useText } from './text';

/** Draws again when something on the desk changes. */
export function useDesk(desk: Desk) {
    useSyncExternalStore(
        desk.subscribe,
        () => desk.version,
        () => 0,
    );
    return desk;
}

/** Runs for every key that is pressed once, while the game is not covered. */
export function useKeys(covered: boolean, act: (code: string) => void) {
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.repeat || covered) return;
        act(event.code);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}

const KEY = 'bandup.journey.street.rule-island.captions';
const read = (key: string) => {
    try {
        return localStorage.getItem(key) === '1';
    } catch {
        return false;
    }
};
const sometimes = (tell: () => void) => {
    const timer = setInterval(tell, 400);
    return () => clearInterval(timer);
};
/** Written words instead of sound: you asked for them, or there is nothing to hear. */
function useCaptions(made: boolean) {
    const wanted = useSyncExternalStore(
        sometimes,
        () => read(KEY),
        () => false,
    );
    const deaf = useSyncExternalStore(
        sometimes,
        () =>
            loadMuted() ||
            (!made && !globalThis.speechSynthesis?.getVoices().length),
        () => false,
    );
    const toggle = () => {
        try {
            localStorage.setItem(KEY, wanted ? '0' : '1');
        } catch {
            // Private windows: only the sound is left.
        }
    };
    return { wanted, deaf, toggle };
}

const words = {
    only: { en: 'Only to be heard', vi: 'Chỉ nghe, chưa hiện chữ' },
    again: { en: 'Hear it again', vi: 'Nghe lại' },
    show: { en: 'Show the words', vi: 'Hiện lời' },
    hide: { en: 'Hide the words', vi: 'Giấu lời' },
    gap: {
        en: 'The gap is the word that Bu did not catch',
        vi: 'Chỗ trống là chữ Bu nghe chưa rõ',
    },
    right: { en: 'Right', vi: 'Đúng rồi' },
    wrong: { en: 'Not yet', vi: 'Chưa đúng' },
    hint: { en: 'Nearly', vi: 'Gần được rồi' },
} satisfies Record<string, Text>;

/** On the left: what is heard, and the key to hear it again. */
function EarPanel({ desk, covered }: { desk: Desk; covered: boolean }) {
    const text = useText();
    const heard = desk.heard;
    const made = !!heard && !!voiceUrl(heard.who, heard.en);
    const { wanted, deaf, toggle } = useCaptions(made);
    useKeys(covered || !heard, (code) => {
        if (code === 'KeyR') desk.again();
        if (code === 'KeyC') toggle();
    });
    if (!heard) return null;
    const known = desk.knows(heard.id);
    const shows = wanted || deaf;
    const keepFocus = (event: React.MouseEvent) => event.preventDefault();
    return (
        <section
            data-written
            data-ear={known ? 'known' : 'puzzle'}
            className={`${plate} animate-enter absolute top-20 left-4 z-10 grid w-80 gap-2 bg-[#fff4e6] px-4 py-3 leading-snug text-[#351d2d]`}
        >
            <p className="flex items-center gap-2 text-base text-[#ba4374]">
                <EarIcon aria-hidden className="size-5" /> {text(heard.by)}
            </p>
            {known ? (
                <p aria-live="polite">
                    <span lang="en" className="block text-lg">
                        {heard.en}
                    </span>
                    {loadMeanings() && (
                        <span
                            lang="vi"
                            className="mt-1 block text-base font-medium"
                        >
                            {heard.vi}
                        </span>
                    )}
                </p>
            ) : shows ? (
                <p>
                    <span lang="en" className="block text-lg">
                        {heard.en.replace(heard.cover, '____')}
                    </span>
                    <span className="mt-1 block text-base font-medium opacity-75">
                        {text(words.gap)}
                    </span>
                </p>
            ) : (
                <p className="text-base font-medium">{text(words.only)}</p>
            )}
            <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={() => desk.again()}
                    className={`${button} flex items-center gap-1.5 bg-[#fbd452] px-2.5 pt-1.5 pb-1.5 text-base`}
                >
                    <Key>R</Key> {text(words.again)}
                </button>
                {!known && !deaf && (
                    <button
                        type="button"
                        onMouseDown={keepFocus}
                        onClick={toggle}
                        className={`${button} flex items-center gap-1.5 bg-white px-2.5 pt-1.5 pb-1.5 text-base`}
                    >
                        <Key>C</Key> {text(wanted ? words.hide : words.show)}
                    </button>
                )}
            </div>
        </section>
    );
}

const TONES = {
    right: { icon: Check, color: 'bg-[#c9f0cf]' },
    wrong: { icon: X, color: 'bg-[#ffd9d4]' },
    hint: { icon: Lightbulb, color: 'bg-[#fbe39a]' },
} as const;
/** On the right: why the last answer was right or wrong. */
function Reason({ desk }: { desk: Desk }) {
    const text = useText();
    const { reason } = desk;
    if (!reason) return null;
    const { icon: Icon, color } = TONES[reason.tone];
    return (
        <section
            key={reason.n}
            role="status"
            data-written
            data-reason={reason.tone}
            className={`${plate} journey-pop absolute top-20 right-4 z-20 w-80 px-4 py-3 text-base leading-snug text-[#351d2d] ${color}`}
        >
            <p className="mb-1 flex items-center gap-1.5 text-lg">
                <Icon aria-hidden className="size-5" />
                {text(words[reason.tone])}
            </p>
            <p className="font-semibold">{text(reason.text)}</p>
        </section>
    );
}

/** A few things to choose, with the number keys or the mouse. */
function Choices({ desk, covered }: { desk: Desk; covered: boolean }) {
    const text = useText();
    const now = desk.choosing;
    useKeys(covered || !now, (code) => {
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (digit) desk.pick(Number(digit[1]) - 1);
    });
    if (!now || covered) return null;
    const { choice, wrong } = now;
    return (
        <section
            key={choice.id}
            data-written
            data-choice={choice.id}
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 grid w-[min(54rem,calc(100%-2rem))] -translate-x-1/2 gap-3 bg-[#fff4e6] px-5 py-4 text-[#351d2d]`}
        >
            <div>
                <h2 className="text-xl leading-snug">{text(choice.ask)}</h2>
                {choice.so && (
                    <p className="mt-1 text-base leading-snug font-medium">
                        {text(choice.so)}
                    </p>
                )}
            </div>
            <div className="flex flex-wrap gap-2.5">
                {choice.options.map((option, i) => (
                    <button
                        key={option.text.en}
                        type="button"
                        disabled={wrong.includes(i)}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => desk.pick(i)}
                        className={`${button} flex flex-1 items-center justify-center gap-2 bg-white px-3 pt-2.5 pb-2.5 text-lg leading-snug disabled:opacity-40`}
                    >
                        <Key>{i + 1}</Key> {text(option.text)}
                    </button>
                ))}
            </div>
        </section>
    );
}

/** Bu wants to know something first: one thing to read, and a key to go on. */
export function Card({
    title,
    steps,
    go,
    covered,
    onGo,
}: {
    title: Text;
    steps: readonly Text[];
    go: Text;
    covered: boolean;
    onGo: () => void;
}) {
    const text = useText();
    useKeys(covered, (code) => {
        if (code === 'Enter' || code === 'KeyE' || code === 'Space') onGo();
    });
    if (covered) return null;
    return (
        <div className="absolute inset-0 z-30 grid place-items-center p-6">
            <section
                role="dialog"
                aria-label={text(title)}
                data-written
                data-card
                className={`${plate} animate-enter grid w-full max-w-2xl gap-5 bg-[#fff4e6] p-8 text-[#351d2d]`}
            >
                <h2 className="text-3xl leading-tight">{text(title)}</h2>
                <ol className="grid gap-3 text-xl leading-snug font-semibold">
                    {steps.map((step, i) => (
                        <li key={step.en} className="flex gap-3">
                            <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                {i + 1}
                            </span>
                            {text(step)}
                        </li>
                    ))}
                </ol>
                <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={onGo}
                    className={`${button} flex items-center gap-2 justify-self-center bg-[#ba4374] px-8 text-xl text-white`}
                >
                    <Key>E</Key> {text(go)}
                </button>
            </section>
        </div>
    );
}

/** A small sign with a key on it, like "Q · Walk backwards". */
export function KeySign({
    k,
    on,
    children,
}: {
    k: string;
    on?: boolean;
    children: ReactNode;
}) {
    return (
        <span
            data-written
            className={`${plate} flex items-center gap-2 px-3 py-2 text-lg text-[#351d2d] ${on ? 'bg-[#ba4374] text-white' : 'bg-[#fff4e6]'}`}
        >
            <Key>{k}</Key> {children}
        </span>
    );
}
/** The signs of the keys that only this chapter has. */
export const KeySigns = ({ children }: { children: ReactNode }) => (
    <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex flex-col items-start gap-2">
        {children}
    </div>
);

/** Everything that is the same in every chapter. */
export function Panels<R extends IslandRun>({
    game,
    covered,
    off,
    children,
}: HudProps<R> & { children?: ReactNode }) {
    const desk = useDesk(game.run.desk);
    const [bar, setBar] = useState(0);
    if (off) return null;
    const ask = desk.asking;
    return (
        <>
            {ask && (
                <WordBar
                    key={`${ask.id} ${bar}`}
                    question={ask}
                    covered={covered || desk.plays}
                    onPick={() => game.sound.effect('tap')}
                    onAsk={(pieces) => {
                        desk.answer(pieces);
                        if (!desk.asking) setBar(bar + 1);
                    }}
                />
            )}
            <Choices desk={desk} covered={covered || desk.plays} />
            {!covered && (
                <>
                    <EarPanel desk={desk} covered={covered} />
                    <Reason desk={desk} />
                    {children}
                </>
            )}
        </>
    );
}
