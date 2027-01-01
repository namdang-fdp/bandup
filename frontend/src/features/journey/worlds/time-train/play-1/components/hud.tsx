import { Camera, Footprints, Rewind, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import {
    Asked,
    Time,
    useLang,
    useRun,
    Written,
} from '../../place/components/panels';
import { DARK } from '../../place/logic/time';
import { noises, photos, PHOTOS, told, type PhotoId } from '../data/talk';
import type { TunnelRun } from '../engine/run';
import { FLASHES, MOMENTS } from '../logic/game';

type Props = { game: Game<TunnelRun> };

/** The eighteen seconds as a line: where you are in them, and what was heard. */
function Seconds({ game }: Props) {
    const lang = useLang();
    const { run } = game;
    const [now, setNow] = useState({ at: 0, heard: 0, steps: false });
    useFrames(() => {
        const next = {
            at: Math.floor((run.dark ?? 0) * 10) / 10,
            heard: run.heardNow.size,
            steps: (run.steps ?? 99) < 7,
        };
        if (
            next.at !== now.at ||
            next.heard !== now.heard ||
            next.steps !== now.steps
        )
            setNow(next);
    });
    return (
        <div
            data-written
            className="absolute bottom-5 left-1/2 z-10 grid w-[min(44rem,calc(100%-2rem))] -translate-x-1/2 gap-3 text-[#fff4e6]"
        >
            {now.steps && run.game.stage === 'photos' && (
                <p className="journey-pop flex items-center gap-2 justify-self-center rounded-lg border-2 border-[#fff4e6] bg-[#b8435a] px-4 py-1.5 text-lg">
                    <Footprints className="size-6" />
                    {lang === 'vi'
                        ? 'Tiếng bước chân! Nép vào sát ghế'
                        : 'Footsteps! Out of the aisle'}
                </p>
            )}
            <div className="relative h-11 rounded-lg border-[3px] border-[#fff4e6] bg-[#1d1030]">
                <div
                    className="absolute inset-y-0 left-0 rounded-l bg-[#5b4a9c]"
                    style={{ width: `${(now.at / DARK) * 100}%` }}
                />
                {PHOTOS.map((id) => {
                    const on = run.heardNow.has(id);
                    // You know them from the first tunnel.
                    const known = run.game.stage === 'photos';
                    return (
                        <span
                            key={id}
                            className={`absolute top-1/2 -translate-y-1/2 rounded-md px-2 py-0.5 text-base whitespace-nowrap ${on ? 'journey-pop bg-[#fbd452] text-[#351d2d]' : known ? 'bg-[#fff4e6]/25' : 'opacity-0'}`}
                            style={{
                                left: `${(MOMENTS[id].at / DARK) * 100}%`,
                            }}
                        >
                            {on || known ? noises[id][lang] : ''}
                        </span>
                    );
                })}
            </div>
        </div>
    );
}

/** How often you can flash, what you have, and the words that tell where to go. */
function Film({ game }: Props) {
    const lang = useLang();
    const { run } = game;
    const { photos: have, failed } = run.game;
    const next = PHOTOS.find((id) => !have.includes(id));
    return (
        <>
            <div className="flex gap-2">
                <p
                    aria-label={
                        lang === 'vi'
                            ? `Còn ${run.flashes} lần chớp`
                            : `${run.flashes} flashes left`
                    }
                    className={`${plate} flex gap-0.5 bg-[#fff4e6] px-2 py-1.5 text-[#351d2d]`}
                >
                    {Array.from({ length: FLASHES }, (_, i) => (
                        <Zap
                            key={i}
                            className={`size-6 ${i < run.flashes ? 'fill-[#fbd452]' : 'opacity-25'}`}
                        />
                    ))}
                </p>
                <p
                    className={`${plate} flex gap-1 bg-[#fff4e6] px-2 py-1.5 text-[#351d2d]`}
                >
                    {PHOTOS.map((id) => (
                        <Camera
                            key={id}
                            className={`size-6 ${have.includes(id) ? 'fill-[#8fd0a8]' : 'opacity-25'}`}
                        />
                    ))}
                </p>
            </div>
            {next && (
                <Written
                    title={photos[next].want}
                    text={`“${told[photos[next].from].en}”`}
                    meaning={failed ? told[photos[next].from].vi : undefined}
                />
            )}
        </>
    );
}

/** A white edge and what is in it: the flash stands still for a moment. */
function Photo({ id }: { id: PhotoId }) {
    const lang = useLang();
    return (
        <figure
            key={id}
            className="pointer-events-none absolute inset-0 z-[8] border-[22px] border-b-[92px] border-white shadow-[inset_0_0_0_4px_#351d2d]"
        >
            <div className="journey-blink absolute inset-0 bg-white" />
            <figcaption className="absolute inset-x-0 -bottom-[74px] text-center text-2xl font-bold text-[#351d2d]">
                {photos[id].shows[lang]}
            </figcaption>
        </figure>
    );
}

/** The picture of the time that runs back. */
export function Backwards() {
    const lang = useLang();
    return (
        <div className="pointer-events-none absolute inset-0 z-[8] grid place-items-center bg-[repeating-linear-gradient(0deg,#c9a8ff22_0_3px,transparent_3px_9px)]">
            <p
                role="status"
                className="flex items-center gap-4 rounded-2xl border-4 border-[#fff4e6] bg-[#4b2f8c]/85 px-8 py-4 text-4xl text-[#fff4e6] motion-safe:animate-pulse"
            >
                <Rewind className="size-12 fill-current" />
                {lang === 'vi' ? 'Tua ngược' : 'Back in time'}
            </p>
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<TunnelRun>) {
    const { run } = game;
    const again = useRun(game as unknown as Game, () =>
        [
            run.shown?.kind === 'review' ? run.shown.n : run.shown?.kind,
            run.dark === undefined,
            run.backwards,
            run.flashes,
            run.game.photos.length,
        ].join(),
    );
    const hides = covered || off;
    const { shown, asking, dark } = run;
    const shoots = run.game.stage === 'photos';
    useEffect(() => {
        if (shown?.kind === 'photo') game.tell(undefined);
    }, [game, shown]);
    return (
        <>
            {!hides && run.backwards && <Backwards />}
            {!hides && shown?.kind === 'photo' && <Photo id={shown.id} />}
            {!hides && shown?.kind === 'review' && shown.n > 0 && (
                <Photo id="hand" />
            )}
            {!hides && (
                <Time run={run}>
                    {shoots && !shown && !run.backwards && <Film game={game} />}
                </Time>
            )}
            {!hides && dark !== undefined && !shown && <Seconds game={game} />}
            <Asked
                game={game as unknown as Game}
                asking={asking}
                hides={hides}
                onDone={again}
            />
        </>
    );
}
