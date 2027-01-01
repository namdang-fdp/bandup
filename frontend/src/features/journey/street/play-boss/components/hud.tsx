import { ArrowLeftRight, Shield } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { BLAMED, NAMES } from '../../../data/cast';
import { STATEMENTS } from '../../../data/culprit';
import { Pin } from '../../components/pin';
import { WordBar } from '../../components/word-bar';
import type { Game, HudProps } from '../../chapter';
import { useFrames } from '../../hooks/use-frames';
import { useMeanings } from '../../hooks/use-meanings';
import { sentence } from '../../logic/sentence';
// The same papers as an hour ago on the street
import { Note, Paper } from '../../play-4/components/papers';
import { AT_DOOR, RAIL, SIGNS, UP } from '../data/map';
import { questionOf, reads, rulesOf, type ProofId } from '../data/talk';
import type { BossRun } from '../engine/run';
import { SHIELDS } from '../logic/boss';

type Props = { game: Game<BossRun> };

/** Yours on the left, his on the right. */
function Score({ game }: Props) {
    const t = useTranslations('journey.street.boss');
    const { game: saved } = game.run;
    const cards = 4 - saved.round;
    return (
        <div
            data-written
            className={`${plate} absolute top-20 left-4 z-10 flex items-center gap-4 bg-[#fff4e6] px-3 py-2 text-[#351d2d]`}
        >
            <span
                role="img"
                aria-label={t('shields', { n: saved.shields })}
                className="flex gap-1"
            >
                {Array.from({ length: SHIELDS }, (_, i) => (
                    <Shield
                        key={`${i} ${i < saved.shields}`}
                        aria-hidden
                        strokeWidth={2.4}
                        className={`size-7 ${i < saved.shields ? 'fill-[#3f8f95]' : 'journey-pop fill-none opacity-35'}`}
                    />
                ))}
            </span>
            <span
                role="img"
                aria-label={t('cards', { n: cards })}
                className="flex gap-1"
            >
                {[0, 1, 2].map((i) => (
                    <span
                        key={i}
                        className={`h-8 w-5.5 rounded-sm border-2 border-[#351d2d] transition-all duration-700 ${i < cards ? 'bg-[#b8305a] shadow-[inset_0_0_0_2px_#fff4e6]' : 'scale-75 bg-[#351d2d] opacity-30'}`}
                    />
                ))}
            </span>
        </div>
    );
}

/** What is written on the boards. Sharp, whatever the ink does, and always on its board. */
function Signs({ game }: Props) {
    const t = useTranslations('journey.street.boss');
    const { street, run } = game;
    const { parts, said, answer } = reads(run.culprit);
    const all = useRef<(HTMLDivElement | null)[]>([]);
    const [now, setNow] = useState<{
        part?: number;
        down: number;
        hit: boolean;
    }>({ down: 0, hit: false });
    useFrames(() => {
        const { duel } = run;
        const next = {
            part: duel.part,
            down: SIGNS.filter((_, i) => duel.isDown(i)).length,
            hit: !!duel.hit,
        };
        if (
            next.part !== now.part ||
            next.down !== now.down ||
            next.hit !== now.hit
        )
            setNow(next);
        SIGNS.forEach((sign, i) => {
            const own = all.current[i];
            const at = own && street.project({ ...sign, z: sign.z + 0.05 });
            if (!own || !at) return;
            own.style.width = `${at.metre * 2.6}px`;
            own.style.height = `${at.metre * 1.1}px`;
            own.style.fontSize = `${Math.max(12, Math.min(22, at.metre * 0.215))}px`;
            own.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
        });
    });
    const { pulled } = run.game;
    return parts.map((part, i) => {
        const turned = now.hit && i === answer;
        return (
            <div
                key={part}
                ref={(own) => {
                    all.current[i] = own;
                }}
                lang="en"
                className={`pointer-events-none absolute top-0 left-0 z-[5] grid place-items-center px-1 text-center leading-[1.15] font-bold text-balance text-[#351d2d] transition-opacity duration-300 ${i < now.down && (!now.hit || turned) ? 'opacity-100' : 'opacity-0'}`}
            >
                <span
                    className={
                        now.part === i
                            ? 'rounded-sm bg-[#fbd452] box-decoration-clone px-1'
                            : pulled.includes(i)
                              ? 'opacity-55'
                              : ''
                    }
                >
                    {turned ? said.en : part}
                </span>
                {pulled.includes(i) && (
                    <span className="journey-pop absolute -bottom-3 rounded-sm border-2 border-[#351d2d] bg-[#e6d3df] px-2 text-sm">
                        {t('same')}
                    </span>
                )}
            </div>
        );
    });
}

/** Whose words he reads. After a mistake also what was really said, to compare. */
function Truth({ game }: Props) {
    const t = useTranslations('journey.street.boss');
    const { culprit, game: saved } = game.run;
    const meanings = useMeanings();
    return (
        <>
            <p
                data-written
                className={`${plate} absolute top-34 left-4 z-10 bg-[#fff4e6] px-3 py-2 text-[#351d2d]`}
            >
                {t('words', { name: NAMES[culprit] })}
            </p>
            {saved.pulled.length > 0 && (
                <section
                    data-written
                    aria-label={t('real')}
                    className={`${plate} animate-enter absolute inset-x-4 bottom-3 z-10 mx-auto max-w-7xl bg-[#fff4e6] px-4 py-2.5 leading-snug text-[#351d2d]`}
                >
                    <h3 className="mb-1 text-sm text-[#ba4374]">{t('real')}</h3>
                    <ol className="flex gap-4">
                        {STATEMENTS[culprit].map(({ en, vi }) => (
                            <li key={en} className="flex-1 text-[15px]">
                                <span lang="en">{en}</span>
                                {meanings && (
                                    <span
                                        lang="vi"
                                        className="block text-[13px] font-medium opacity-75"
                                    >
                                        {vi}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ol>
                </section>
            )}
        </>
    );
}

/** What the next card wants. It begins when you are ready. */
function Rules({ game }: Props) {
    const t = useTranslations('journey.street');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const { run, sound } = game;
    const { title, steps } = rulesOf(run.culprit)[run.game.round];
    return (
        <div className="absolute inset-0 z-30 grid place-items-center p-6">
            <section
                role="dialog"
                aria-label={title[locale]}
                data-written
                className={`${plate} animate-enter grid w-full max-w-xl gap-4 bg-[#fff4e6] p-7 text-[#351d2d]`}
            >
                <h2 className="text-3xl">{title[locale]}</h2>
                <ol className="grid gap-3 text-lg leading-snug font-semibold">
                    {steps.map((step, i) => (
                        <li key={step.en} className="flex gap-3">
                            <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                {i + 1}
                            </span>
                            {step[locale]}
                        </li>
                    ))}
                </ol>
                <button
                    type="button"
                    autoFocus
                    onClick={() => {
                        sound.effect('tap');
                        run.duel.go();
                    }}
                    className={`${button} justify-self-center bg-[#ba4374] px-8 text-xl text-white`}
                >
                    {t('boss.ready')}
                </button>
            </section>
        </div>
    );
}

/** One of the four things, near enough to read. */
function Proof({ id, run }: { id: ProofId; run: BossRun }) {
    const t = useTranslations('journey.street.boss');
    const { culprit } = run;
    if (id === 'paper') return <Paper who={culprit} culprit={culprit} />;
    if (id === 'note') return <Note culprit={culprit} />;
    return (
        <figure
            className={`w-60 overflow-hidden rounded-md border-4 ${id === 'camera' ? 'border-[#12302f] bg-[#12302f] text-[#c9fff0]' : 'border-[#351d2d] bg-[#cfe3f2] text-[#351d2d]'}`}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={
                    id === 'camera'
                        ? `/journey/cam-${culprit}.webp`
                        : '/journey/item-slippers.webp'
                }
                alt=""
                className={`w-full object-contain ${id === 'camera' ? '' : 'h-32 p-2'}`}
            />
            <figcaption className="px-2 pb-1 text-right font-bold" lang="en">
                {id === 'camera' ? '8:12' : t('shoes')}
            </figcaption>
        </figure>
    );
}

function Proofs({ game }: Props) {
    const { run, street } = game;
    const t = useTranslations('journey.street.boss');
    const [now, setNow] = useState({
        reads: run.duel.reads,
        shows: run.duel.shows,
        pushed: run.duel.pushed,
        holds: run.duel.holding,
    });
    useFrames(() => {
        const { reads, shows, pushed, holding: holds } = run.duel;
        if (
            reads !== now.reads ||
            shows !== now.shows ||
            pushed !== now.pushed ||
            holds !== now.holds
        )
            setNow({ reads, shows, pushed, holds });
    });
    const plays = run.duel.phase === 'play';
    return (
        <>
            {now.reads && plays && (
                <div
                    key={now.reads}
                    data-written
                    className="animate-enter absolute bottom-5 left-5 z-10 max-w-72"
                >
                    <Proof id={now.reads} run={run} />
                </div>
            )}
            {now.shows && (
                <div
                    key={`shows ${now.shows}`}
                    data-written
                    className="journey-pop absolute right-5 bottom-5 z-10 max-w-80 rounded-sm outline-4 outline-offset-2 outline-[#1f8a54]"
                >
                    <Paper who={now.shows} culprit={run.culprit} />
                </div>
            )}
            {!now.pushed && plays && (
                <Pin
                    street={street}
                    at={() => ({ x: run.duel.lamp, y: UP + 1.5, z: RAIL.z })}
                >
                    <span
                        className={`${plate} flex items-center gap-1.5 bg-[#fbd452] px-2 py-1.5 text-[15px]`}
                    >
                        <ArrowLeftRight aria-hidden className="size-4" />
                        {t('push')}
                    </span>
                </Pin>
            )}
        </>
    );
}

/** Three papers on the wall next to the door, all from the same paw. */
function DoorNotes({ game }: Props) {
    const { run } = game;
    const [near, setNear] = useState(false);
    useFrames(() => {
        const is =
            Math.hypot(run.you.x - AT_DOOR.x - 1, run.you.z - AT_DOOR.z) < 2.6;
        if (is !== near) setNear(is);
    });
    if (!near || run.game.stage !== 'door') return null;
    return (
        <div
            data-written
            lang="en"
            className="animate-enter absolute top-1/4 left-5 z-10 grid w-60 gap-3 font-bold text-[#351d2d]"
        >
            {[
                'PASSWORD, PLEASE!',
                'It is what the caller said.',
                'No rabbits.',
            ].map((text, i) => (
                <p
                    key={text}
                    className={`rounded-sm border-2 border-[#351d2d] bg-[#fffaf0] px-3 py-2 text-lg leading-tight shadow-[0_4px_0_#351d2d] ${['rotate-[-2deg]', 'translate-x-4 rotate-[1.5deg]', 'rotate-[-1deg]'][i]}`}
                >
                    {text}
                </p>
            ))}
        </div>
    );
}

/** From the bottom of the box: first its front, then what somebody drew on the back. */
function Ticket({ calm }: { calm: boolean }) {
    const t = useTranslations('journey.street.boss');
    const [back, setBack] = useState(calm);
    useEffect(() => {
        if (calm) return;
        const timer = setTimeout(() => setBack(true), 2600);
        return () => clearTimeout(timer);
    }, [calm]);
    return (
        <figure
            data-written
            className="journey-pop absolute top-24 left-1/2 z-10 w-72 -translate-x-1/2"
        >
            <div
                className={`relative transition-transform duration-700 transform-3d ${back ? 'rotate-y-180' : ''}`}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/journey/item-ticket.webp"
                    alt={t('ticket')}
                    className="w-full backface-hidden"
                />
                <div className="absolute inset-0 rotate-y-180 backface-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/journey/item-ticket.webp"
                        alt=""
                        className="w-full -scale-x-100 brightness-95 sepia-[0.25]"
                    />
                    {back && (
                        <svg
                            viewBox="0 0 100 70"
                            role="img"
                            aria-label={t('tree')}
                            className="absolute inset-0 size-full"
                        >
                            <path
                                pathLength="1"
                                className="journey-string"
                                fill="none"
                                stroke="#351d2d"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M50 56V36M50 46l-8-7M50 43l9-8M50 36c-17 5-26-12-10-16-2-14 23-16 23-2 16-1 14 21-2 19-4 2-7 0-11-1ZM42 57c5-2 11-2 16 0"
                            />
                        </svg>
                    )}
                </div>
            </div>
        </figure>
    );
}

/** The phase changes with the time too, without an event. */
function usePhase({ duel }: BossRun) {
    const [phase, setPhase] = useState(duel.phase);
    useFrames(() => {
        if (duel.phase !== phase) setPhase(duel.phase);
    });
    return phase;
}

/** Shields and cards, what you read, and the sentences. */
export function Hud({ game, covered, off }: HudProps<BossRun>) {
    const { street, run, sound } = game;
    const t = useTranslations('journey.street.boss');
    // All of it is read from the run again after every event.
    const [, again] = useState(0);
    useEffect(
        () =>
            street.listen((event) => {
                if (event.type === 'step' || event.type === 'near') return;
                again((n) => n + 1);
            }),
        [street],
    );
    const { asking, culprit, game: saved, finale } = run;
    const { stage, round } = saved;
    const question = asking && questionOf(culprit, asking);
    function say(pieces: readonly string[]) {
        if (!question) return;
        const result = run.answer(pieces);
        if (!result) return;
        const { right, help, game: now } = result;
        sound.effect(right ? 'right' : 'tap');
        if (right) {
            game.built(
                // What he did at that time is only the reason.
                question.full?.en.replace(/(8:12\.) .*/, '$1') ??
                    sentence(question, pieces),
                now.missed[question.id] ?? 0,
            );
            game.help(undefined);
        } else if (help) game.help(question.page);
        again((n) => n + 1);
    }
    const hides = covered || off;
    const phase = usePhase(run);
    const shut = phase === 'lost';
    const duel = stage === 'duel';
    const party = stage === 'party' && !['why', 'over'].includes(finale.now);
    return (
        <>
            {!hides && <DoorNotes game={game} />}
            {duel && !hides && <Score game={game} />}
            {duel && round === 1 && !shut && !hides && (
                <Signs key={saved.lost} game={game} />
            )}
            {duel && round === 1 && phase === 'play' && !hides && (
                <Truth game={game} />
            )}
            {duel && phase === 'rules' && !hides && <Rules game={game} />}
            {duel && !!run.duel.hit && round === 2 && !hides && (
                <Signs game={game} />
            )}
            {duel && round === 2 && !run.duel.hit && !hides && (
                <Proofs game={game} />
            )}
            {asking === 'clear' && !hides && (
                <div
                    data-written
                    className="absolute top-36 left-5 z-10 grid w-64 gap-3"
                >
                    <Note culprit={culprit} small />
                    <Paper who={BLAMED[culprit]} culprit={culprit} small />
                </div>
            )}
            {finale.now === 'ticket' && !hides && <Ticket calm={street.calm} />}
            {party && !hides && (
                <button
                    type="button"
                    data-written
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={finale.skip}
                    className={`${button} absolute right-4 bottom-4 z-10 bg-[#fff4e6] text-[15px] text-[#351d2d]`}
                >
                    {t('skip')}
                </button>
            )}
            {question && (
                <WordBar
                    key={question.id}
                    question={question}
                    covered={hides}
                    onPick={() => sound.effect('tap')}
                    onAsk={say}
                    limit={() => run.limit}
                />
            )}
        </>
    );
}
