import { ArrowLeft, Check, Timer } from 'lucide-react';
import { useState } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { useMeanings } from '../../../../street/hooks/use-meanings';
import {
    Asked,
    Next,
    Reasons,
    Time,
    useLang,
    useRun,
    Written,
} from '../../place/components/panels';
import { CHANCES, LINKS, moments } from '../data/talk';
import type { ChainRun } from '../engine/run';

type Props = { game: Game<ChainRun> };

/** The chain so far: the last thing on top, what was before it below. */
function Chain({ game }: Props) {
    const lang = useLang();
    const { links } = game.run.game;
    const known = [
        'stop' as const,
        ...LINKS.slice(0, links).map(({ cause }) => cause),
    ];
    return (
        <ol
            className={`${plate} grid w-64 gap-1 bg-[#fff4e6] px-3 py-2 text-base leading-snug text-[#351d2d]`}
        >
            {known.map((id, i) => (
                <li key={id} className="flex items-center gap-2">
                    {i ? (
                        <span className="text-[#ba4374]">
                            {lang === 'vi' ? 'vì' : 'because'}
                        </span>
                    ) : (
                        <Check className="size-4" />
                    )}
                    {moments[id][lang]}
                </li>
            ))}
            {links < LINKS.length && (
                <li className="flex items-center gap-2 font-bold">
                    <span className="text-[#ba4374]">
                        {lang === 'vi' ? 'vì' : 'because'}
                    </span>
                    ?
                </li>
            )}
        </ol>
    );
}

/** Seconds, and which link of the chain you try to stop. */
function Race({ game }: Props) {
    const vi = useLang() === 'vi';
    const { run } = game;
    const [now, setNow] = useState(() => run.race);
    useFrames(() => {
        const { race } = run;
        if (
            race?.chance !== now?.chance ||
            Math.ceil((race?.left ?? 0) * 10) !==
                Math.ceil((now?.left ?? 0) * 10)
        )
            setNow(race);
    });
    if (!now) return null;
    const at = CHANCES.indexOf(now.chance);
    return (
        <div
            data-written
            className={`${plate} absolute top-24 left-1/2 z-10 grid w-96 -translate-x-1/2 gap-2 bg-[#351d2d] px-4 py-2.5 text-[#fff4e6]`}
        >
            <p className="flex items-center gap-2 text-lg">
                <Timer className="size-6" />
                {now.timed
                    ? vi
                        ? `Còn ${Math.ceil(now.left)} giây`
                        : `${Math.ceil(now.left)} seconds left`
                    : vi
                      ? 'Không tính giờ'
                      : 'No time limit'}
                <span
                    aria-label={
                        vi ? `Cơ hội ${at + 1} trên 5` : `Chance ${at + 1} of 5`
                    }
                    className="ml-auto flex gap-1.5"
                >
                    {CHANCES.map((id, i) => (
                        <span
                            key={id}
                            className={`size-4 rounded-full border-2 border-[#fff4e6] ${i < at ? 'bg-[#b8435a]' : i === at ? 'bg-[#fbd452]' : ''}`}
                        />
                    ))}
                </span>
            </p>
            {now.timed && (
                <div className="h-3 overflow-hidden rounded bg-[#1d1030]">
                    <div
                        className={`h-full ${now.left < 6 ? 'bg-[#f2677f]' : 'bg-[#fbd452]'}`}
                        style={{ width: `${(now.left / now.of) * 100}%` }}
                    />
                </div>
            )}
        </div>
    );
}

/** What you see: then, or what your sentence would mean. */
function Caption({ game }: Props) {
    const lang = useLang();
    const vi = lang === 'vi';
    const { reel, game: kept } = game.run;
    if (!reel) return null;
    const { moment, kind, n, back } = reel;
    const late = kept.stage === 'race';
    const before = back
        ? vi
            ? 'Trước đó…'
            : 'Before that…'
        : kind === 'mad'
          ? vi
              ? n
                  ? 'Theo câu vừa ghép: rồi sau đó'
                  : 'Theo câu vừa ghép: trước tiên'
              : n
                ? 'As you said it: and then'
                : 'As you said it: first'
          : kind === 'past'
            ? vi
                ? 'Trước đó'
                : 'Before that'
            : late
              ? vi
                  ? 'Trễ mất rồi'
                  : 'Too late'
              : vi
                ? 'Chuyện đã biết'
                : 'What you know';
    return (
        <p
            key={`${moment} ${n} ${back}`}
            role="status"
            data-written
            className={`${plate} animate-enter absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 px-5 py-3 text-2xl ${kind === 'mad' || kind === 'frozen' ? 'bg-[#ffd9df]' : 'bg-[#fff4e6]'} text-[#351d2d]`}
        >
            {back && <ArrowLeft className="size-6" />}
            <span className="text-lg text-[#ba4374]">{before}</span>
            {!back && moments[moment][lang]}
        </p>
    );
}

function Paper({ game, covered }: Props & { covered: boolean }) {
    const lang = useLang();
    const meanings = useMeanings();
    const { run } = game;
    const link = LINKS[run.game.links];
    // After two wrong sentences it is not the reading that should stop you.
    const open = (run.game.missed[link.id] ?? 0) > 1;
    return (
        <section
            aria-label={link.title[lang]}
            data-written
            className="animate-enter absolute top-1/2 left-1/2 z-20 grid w-[min(38rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 -rotate-1 gap-4 rounded-sm border-[3px] border-[#351d2d] bg-[#fffaf0] p-8 text-[#351d2d] shadow-[0_8px_0_#351d2d]"
        >
            <h2 className="text-xl text-[#ba4374]">{link.title[lang]}</h2>
            <p lang="en" className="text-3xl leading-snug font-bold">
                {link.paper}
            </p>
            {open && meanings && <p className="text-lg">{link.meaning}</p>}
            <Next on={!covered} onNext={() => run.close()}>
                {lang === 'vi' ? 'Đọc xong, ghép câu' : 'I have read it'}
            </Next>
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<ChainRun>) {
    const { run } = game;
    const again = useRun(game as unknown as Game, () =>
        [
            run.reads,
            run.reel?.moment,
            run.reel?.back,
            run.reel?.n,
            run.party,
            run.ends,
            run.game.links,
            run.game.stage,
            run.stunned,
        ].join(),
    );
    const hides = covered || off;
    const { asking, reel, reads } = run;
    const { stage, links, missed } = run.game;
    const link = stage === 'trace' ? LINKS[links] : undefined;
    return (
        <>
            {!hides && !reads && (
                <Time run={run}>
                    {stage === 'trace' && !asking.ask && !reel && (
                        <Chain game={game} />
                    )}
                </Time>
            )}
            {!hides && asking.ask && link && !reel && (
                <Written
                    title={link.title}
                    text={link.paper}
                    meaning={
                        (missed[link.id] ?? 0) > 1 ? link.meaning : undefined
                    }
                />
            )}
            {!hides && stage === 'race' && !asking.on && !reel && (
                <Race game={game} />
            )}
            {!hides && <Caption game={game} />}
            {!hides && reads && <Paper game={game} covered={hides} />}
            {reel ? (
                <Reasons asking={asking} off={hides} />
            ) : (
                <Asked
                    game={game as unknown as Game}
                    asking={run.panel}
                    hides={hides}
                    onDone={again}
                />
            )}
        </>
    );
}
