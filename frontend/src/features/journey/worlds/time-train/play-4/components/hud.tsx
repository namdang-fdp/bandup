import { Bell, TriangleAlert } from 'lucide-react';
import { button, plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { useMeanings } from '../../../../street/hooks/use-meanings';
import {
    Asked,
    Next,
    Time,
    useKeys,
    useLang,
    useRun,
    Written,
} from '../../place/components/panels';
import { asks, PAGES, PARTS, SIGNS } from '../data/talk';
import type { TornRun } from '../engine/run';

type Props = { game: Game<TornRun> };
const PAPER =
    'rounded-sm border-[3px] border-[#351d2d] bg-[#fffaf0] text-[#351d2d] shadow-[0_6px_0_#351d2d]';

/** A page of his notebook, large. */
function Page({ game, n, covered }: Props & { n: number; covered: boolean }) {
    const lang = useLang();
    const vi = lang === 'vi';
    return (
        <section
            aria-label={vi ? `Trang ${n + 1}` : `Page ${n + 1}`}
            data-written
            className={`animate-enter absolute top-1/2 left-1/2 z-20 grid w-[min(40rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rotate-1 gap-4 p-8 ${PAPER}`}
        >
            <h2 className="text-xl text-[#ba4374]">
                {vi
                    ? `Sổ trực · trang ${n + 1}/4`
                    : `Duty notebook · page ${n + 1}/4`}
            </h2>
            <p lang="en" className="text-3xl leading-snug font-bold">
                {PAGES[n].en}
            </p>
            <Next on={!covered} onNext={() => game.run.close()}>
                {n < 3
                    ? vi
                        ? 'Đọc xong, tìm trang tiếp'
                        : 'On to the next page'
                    : vi
                      ? 'Đọc xong'
                      : 'I have read it'}
            </Next>
        </section>
    );
}

/** What he said and what he wrote, next to each other. */
function Compare({ game, covered }: Props & { covered: boolean }) {
    const lang = useLang();
    const vi = lang === 'vi';
    const meanings = useMeanings();
    const { run, sound } = game;
    const open = (run.game.missed.claim ?? 0) > 1;
    const tap = (index: number) => {
        const result = run.tap(index);
        if (result) sound.effect(result.right ? 'right' : 'tap');
    };
    useKeys(!covered, (code) => {
        const digit = /^(?:Digit|Numpad)([1-3])$/.exec(code);
        if (digit) tap(Number(digit[1]) - 1);
    });
    const page = PAGES[3];
    return (
        <section
            aria-label={vi ? 'So hai bên' : 'Compare'}
            data-written
            className="animate-enter absolute bottom-5 left-1/2 z-20 grid w-[min(62rem,calc(100%-2rem))] -translate-x-1/2 gap-3"
        >
            <p
                className={`${plate} justify-self-center bg-[#fbd452] px-4 py-2 text-lg text-[#351d2d]`}
            >
                {vi
                    ? 'Phần nào trong lời chú nói không khớp với trang sổ? Bấm số.'
                    : 'Which part of what he said does not fit the page? Press its number.'}
            </p>
            <div className="grid grid-cols-2 gap-4">
                <div className={`${PAPER} grid content-start gap-2 p-4`}>
                    <h3 className="text-base text-[#ba4374]">
                        {vi
                            ? 'Chú Quang nói về lúc trong hầm'
                            : 'Mr. Quang about the tunnel'}
                    </h3>
                    {PARTS.map(({ en, vi: meaning }, i) => (
                        <button
                            key={en}
                            type="button"
                            lang="en"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => tap(i)}
                            className={`${button} flex items-center gap-3 bg-white px-3 pt-2 pb-2 text-left text-xl`}
                        >
                            <span className="grid size-7 shrink-0 place-items-center rounded-md border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                {i + 1}
                            </span>
                            <span>
                                {en}
                                {open && meanings && (
                                    <span
                                        lang="vi"
                                        className="block text-base font-medium"
                                    >
                                        {meaning}
                                    </span>
                                )}
                            </span>
                        </button>
                    ))}
                </div>
                <div className={`${PAPER} p-4`}>
                    <h3 className="mb-2 text-base text-[#ba4374]">
                        {vi
                            ? 'Chú Quang viết trong sổ · trang 4'
                            : 'What he wrote · page 4'}
                    </h3>
                    <p lang="en" className="text-2xl leading-snug font-bold">
                        {page.en}
                    </p>
                    {open && meanings && (
                        <p className="mt-2 text-base">{page.vi}</p>
                    )}
                </div>
            </div>
        </section>
    );
}

/** In English, to be read before you get there. */
function Sign({ game, n }: Props & { n: number }) {
    const lang = useLang();
    const meanings = useMeanings();
    const { run } = game;
    const { en, vi, help } = SIGNS[n];
    const open = (run.game.missed[`sign${n}`] ?? 0) > 1;
    return (
        <section
            key={n}
            aria-label={lang === 'vi' ? 'Biển báo' : 'Sign'}
            data-written
            className={`${plate} animate-enter absolute bottom-6 left-1/2 z-10 grid w-[min(46rem,calc(100%-2rem))] -translate-x-1/2 gap-1.5 bg-[#ffd34f] px-6 py-4 text-center text-[#351d2d]`}
        >
            <p
                lang="en"
                className="flex items-center justify-center gap-3 text-2xl leading-snug font-bold"
            >
                <TriangleAlert className="size-8 shrink-0" />
                {en}
            </p>
            {open && meanings && <p className="text-lg">{vi}</p>}
            <p className="flex items-center justify-center gap-3 text-base font-semibold">
                {help[lang]}
                {n === 1 && (
                    <span
                        aria-label={
                            lang === 'vi'
                                ? `Chuông đã kêu ${run.rings} lần`
                                : `The bell has rung ${run.rings} times`
                        }
                        className="flex gap-1"
                    >
                        {Array.from({ length: run.rings }, (_, i) => (
                            <Bell key={i} className="size-6 fill-[#ba4374]" />
                        ))}
                    </span>
                )}
            </p>
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<TornRun>) {
    const { run } = game;
    const again = useRun(game as unknown as Game, () =>
        [
            run.reads,
            run.sign,
            run.rings,
            run.loose,
            run.compares,
            run.game.stage,
            run.game.pages,
            run.busy,
        ].join(),
    );
    const lang = useLang();
    const hides = covered || off;
    const { asking, reads, sign, compares } = run;
    const { stage, pages, missed } = run.game;
    const last = pages - 1;
    const searches = stage === 'pages' && pages > 0 && reads === undefined;
    return (
        <>
            {!hides && reads === undefined && <Time run={run} />}
            {!hides && searches && (
                <Written
                    title={{
                        en: `Page ${pages}: where is the next one?`,
                        vi: `Trang ${pages}: trang tiếp theo ở đâu?`,
                    }}
                    text={PAGES[last].en}
                    meaning={
                        (missed[`page${pages}`] ?? 0) > 1 || run.loose
                            ? PAGES[last].vi
                            : undefined
                    }
                />
            )}
            {!hides && asking.ask?.id === asks.opened.id && (
                <Written
                    title={{ en: 'Page 3', vi: 'Trang 3' }}
                    text={PAGES[2].en}
                    meaning={
                        (missed[asks.opened.id] ?? 0) > 1
                            ? PAGES[2].vi
                            : undefined
                    }
                >
                    <p className="mt-2 text-base font-semibold">
                        {lang === 'vi'
                            ? 'Tàu chạy lúc 5:00.'
                            : 'The train left at 5:00.'}
                    </p>
                </Written>
            )}
            {!hides && reads !== undefined && (
                <Page key={reads} game={game} n={reads} covered={hides} />
            )}
            {!hides && compares && <Compare game={game} covered={hides} />}
            {!hides && sign !== undefined && <Sign game={game} n={sign} />}
            <Asked
                game={game as unknown as Game}
                asking={asking}
                hides={hides}
                onDone={again}
            />
        </>
    );
}
