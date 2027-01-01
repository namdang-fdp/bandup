import { Check, Eye, EyeOff, Images } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { useMeanings } from '../../../../street/hooks/use-meanings';
import {
    Asked,
    Next,
    Time,
    useLang,
    useRun,
} from '../../place/components/panels';
import { CAR_NAMES, carOf } from '../../place/map';
import { list, type Change } from '../data/talk';
import type { DifferencesRun } from '../engine/run';

type Props = { game: Game<DifferencesRun> };

/** How many things have changed in which carriage. */
const WHERE: readonly (readonly [2 | 3 | 4, readonly Change[]])[] = [
    [2, ['suitcase', 'window']],
    [3, ['picture']],
    [4, ['bread']],
];
function Places({ game }: Props) {
    const lang = useLang();
    const { found } = game.run.game;
    return (
        <ul
            className={`${plate} grid gap-1 bg-[#fff4e6] px-3 py-2 text-base text-[#351d2d]`}
        >
            {WHERE.map(([car, ids]) => (
                <li key={car} className="flex items-center gap-2">
                    <span className="w-20">{CAR_NAMES[car][lang]}</span>
                    {ids.map((id) => (
                        <span
                            key={id}
                            className={`grid size-6 place-items-center rounded border-2 border-[#351d2d] ${found.includes(id) ? 'bg-[#8fd0a8]' : 'bg-white'}`}
                        >
                            {found.includes(id) && <Check className="size-4" />}
                        </span>
                    ))}
                </li>
            ))}
        </ul>
    );
}
/** What he has just said, for those who did not hear it. */
function Round({ game }: Props) {
    const lang = useLang();
    const meanings = useMeanings();
    const { round } = game.run;
    if (!round) return null;
    return (
        <div
            key={round.line.en}
            className={`${plate} animate-enter w-72 bg-[#dbe4ff] px-3 py-2 leading-snug text-[#351d2d]`}
        >
            <p className="text-base text-[#2e3f73]">
                {lang === 'vi'
                    ? 'Chú Quang vừa nói'
                    : 'Mr. Quang has just said'}
            </p>
            <p lang="en" className="text-lg font-bold">
                “{round.line.en}”
            </p>
            {meanings && round.known && (
                <p className="text-base font-medium">{round.line.vi}</p>
            )}
        </div>
    );
}

/** A white edge: you look at the last round. */
function Old({ kitchen }: { kitchen: boolean }) {
    const vi = useLang() === 'vi';
    return (
        <figure className="pointer-events-none absolute inset-0 z-[8] border-[18px] border-b-[78px] border-white shadow-[inset_0_0_0_4px_#351d2d]">
            <div className="absolute inset-0 bg-[#ffb648]/18" />
            <figcaption className="absolute inset-x-0 -bottom-[60px] text-center text-2xl font-bold text-[#351d2d]">
                {kitchen
                    ? vi
                        ? 'Bu chưa chụp nhà bếp. Đọc giấy của chị Vy nhé'
                        : 'No photo of the kitchen. Read the list of Ms. Vy'
                    : vi
                      ? 'Ảnh vòng trước'
                      : 'The photo of the last round'}
            </figcaption>
        </figure>
    );
}

/** Q, held down. With the mouse or a finger this does the same. */
function Compare({ game, on }: Props & { on: boolean }) {
    const vi = useLang() === 'vi';
    const { run } = game;
    const key = useEffectEvent((event: KeyboardEvent, down: boolean) => {
        if (event.code !== 'KeyQ') return;
        if (down && (!on || event.ctrlKey || event.altKey || event.metaKey))
            return;
        run.compare(down);
    });
    useEffect(() => {
        const down = (event: KeyboardEvent) => key(event, true);
        const up = (event: KeyboardEvent) => key(event, false);
        const leave = () => run.compare(false);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', leave);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', leave);
            leave();
        };
    }, [run]);
    if (!on) return null;
    return (
        <button
            type="button"
            data-written
            onPointerDown={(event) => {
                event.preventDefault();
                run.compare(true);
            }}
            onPointerUp={() => run.compare(false)}
            onPointerLeave={() => run.compare(false)}
            className={`${button} absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2.5 bg-[#fbd452] px-4 text-lg text-[#351d2d]`}
        >
            <kbd className="grid size-8 place-items-center rounded-md border-2 border-[#351d2d] bg-white font-bold">
                Q
            </kbd>
            <Images className="size-5" />
            {vi ? 'Giữ để xem ảnh vòng trước' : 'Hold: the last round'}
        </button>
    );
}

/** He looks at you, or does not find you. */
function Eyes({ game }: Props) {
    const vi = useLang() === 'vi';
    const { run } = game;
    const [now, setNow] = useState({ seen: 0, hidden: false, mercy: 0 });
    useFrames(() => {
        const next = {
            seen: Math.round(run.seen * 20) / 20,
            hidden: run.hidden,
            mercy: Math.ceil(run.mercy),
        };
        if (
            next.seen !== now.seen ||
            next.hidden !== now.hidden ||
            next.mercy !== now.mercy
        )
            setNow(next);
    });
    if (now.hidden)
        return (
            <>
                <div className="pointer-events-none absolute inset-0 z-[7] shadow-[inset_0_0_140px_50px_#1d1030]" />
                <p
                    role="status"
                    data-written
                    className={`${plate} absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 bg-[#4b2f8c] px-4 py-2 text-lg text-[#fff4e6]`}
                >
                    <EyeOff className="size-6" />
                    {vi
                        ? 'Chú không thấy Bu. Đợi chú đi khỏi rồi bấm E'
                        : 'He does not see you. Wait until he has gone, then E'}
                </p>
            </>
        );
    if (now.seen > 0)
        return (
            <div
                role="status"
                data-written
                className="journey-pop absolute top-28 left-1/2 z-10 grid w-80 -translate-x-1/2 gap-1.5 rounded-lg border-[3px] border-[#fff4e6] bg-[#b8435a] px-4 py-2 text-[#fff4e6]"
            >
                <p className="flex items-center gap-2 text-xl">
                    <Eye className="size-7" />
                    {vi ? 'Chú Quang đang nhìn Bu!' : 'Mr. Quang looks at you!'}
                </p>
                <div className="h-3 overflow-hidden rounded bg-[#1d1030]">
                    <div
                        className="h-full bg-[#fbd452]"
                        style={{ width: `${now.seen * 100}%` }}
                    />
                </div>
            </div>
        );
    if (now.mercy > 0 && run.isOut)
        return (
            <p
                data-written
                className={`${plate} absolute right-4 bottom-4 z-10 bg-[#fff4e6] px-3 py-1.5 text-base text-[#351d2d]`}
            >
                {vi
                    ? `Chú để yên cho Bu: ${now.mercy} giây`
                    : `He leaves you alone: ${now.mercy} s`}
            </p>
        );
    return null;
}

function List({ game, covered }: Props & { covered: boolean }) {
    const lang = useLang();
    const meanings = useMeanings();
    const { run } = game;
    const { found, missed } = run.game;
    // After two wrong sentences too: then it is not the reading that is in the way.
    const open = found.includes('bread') || (missed.bread ?? 0) > 1;
    return (
        <section
            aria-label={list.title[lang]}
            data-written
            className="animate-enter absolute top-1/2 left-1/2 z-20 grid w-[min(38rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 -rotate-1 gap-4 rounded-sm border-[3px] border-[#351d2d] bg-[#fffaf0] p-8 text-[#351d2d] shadow-[0_8px_0_#351d2d]"
        >
            <h2 className="text-xl text-[#ba4374]">{list.title[lang]}</h2>
            <ul className="grid gap-3">
                {list.en.map((text, i) => (
                    <li key={text}>
                        <span lang="en" className="text-2xl font-bold">
                            {text}
                        </span>
                        {meanings && open && (
                            <span className="block text-lg">{list.vi[i]}</span>
                        )}
                    </li>
                ))}
            </ul>
            <Next on={!covered} onNext={() => run.close()}>
                {lang === 'vi' ? 'Đọc xong' : 'I have read it'}
            </Next>
        </section>
    );
}
/** In the kitchen it stays in sight. */
function Small() {
    const lang = useLang();
    return (
        <div
            className={`${plate} w-72 bg-[#fffaf0] px-3 py-2 leading-snug text-[#351d2d]`}
        >
            <p className="text-base text-[#ba4374]">{list.title[lang]}</p>
            {list.en.map((text) => (
                <p key={text} lang="en" className="text-base font-bold">
                    {text}
                </p>
            ))}
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<DifferencesRun>) {
    const { run } = game;
    const again = useRun(game as unknown as Game, () =>
        [
            run.old,
            run.reads,
            run.isOut,
            run.round?.line.en,
            run.round?.known,
            run.game.found.length,
            run.hidden,
            run.locker,
            carOf(run.you.x),
        ].join(),
    );
    const hides = covered || off;
    const { asking } = run;
    const { stage, read } = run.game;
    const searches = stage === 'compare' || stage === 'find';
    const kitchen = carOf(run.you.x) === 4;
    return (
        <>
            {!hides && run.old && <Old kitchen={kitchen && !run.asking.on} />}
            {!hides && !run.reads && (
                <Time run={run}>
                    {stage === 'find' && !asking.on && (
                        <>
                            <Places game={game} />
                            {kitchen && read ? (
                                <Small />
                            ) : (
                                <Round game={game} />
                            )}
                        </>
                    )}
                </Time>
            )}
            <Compare
                game={game}
                on={
                    !hides &&
                    searches &&
                    !asking.on &&
                    !run.reads &&
                    !run.hidden
                }
            />
            {!hides && !asking.on && !run.reads && <Eyes game={game} />}
            {!hides && run.reads && <List game={game} covered={hides} />}
            <Asked
                game={game as unknown as Game}
                asking={asking}
                hides={hides}
                onDone={again}
            />
        </>
    );
}
