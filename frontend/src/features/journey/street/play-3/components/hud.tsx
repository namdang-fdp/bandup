import { useEffect, useRef, useState } from 'react';
import { plate } from '@/features/town/components/plate';
import { Pin } from '../../components/pin';
import { WordBar } from '../../components/word-bar';
import { useFrames } from '../../hooks/use-frames';
import { away } from '../../logic/spot';
import { sentence } from '../../logic/sentence';
import type { HudProps } from '../../chapter';
import { POSTER, slots } from '../data/map';
import {
    FIRST_POSTER,
    posters,
    questions,
    said,
    whispers,
} from '../data/mission';
import type { StreetRun } from '../engine/run';
import { Letter } from './letter';

/** Metres from which you can read a paper. */
const READ = 6;

/** What Bu carries, the windows that believe, the papers, and what you say. */
export function Hud({ game, covered, off }: HudProps<StreetRun>) {
    const { street, run, sound } = game;
    const look = () => ({
        asking: run.asking,
        stage: run.stage,
        reading: run.reading,
        angry: run.angry,
        whisper: run.whisper,
        spread: run.mission.spread,
        posters: run.mission.posters,
        poster: run.mission.poster,
    });
    const [now, setNow] = useState(look);
    useEffect(() => {
        const read = () =>
            setNow((old) => {
                const next = look();
                const same = (Object.keys(next) as (keyof typeof next)[]).every(
                    (key) =>
                        key === 'whisper'
                            ? old.whisper?.n === next.whisper?.n
                            : old[key] === next[key],
                );
                return same ? old : next;
            });
        const stop = street.listen(read);
        // Some things end with the time alone.
        const timer = setInterval(read, 200);
        return () => {
            stop();
            clearInterval(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `look` only reads the run
    }, [street, run]);

    const question = now.asking && questions[now.asking];
    function ask(pieces: readonly string[]) {
        if (!question) return;
        const { right, help, mission } = run.ask(question.id, pieces);
        sound.effect(right ? 'right' : 'tap');
        if (right) {
            game.built(
                sentence(question, pieces),
                mission.missed[question.id] ?? 0,
            );
            game.help(undefined);
        } else if (help) game.help(question.page);
        setNow(look());
    }
    function point(phrase: number) {
        if (!run.point(phrase)) return sound.effect('tap');
        sound.effect('right');
        street.end();
        game.say([said.three]);
        setNow(look());
    }
    if (off) return null;

    return (
        <>
            {now.stage === 'carry' && (
                <Carried run={run} street={street} talks={!!now.asking} />
            )}
            {now.stage === 'trace' && (
                <Windows lit={now.spread} says={now.whisper?.n} />
            )}
            {now.angry && <Angry street={street} who={now.angry} />}
            {now.stage === 'poster' && (
                <Paper street={street} at={POSTER} text={FIRST_POSTER} />
            )}
            {now.stage === 'chase' &&
                now.posters
                    .filter(({ torn }) => !torn)
                    .map((poster) => (
                        <Paper
                            key={`${poster.stretch}.${poster.slot}`}
                            street={street}
                            at={slots[poster.stretch][poster.slot]}
                            text={posters[poster.id].en}
                            shown={() => run.isUp(poster)}
                        />
                    ))}
            {question && (
                <WordBar
                    key={question.id}
                    question={question}
                    covered={covered}
                    onPick={() => sound.effect('tap')}
                    onAsk={ask}
                    limit={() => run.limit}
                />
            )}
            {now.reading && <Letter covered={covered} onPoint={point} />}
        </>
    );
}

type StreetProps = { street: HudProps<StreetRun>['game']['street'] };

/** The words over Bu's head. Each of them runs by itself, so only the style is changed. */
function Carried({
    run,
    street,
    talks,
}: StreetProps & { run: StreetRun; talks: boolean }) {
    const box = useRef<HTMLDivElement>(null);
    const [ids, setIds] = useState('');
    useFrames(() => {
        const load = run.carried();
        const key = load?.map(({ id, done }) => `${id}${done}`).join() ?? '';
        if (key !== ids) setIds(key);
        const words = box.current?.querySelectorAll<HTMLElement>('[data-ink]');
        const ink = load
            ?.filter(({ done }) => !done)
            .flatMap(({ words: own }) => own.map((word) => word.ink));
        words?.forEach((word, i) => {
            const k = ink?.[i] ?? 1;
            const shown = k.toFixed(1);
            if (word.dataset.ink === shown) return;
            word.dataset.ink = shown;
            word.style.filter = k > 0.95 ? '' : `blur(${(1 - k) * 5}px)`;
            word.style.opacity = String(0.35 + k * 0.65);
            word.style.transform = `translateY(${(1 - k) * 3}px)`;
            word.style.color = k > 0.05 ? '' : '#8d86c9';
            // What cannot be read any more is not read out either.
            if (k <= 0.05) word.setAttribute('aria-hidden', 'true');
            else word.removeAttribute('aria-hidden');
        });
    });
    const load = run.carried()?.filter(({ done }) => !done);
    if (!load) return null;
    const words = (
        <div
            ref={box}
            key={ids}
            className={`grid w-max gap-1 ${talks ? 'justify-items-start' : 'justify-items-center'}`}
        >
            {load.map(({ id, words }) => (
                <p
                    key={id}
                    data-carried={id}
                    className={`${plate} journey-pop flex gap-x-1.5 bg-[#fffaf0] px-2.5 pt-1.5 pb-1.5 text-base whitespace-nowrap`}
                >
                    {words.map(({ text }, i) => (
                        <span key={i} data-ink="1.0">
                            {text}
                        </span>
                    ))}
                </p>
            ))}
        </div>
    );
    // While you tell it, in the corner: nobody's face is behind it.
    if (talks)
        return (
            <div
                data-written
                className="absolute top-20 left-4 z-10 text-[#351d2d]"
            >
                {words}
            </div>
        );
    return (
        <Pin
            street={street}
            at={() =>
                // Over Bu's head; at the feet when somebody is there to talk to.
                run.walk.near
                    ? { x: run.you.x, y: 0, z: run.you.z + 1.5 }
                    : { ...run.you, y: 1.28 }
            }
            written
        >
            {words}
        </Pin>
    );
}

/** How many windows believe in the ghost: one more light every time. */
function Windows({ lit, says }: { lit: number; says?: number }) {
    return (
        <div data-written className="absolute top-20 left-4 z-10">
            <div
                role="img"
                aria-label={`${lit}/${whispers.length}`}
                className={`${plate} flex w-max gap-1.5 bg-[#4b3a6e] p-2`}
            >
                {whispers.map((text, i) => (
                    <span
                        key={text}
                        className={`relative block h-8 w-6 overflow-hidden rounded-sm border-2 border-[#351d2d] ${i < lit ? 'journey-pop bg-[#fbd452]' : 'bg-[#2b2350]'}`}
                    >
                        {i < lit && (
                            <>
                                <span className="absolute bottom-2.5 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-[#351d2d]" />
                                <span className="absolute -bottom-1 left-1/2 h-4 w-4 -translate-x-1/2 rounded-t-full bg-[#351d2d]" />
                            </>
                        )}
                    </span>
                ))}
            </div>
            {says !== undefined && (
                <p
                    key={says}
                    role="status"
                    className={`${plate} journey-pop mt-1.5 w-max bg-[#1c1236] px-3 py-2 text-base text-[#fbd452]`}
                >
                    {whispers[says]}
                </p>
            )}
        </div>
    );
}

/** A red bubble, and a red mark over the head. */
function Angry({
    street,
    who,
}: StreetProps & { who: NonNullable<StreetRun['angry']> }) {
    return (
        <>
            <style>{`[data-bubble='${who}'] p { background: #ffb0a0 !important }
                [data-bubble='${who}'] path { fill: #ffb0a0 }`}</style>
            <Pin
                street={street}
                at={() => {
                    const head = street.heads.get(who as 'hoa');
                    return !!head && { ...head, y: head.y + 0.4 };
                }}
            >
                <span
                    aria-hidden
                    className={`${plate} journey-pop block bg-[#e0312f] px-2.5 py-1.5 text-xl text-white`}
                >
                    !!
                </span>
            </Pin>
        </>
    );
}

/** What a paper says, as soon as you are near enough. */
function Paper({
    street,
    at,
    text,
    shown = () => true,
}: StreetProps & {
    at: { x: number; z: number; high?: boolean };
    text: string;
    shown?: () => boolean;
}) {
    return (
        <Pin
            street={street}
            at={() =>
                shown() &&
                away(street.run.walk.you, at) < READ && {
                    ...at,
                    y: at.high ? 2.2 : 1.42,
                }
            }
            written
        >
            <span
                className={`${plate} block max-w-44 rotate-[-1.5deg] bg-[#fffaf0] px-2.5 py-2 text-center text-[17px] leading-tight text-balance`}
            >
                {text}
            </span>
        </Pin>
    );
}
