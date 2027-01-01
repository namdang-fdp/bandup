/** What lies over the picture in every chapter of the forest. */
import { Check, Lightbulb, Mic, Square, X } from 'lucide-react';
import { useLocale } from 'next-intl';
import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { button, plate } from '@/features/town/components/plate';
import { portrait } from '../../../data/cast';
import type { Line, Pose, Text, Who } from '../../../data/types';
import { useSpeech } from '../../../hooks/use-speech';
import type { Game, Point } from '../../../street/chapter';
import { WordBar } from '../../../street/components/word-bar';
import type { StreetState } from '../../../street/engine/state';
import { useFrames } from '../../../street/hooks/use-frames';
import { useMeanings } from '../../../street/hooks/use-meanings';
import type { Question } from '../../../street/logic/sentence';
import type { Ask } from './ask';
import type { ForestRun, Marked, Note } from './hand';

export const useText = () => {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (text: Text) => text[locale];
};

/** Reads the run again after every event. */
export function useRun(street: StreetState<never>) {
    const [, again] = useState(0);
    useEffect(
        () =>
            street.listen(({ type }) => {
                if (type !== 'step' && type !== 'near') again((n) => n + 1);
            }),
        [street],
    );
}
/** A key of your own, while nothing covers the game. */
export function usePress(
    codes: readonly string[],
    work: (code: string) => void,
) {
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey || event.repeat)
            return;
        if (codes.includes(event.code)) work(event.code);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}

/** Why an answer was right or wrong, or a hint: under the goal, until you have read it. */
export function Reason({ note }: { note?: Note }) {
    const say = useText();
    if (!note) return null;
    const { right, text, n } = note;
    const [color, Icon] =
        right === undefined
            ? ['bg-[#fff4e6]', Lightbulb]
            : right
              ? ['bg-[#bff0c8]', Check]
              : ['bg-[#ffd0d4]', X];
    return (
        <div className="pointer-events-none absolute inset-x-4 top-25 z-20 grid justify-items-center">
            <p
                key={n}
                role="status"
                data-written
                data-note={
                    right === undefined ? 'hint' : right ? 'right' : 'wrong'
                }
                className={`${plate} journey-pop flex max-w-xl items-center gap-3 px-4 py-2.5 text-lg leading-snug text-[#351d2d] ${color}`}
            >
                <Icon aria-hidden strokeWidth={3} className="size-6 shrink-0" />
                <span className="text-balance">{say(text)}</span>
            </p>
        </div>
    );
}

/** The one who listens, in the corner. */
export function Face({ who, pose }: { who: Who; pose: Pose }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            key={pose}
            src={portrait(who, pose)}
            alt=""
            data-written
            className="journey-pop pointer-events-none absolute bottom-0 left-4 z-10 hidden h-60 max-w-50 object-contain object-bottom drop-shadow-[0_0_2px_#351d2d] lg:block"
        />
    );
}

/** Says one of the sentences aloud: the nearest one counts, never how it sounds. */
function Microphone({
    sentences,
    onPick,
    className,
    short,
}: {
    sentences: string[];
    onPick: (index: number) => void;
    className: string;
    /** Without the words below it. */
    short?: boolean;
}) {
    const say = useText();
    const { state, progress, heard, missed, toggle } = useSpeech(
        sentences,
        onPick,
    );
    usePress(['KeyM'], () => state !== 'off' && toggle());
    const words: Text =
        state === 'loading'
            ? {
                  en: `Getting ready… ${progress}%`,
                  vi: `Đang chuẩn bị… ${progress}%`,
              }
            : state === 'listening'
              ? {
                    en: 'Bu is listening. M to stop',
                    vi: 'Bu đang nghe. M để dừng',
                }
              : state === 'thinking'
                ? { en: 'One moment…', vi: 'Chờ chút…' }
                : state === 'off'
                  ? {
                        en: 'The microphone does not work. Use the pieces.',
                        vi: 'Mic không dùng được. Bấm chọn nhé.',
                    }
                  : missed
                    ? {
                          en: `I heard "${heard || '…'}". Once more?`,
                          vi: `Bu nghe thành "${heard || '…'}". Nói lại nhé?`,
                      }
                    : short
                      ? { en: 'Say it', vi: 'Nói bằng miệng' }
                      : {
                            en: 'Or say the sentence aloud',
                            vi: 'Hoặc nói cả câu bằng miệng',
                        };
    const busy = state === 'loading' || state === 'thinking';
    return (
        <button
            type="button"
            data-written
            disabled={busy || state === 'off'}
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggle}
            className={`${button} flex items-center gap-2 text-left text-base leading-tight text-[#351d2d] disabled:opacity-70 ${state === 'listening' ? 'animate-pulse bg-[#f2a3c0]' : 'bg-[#fff4e6]'} ${className}`}
        >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#ba4374] text-white">
                {state === 'listening' ? (
                    <Square aria-hidden className="size-4" />
                ) : (
                    <Mic aria-hidden className="size-5" />
                )}
            </span>
            {state === 'idle' && (
                <kbd className="rounded border-2 border-[#351d2d] bg-white px-1.5 py-0.5 text-sm">
                    M
                </kbd>
            )}
            <span>{say(words)}</span>
        </button>
    );
}

/** The word bar wants a whole question; what it does not show stays empty. */
const asQuestion = ({
    id,
    item,
    why,
    pieces,
    answer,
    page,
}: Ask): Question => ({
    id,
    item,
    why,
    pieces,
    answer,
    page,
    meaning: '',
    end: '.',
    reply: { who: 'bu', en: '', vi: '' },
    wrong: [],
});

/** The sentence Bu puts together, the one who listens, and the microphone. */
export function Asking<R extends ForestRun>({
    game,
    hides,
}: {
    game: Game<R>;
    hides: boolean;
}) {
    const { run, sound } = game;
    const { hand } = run;
    const ask = hand.asking;
    const [failed, setFailed] = useState<string>();
    if (!ask) return null;
    function mark(result?: Marked) {
        if (!result || !ask) return;
        setFailed(result.right ? undefined : ask.id);
        if (result.right) {
            game.built(result.text, result.misses);
            game.help(undefined);
        } else if (result.help) game.help(ask.page);
    }
    const { who, pose, wrong } = ask.to;
    return (
        <>
            <WordBar
                key={ask.id}
                question={asQuestion(ask)}
                covered={hides}
                onPick={() => sound.effect('tap')}
                onAsk={(pieces) => mark(hand.answer(pieces))}
                limit={() => hand.limit}
            />
            {!hides && (
                <Face who={who} pose={failed === ask.id ? wrong : pose} />
            )}
            {!hides && ask.aloud && (
                <Microphone
                    key={`${ask.id} aloud`}
                    sentences={[...ask.aloud]}
                    onPick={(i) => mark(hand.heard(i))}
                    className="absolute right-4 bottom-56 z-20 max-w-56 xl:bottom-4 xl:max-w-50"
                />
            )}
        </>
    );
}

/** Sentences to choose from, with the number keys, the mouse or your voice. */
export function Choose({
    title,
    options,
    aloud = false,
    hides,
    onPick,
}: {
    title: Text;
    /** With `vi` the meaning is shown: then it is not the puzzle. */
    options: readonly { en: string; vi?: string }[];
    aloud?: boolean;
    hides: boolean;
    onPick: (index: number) => void;
}) {
    const say = useText();
    usePress(
        ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'],
        (code) => {
            const i = Number(code.at(-1)) - 1;
            if (!hides && options[i]) onPick(i);
        },
    );
    if (hides) return null;
    return (
        <section
            aria-label={say(title)}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(54rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-4 text-[#351d2d]`}
        >
            <div className="mb-2.5 flex items-center justify-between gap-4">
                <h2 className="text-lg leading-snug">{say(title)}</h2>
                {aloud && (
                    <Microphone
                        key={options[0].en}
                        short
                        sentences={options.map(({ en }) => en)}
                        onPick={onPick}
                        className="py-1!"
                    />
                )}
            </div>
            <div className="grid gap-2.5">
                {options.map(({ en, vi }, i) => (
                    <button
                        key={en}
                        type="button"
                        data-option={i}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => onPick(i)}
                        className={`${button} flex items-center gap-3 bg-white pt-2 pb-2 text-left text-xl leading-snug`}
                    >
                        <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                            {i + 1}
                        </span>
                        <span>
                            {en}
                            {vi && (
                                <span
                                    lang="vi"
                                    className="block text-base font-medium"
                                >
                                    {vi}
                                </span>
                            )}
                        </span>
                    </button>
                ))}
            </div>
        </section>
    );
}

/** Written over a thing of the forest: always sharp, and gone when you are far away. */
export function Sign({
    street,
    at,
    text,
    solved,
    far = 9,
    tag,
    wide = 'max-w-60',
}: {
    street: StreetState<never>;
    at: Point;
    text: Text;
    /** Then its meaning is there too. */
    solved: boolean;
    /** Metres from which you can read it. */
    far?: number;
    /** What this is, over the words. */
    tag?: Text;
    wide?: string;
}) {
    const say = useText();
    const meanings = useMeanings();
    const box = useRef<HTMLDivElement>(null);
    useFrames(() => {
        const own = box.current;
        if (!own) return;
        const { you } = (street as unknown as StreetState).run.walk;
        const spot =
            Math.hypot(you.x - at.x, you.z - at.z) < far && street.project(at);
        own.style.visibility = spot ? 'visible' : 'hidden';
        if (spot)
            own.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -50%)`;
    });
    return (
        <div
            ref={box}
            data-written
            className={`${plate} pointer-events-none invisible absolute top-0 left-0 z-[6] w-max ${wide} bg-[#fffaf0] px-3 py-2 text-center text-lg leading-tight text-balance text-[#351d2d]`}
        >
            {tag && (
                <span className="mb-1 block text-sm text-[#ba4374]">
                    {say(tag)}
                </span>
            )}
            <span lang="en">{text.en}</span>
            {solved && meanings && (
                <span lang="vi" className="mt-1 block text-base font-medium">
                    {text.vi}
                </span>
            )}
        </div>
    );
}

/** Sentences that you need for some time: they stay at the left side. */
export function Rules({
    title,
    lines,
    children,
}: {
    title: Text;
    /** `now` is the one you need, `done` shows what it means. */
    lines: readonly { text: Text; now?: boolean; done?: boolean }[];
    children?: ReactNode;
}) {
    const say = useText();
    const meanings = useMeanings();
    return (
        <aside
            data-written
            aria-label={say(title)}
            className={`${plate} animate-enter absolute top-24 left-4 z-10 w-72 bg-[#fff4e6] p-3 leading-snug text-[#351d2d]`}
        >
            <h2 className="mb-2 text-base text-[#ba4374]">{say(title)}</h2>
            <ul className="grid gap-2">
                {lines.map(({ text, now, done }) => (
                    <li
                        key={text.en}
                        className={`flex gap-2 rounded-md px-2 py-1.5 text-[17px] leading-tight ${now ? 'bg-[#fbd452]' : done ? 'bg-[#bff0c8]' : 'bg-white/70'}`}
                    >
                        {done && (
                            <Check
                                aria-hidden
                                strokeWidth={3}
                                className="mt-0.5 size-4 shrink-0"
                            />
                        )}
                        <span>
                            <span lang="en">{text.en}</span>
                            {done && meanings && (
                                <span
                                    lang="vi"
                                    className="mt-0.5 block text-base font-medium"
                                >
                                    {text.vi}
                                </span>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
            {children && <div className="mt-3">{children}</div>}
        </aside>
    );
}

/** What Bu carries. */
export function Bag({ things }: { things: readonly Text[] }) {
    const say = useText();
    const all = useLocale() === 'en' ? 'en' : 'vi';
    if (!things.length) return null;
    return (
        <ul
            data-written
            aria-label={all === 'en' ? 'Your bag' : 'Đồ của Bu'}
            className="absolute top-20 right-4 z-10 grid justify-items-end gap-1.5"
        >
            {things.map((thing) => (
                <li
                    key={thing.en}
                    className={`${plate} journey-pop bg-[#fff4e6] px-2.5 py-1.5 text-base text-[#351d2d]`}
                >
                    {say(thing)}
                </li>
            ))}
        </ul>
    );
}

/** What was said, as the notebook keeps it. */
export function Said({ lines }: { lines: readonly (Line | Text)[] }) {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (
        <ul className="grid gap-2 leading-snug font-medium">
            {lines.map(({ en, vi }) => (
                <li key={en}>
                    <span lang="en">{en}</span>
                    {locale === 'vi' && (
                        <span className="block text-base opacity-70">{vi}</span>
                    )}
                </li>
            ))}
        </ul>
    );
}
