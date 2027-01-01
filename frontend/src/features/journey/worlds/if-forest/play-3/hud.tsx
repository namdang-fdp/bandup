import { Flag, House, RotateCcw, Wind as WindIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { useMeanings } from '../../../street/hooks/use-meanings';
import { useFrames } from '../../../street/hooks/use-frames';
import type { HudProps } from '../../../street/chapter';
import {
    Asking,
    Bag,
    Reason,
    Said,
    usePress,
    useRun,
    useText,
} from '../kit/hud';
import { MINUTE, POURS } from './game';
import type { Wind } from './night';
import type { CampRun } from './run';
import {
    clues,
    CLUES,
    LINKS,
    links,
    SORRY,
    sorry,
    TIMES,
    type ClueId,
} from './talk';

/** What was written down about the evening, line by line. */
function Evening({ run }: { run: CampRun }) {
    const say = useText();
    const { found } = run.game;
    return (
        <ol className="grid gap-1.5">
            {TIMES.map((time, at) => {
                const id = CLUES.find((each) => clues[each].at === at)!;
                const known = found.includes(id);
                return (
                    <li
                        key={time}
                        className={`flex items-start gap-2.5 rounded-md px-2 py-1.5 text-base leading-tight ${known ? 'bg-[#bff0c8]' : 'bg-white/70'}`}
                    >
                        <span className="w-10 shrink-0 font-extrabold">
                            {time}
                        </span>
                        <span className={known ? '' : 'opacity-50'}>
                            {known ? say(clues[id].event) : '?'}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

/** A film of some stars, and somebody did not look behind. */
function Film() {
    return (
        <svg
            viewBox="0 0 320 190"
            role="img"
            aria-label="9:00"
            className="w-80 shrink-0 rounded-md border-4 border-[#351d2d]"
        >
            <rect width="320" height="190" fill="#16264e" />
            {Array.from({ length: 34 }, (_, i) => (
                <circle
                    key={i}
                    cx={(i * 83) % 316}
                    cy={(i * 47) % 118}
                    r={1.2 + (i % 3) * 0.8}
                    fill="#fff4e6"
                />
            ))}
            <path
                d="M0 190V128l26-34 22 30 20-42 30 50 26-28 24 40 30-48 28 46 24-30 30 38 24-40 36 50v20z"
                fill="#1d3a3a"
            />
            <ellipse
                cx="252"
                cy="176"
                rx="74"
                ry="30"
                fill="#f0602e"
                opacity="0.45"
            />
            <path
                d="M232 184c-8-24 10-30 12-52 14 14 26 30 16 52z"
                fill="#f79a33"
            />
            <path d="M239 184c-3-14 6-18 7-28 8 8 12 18 7 28z" fill="#fbd452" />
            <rect x="10" y="10" width="62" height="24" rx="5" fill="#351d2d" />
            <text
                x="41"
                y="28"
                textAnchor="middle"
                fontSize="17"
                fontWeight="800"
                fill="#fff4e6"
            >
                9:00
            </text>
            <circle cx="300" cy="21" r="6" fill="#e0312f" />
        </svg>
    );
}
function Seen({ id }: { id: ClueId }) {
    if (id === 'camera') return <Film />;
    if (id === 'sign')
        return (
            <p
                lang="en"
                className="grid h-40 w-72 shrink-0 rotate-[-1.5deg] place-items-center rounded-md border-4 border-[#351d2d] bg-[#e9bf8c] p-4 text-center text-2xl leading-tight font-extrabold text-balance"
            >
                {clues.sign.reads?.en}
            </p>
        );
    const Icon = id === 'flag' ? Flag : House;
    return (
        <span className="grid size-36 shrink-0 place-items-center rounded-md border-4 border-[#351d2d] bg-[#cfe3c8]">
            <Icon
                aria-hidden
                strokeWidth={1.8}
                className="size-20 text-[#ba4374]"
            />
        </span>
    );
}

/** What you have found, what was said about it, and the question: when was that? */
function Clue({ run, hides }: { run: CampRun; hides: boolean }) {
    const say = useText();
    const id = run.looking;
    const taken = run.game.found.map((each) => clues[each].at);
    usePress(['Digit1', 'Digit2', 'Digit3', 'Digit4'], (code) => {
        const at = Number(code.at(-1)) - 1;
        if (!hides && id && !taken.includes(at)) run.place(at);
    });
    if (!id || hides) return null;
    const { name, line } = clues[id];
    return (
        <section
            data-written
            aria-label={say(name)}
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(58rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] p-4 text-[#351d2d]`}
        >
            <div className="mb-3 flex items-center gap-5">
                <Seen id={id} />
                <div className="grid gap-2">
                    <h2 className="text-base text-[#ba4374]">{say(name)}</h2>
                    <p lang="en" className="text-2xl leading-snug">
                        “{line.en}”
                    </p>
                    <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => run.repeat()}
                        className={`${button} flex items-center gap-2 justify-self-start bg-white text-base`}
                    >
                        <RotateCcw aria-hidden className="size-4" />
                        {say({ en: 'Hear it again', vi: 'Nghe lại' })}
                    </button>
                </div>
            </div>
            <div className="flex items-center gap-3">
                <p className="mr-auto text-lg leading-tight">
                    {say({
                        en: 'When was that?',
                        vi: 'Chuyện này lúc mấy giờ?',
                    })}
                </p>
                {TIMES.map((time, at) => (
                    <button
                        key={time}
                        type="button"
                        data-time={at}
                        disabled={taken.includes(at)}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => run.place(at)}
                        className={`${button} bg-white px-5 text-xl disabled:opacity-35`}
                    >
                        <span className="mr-2 text-sm opacity-60">
                            {at + 1}
                        </span>
                        {time}
                    </button>
                ))}
            </div>
        </section>
    );
}

/** Four things that happened. Which one should have been different? */
function Links({ run, hides }: { run: CampRun; hides: boolean }) {
    const say = useText();
    usePress(['Digit1', 'Digit2', 'Digit3', 'Digit4'], (code) => {
        const id = LINKS[Number(code.at(-1)) - 1];
        if (!hides && run.choosing && !run.game.tried.includes(id))
            run.choose(id);
    });
    if (!run.choosing || hides) return null;
    return (
        <section
            data-written
            aria-label={say({
                en: 'What do you change?',
                vi: 'Sửa chuyện nào?',
            })}
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(62rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] p-4 text-[#351d2d]`}
        >
            <div className="mb-3 flex items-center justify-between gap-4">
                <h2 className="text-xl leading-snug">
                    {say({
                        en: 'The bridge fell at 9:15. Which link of the evening do you change, so that it stays?',
                        vi: 'Cầu sập lúc 9:15. Sửa chuyện nào thì cầu còn nguyên?',
                    })}
                    <span className="mt-1 block text-base font-semibold">
                        {say({
                            en: 'Each try costs one wish-nut.',
                            vi: 'Chọn rồi nói cho đúng câu. Mỗi lần sửa mất một hạt ước.',
                        })}
                    </span>
                </h2>
                <button
                    type="button"
                    onClick={() => run.choose()}
                    className={`${button} shrink-0 bg-[#e6d3df] text-base`}
                >
                    {say({ en: 'Later', vi: 'Để sau' })}
                </button>
            </div>
            <div className="grid grid-cols-4 gap-3">
                {LINKS.map((id, i) => {
                    const tried = run.game.tried.includes(id);
                    return (
                        <button
                            key={id}
                            type="button"
                            data-link={id}
                            disabled={tried}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => run.choose(id)}
                            className={`${button} grid content-start gap-1.5 bg-white py-3 text-left text-lg leading-snug disabled:opacity-40`}
                        >
                            <span className="text-2xl text-[#ba4374]">
                                <span className="mr-2 text-sm text-[#351d2d] opacity-60">
                                    {i + 1}
                                </span>
                                {links[id].time}
                            </span>
                            {say(links[id].name)}
                            {tried && (
                                <span className="text-base">
                                    {say({
                                        en: 'Did not help',
                                        vi: 'Không cứu được cầu',
                                    })}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

const WINDS: Record<Wind, { en: string; vi: string }> = {
    calm: { en: 'No wind', vi: 'Lặng gió' },
    warn: { en: 'The wind is coming!', vi: 'Gió sắp tới!' },
    blows: { en: 'It blows!', vi: 'Gió thổi!' },
};
function Night({ run }: { run: CampRun }) {
    const say = useText();
    const [now, setNow] = useState({ left: MINUTE, wind: 'calm' as Wind });
    const bar = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        const { night } = run;
        if (!night) return;
        const left = Math.ceil(night.left);
        if (left !== now.left || night.wind !== now.wind)
            setNow({ left, wind: night.wind });
        if (bar.current)
            bar.current.style.width = `${(night.left / MINUTE) * 100}%`;
    });
    const danger = now.wind !== 'calm';
    return (
        <div
            data-written
            className="absolute top-20 left-4 z-10 grid justify-items-start gap-2 text-[#351d2d]"
        >
            <div className={`${plate} w-60 bg-[#fff4e6] px-3 py-2 text-lg`}>
                {say({ en: 'Last night', vi: 'Đêm qua' })} · {now.left}s
                <span className="mt-1.5 block h-3.5 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                    <span
                        ref={bar}
                        className={`block h-full ${now.left < 15 ? 'bg-[#e0312f]' : 'bg-[#4f6ea3]'}`}
                    />
                </span>
            </div>
            <p
                className={`${plate} flex items-center gap-2 px-3 py-2 text-lg ${danger ? 'journey-pop bg-[#fbd452]' : 'bg-[#fff4e6]'}`}
                key={now.wind}
            >
                <WindIcon aria-hidden className="size-6" />
                {say(WINDS[now.wind])}
            </p>
            <p className={`${plate} bg-[#fff4e6] px-3 py-2 text-base`}>
                {say({ en: 'The fire', vi: 'Đống lửa' })}{' '}
                {'🔥'.repeat(POURS - run.game.doused) || '✓'}
            </p>
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<CampRun>) {
    const { run, street } = game;
    const say = useText();
    const meanings = useMeanings();
    useRun(street as never);
    const hides = covered || off;
    const { found, nuts, sorry: sorted, open } = run.game;
    const quiet = run.last === undefined && !run.game.end;
    const names = {
        nuts: { en: `Wish-nuts: ${nuts}`, vi: `Hạt ước: ${nuts}` },
        lantern: { en: 'lantern', vi: 'đèn lồng' },
        honey: { en: 'honey', vi: 'mật ong' },
    };
    return (
        <>
            {!hides &&
                quiet &&
                !run.night &&
                !run.looking &&
                !open &&
                !run.hand.asking &&
                !run.choosing && (
                    <aside
                        data-written
                        className={`${plate} absolute top-20 left-4 z-10 w-72 bg-[#fff4e6] p-3 text-[#351d2d]`}
                    >
                        <h2 className="mb-2 text-base text-[#ba4374]">
                            {say({ en: 'Last night', vi: 'Chuyện đêm qua' })}
                        </h2>
                        <Evening run={run} />
                    </aside>
                )}
            {!hides && quiet && (
                <Bag
                    things={[
                        ...(run.night?.hung ? [] : [names.lantern]),
                        ...(run.game.honey ? [] : [names.honey]),
                        ...(sorted.length ? [names.nuts] : []),
                        ...(run.night?.hung
                            ? [
                                  run.night.full
                                      ? {
                                            en: 'bucket, full',
                                            vi: 'xô đầy nước',
                                        }
                                      : { en: 'bucket, empty', vi: 'xô rỗng' },
                              ]
                            : []),
                    ]}
                />
            )}
            {run.night && !hides && <Night run={run} />}
            <Clue run={run} hides={hides} />
            <Links run={run} hides={hides} />
            {run.other && !hides && meanings && found.length > 0 && (
                <p
                    data-written
                    className={`${plate} journey-pop absolute bottom-6 left-1/2 z-20 -translate-x-1/2 bg-[#fff4e6] px-5 py-3 text-xl text-[#351d2d]`}
                >
                    {say({
                        en: 'This is what would have come of it …',
                        vi: 'Nếu vậy thì chuyện đã thành ra thế này…',
                    })}
                </p>
            )}
            {!hides && <Reason note={run.hand.note} />}
            <Asking game={game} hides={hides} />
        </>
    );
}

/** The evening, and what everybody is sorry about. */
export function Clues({ run }: { run: CampRun }) {
    const { found, sorry: sorted } = run.game;
    return (
        <div className="grid gap-4">
            <Evening run={run} />
            <Said lines={found.map((id) => clues[id].line)} />
            <Said
                lines={SORRY.filter((id) => sorted.includes(id)).map((id) => ({
                    en: `${sorry[id].answer.join(' ')}.`,
                    vi: sorry[id].meaning,
                }))}
            />
        </div>
    );
}
