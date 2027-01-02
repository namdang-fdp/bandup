import {
    Camera,
    Clock,
    House,
    MapPin,
    Siren,
    Ticket,
    TrainFront,
} from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { useMeanings } from '../../../../street/hooks/use-meanings';
import {
    Asked,
    Next,
    Reasons,
    Time,
    useKeys,
    useLang,
    useRun,
} from '../../place/components/panels';
import { GATE_X } from '../data/map';
import {
    cards,
    DECK,
    GATES,
    LETTER,
    PAGE,
    PAPERS,
    tip,
    type CardId,
} from '../data/talk';
import type { BossRun } from '../engine/run';
import { rightCards, TICKETS } from '../logic/game';

type Props = { game: Game<BossRun> };
type Covered = Props & { covered: boolean };
const PAPER =
    'rounded-sm border-[3px] border-[#351d2d] bg-[#fffaf0] text-[#351d2d] shadow-[0_6px_0_#351d2d]';
const ICONS: Record<CardId, typeof House> = {
    home: House,
    left: TrainFront,
    arrived: MapPin,
    photo: Camera,
    hands: Clock,
};

/** His sand, next to what you read: no numbers. */
function Sand({ run }: { run: BossRun }) {
    const lang = useLang();
    const level = useRef<HTMLDivElement>(null);
    useFrames(() => {
        if (level.current)
            level.current.style.transform = `scaleY(${run.sand})`;
    });
    return (
        <div
            role="img"
            aria-label={
                lang === 'vi'
                    ? 'Cát dâng: đầy là hết giờ'
                    : 'The sand rises: when it is up, the time is over'
            }
            className="w-7 shrink-0 self-stretch overflow-hidden rounded-md border-[3px] border-[#351d2d] bg-[#fff0cf]"
        >
            <div
                ref={level}
                className="size-full origin-bottom bg-[#f0a92e]"
                style={{ transform: 'scaleY(0)' }}
            />
        </div>
    );
}
function Tickets({ n }: { n: number }) {
    const lang = useLang();
    return (
        <p
            aria-label={lang === 'vi' ? `Còn ${n} vé` : `${n} tickets left`}
            className={`${plate} flex gap-1.5 bg-[#fff4e6] px-2.5 py-1.5`}
        >
            {Array.from({ length: TICKETS }, (_, i) => (
                <Ticket
                    key={i}
                    className={`size-8 -rotate-12 ${i < n ? 'fill-[#fbd452] text-[#351d2d]' : 'text-[#351d2d]/25'}`}
                />
            ))}
        </p>
    );
}
/** Something to read, over the lower part of the picture, or above and next to the reasons. */
function Sheet({
    run,
    title,
    top,
    children,
}: {
    run: BossRun;
    title: string;
    top?: boolean;
    children: ReactNode;
}) {
    return (
        <section
            aria-label={title}
            data-written
            className={`animate-enter absolute z-20 flex gap-4 p-4 ${top ? 'top-20 right-88 left-40' : 'bottom-6 left-1/2 w-[min(54rem,calc(100%-2rem))] -translate-x-1/2'} ${PAPER}`}
        >
            {run.isTimed && <Sand run={run} />}
            <div className="grid flex-1 content-start gap-2">
                <h2 className="text-base text-[#ba4374]">{title}</h2>
                {children}
            </div>
        </section>
    );
}

function Rules({ game, covered }: Covered) {
    const lang = useLang();
    const vi = lang === 'vi';
    return (
        <Sheet run={game.run} title={vi ? 'Luật của Đồng Hồ Cát' : 'His rules'}>
            <p className="text-xl leading-snug font-bold">{tip[lang]}</p>
            <p className="text-lg leading-snug">
                {vi
                    ? 'Sai hoặc cát đầy: nó lật, Bu mất một vé. Cần thêm giờ? Mở menu (Esc), tắt “Tính giờ khi ghép câu”: cát chậm gấp ba.'
                    : 'A mistake, or the sand is up: he turns, and one ticket is gone. More time? Menu (Esc), switch off “Time limit for sentences”: the sand is three times as slow.'}
            </p>
            <Next on={!covered} onNext={() => game.run.next()}>
                {vi ? 'Bắt đầu' : 'Begin'}
            </Next>
        </Sheet>
    );
}

/** Read, and then do it. */
function Paper({ game }: Props) {
    const lang = useLang();
    const vi = lang === 'vi';
    const meanings = useMeanings();
    const { run } = game;
    const { step, missed } = run.game;
    const { en, vi: meaning } = PAPERS[step];
    const open = (missed[`paper${step}`] ?? 0) > 1 || run.phase === 'won';
    return (
        <Sheet
            run={run}
            title={
                vi
                    ? `Tờ ${step + 1}/4 · Vòng vàng là chỗ chọn được. Tới đúng chỗ rồi bấm E`
                    : `Paper ${step + 1}/4 · Golden rings mark the places. Go to the right one and press E`
            }
        >
            <p lang="en" className="text-2xl leading-snug font-bold">
                {en}
            </p>
            {open && meanings && (
                <p lang="vi" className="text-lg leading-snug">
                    {meaning}
                </p>
            )}
            {step === 0 && run.phase === 'read' && (
                <p className="flex items-center gap-2 text-lg font-semibold">
                    <Siren
                        className={`size-6 ${run.whistled ? 'fill-[#fbd452]' : 'opacity-40'}`}
                    />
                    {run.whistled
                        ? vi
                            ? 'Còi vừa thổi!'
                            : 'The whistle has blown!'
                        : vi
                          ? 'Còi chưa thổi...'
                          : 'No whistle yet...'}
                </p>
            )}
        </Sheet>
    );
}

/** The page alone at first, then over the five cards. */
function Study({ game, covered }: Covered) {
    const vi = useLang() === 'vi';
    return (
        <Sheet
            run={game.run}
            title={vi ? 'Nhật ký của Khoa' : "From Khoa's diary"}
        >
            <p lang="en" className="text-2xl leading-snug font-bold">
                {PAGE.en}
            </p>
            <Next on={!covered} onNext={() => game.run.next()}>
                {vi ? 'Đọc xong, xếp thứ tự' : 'I have read it'}
            </Next>
        </Sheet>
    );
}
function Order({ game, covered }: Covered) {
    const lang = useLang();
    const vi = lang === 'vi';
    const meanings = useMeanings();
    const { run, sound } = game;
    const { slots } = run;
    const won = run.phase === 'won';
    const full = !slots.includes(undefined);
    const open = won || (run.game.missed.order ?? 0) > 1;
    const keep = won || run.game.missed.order ? rightCards(slots) : [];
    const put = (i: number) => {
        if (run.place(DECK[i])) sound.effect('tap');
    };
    const back = (i: number) => {
        if (run.takeBack(i)) sound.effect('tap');
    };
    const check = () => {
        const result = run.check();
        if (result) sound.effect(result.right ? 'right' : 'tap');
    };
    useKeys(!covered && !won, (code) => {
        const digit = /^(?:Digit|Numpad)([1-5])$/.exec(code);
        if (digit) put(Number(digit[1]) - 1);
        if (code === 'Backspace') {
            const last = slots.findLastIndex((id, i) => id && !keep[i]);
            if (last >= 0) back(last);
        }
        if (code === 'Enter' || code === 'NumpadEnter') check();
    });
    return (
        <section
            aria-label={vi ? 'Xếp thứ tự' : 'Put them in order'}
            data-written
            className="animate-enter absolute bottom-4 left-1/2 z-20 grid w-[min(66rem,calc(100%-2rem))] -translate-x-1/2 gap-3"
        >
            <div className={`${PAPER} p-4`}>
                <p lang="en" className="text-lg leading-snug font-bold">
                    {PAGE.en}
                </p>
                {open && meanings && (
                    <p lang="vi" className="mt-2 text-base leading-snug">
                        {PAGE.vi}
                    </p>
                )}
            </div>
            <div className={`${plate} grid gap-2.5 bg-[#fff4e6] p-3.5`}>
                <p className="text-base font-semibold text-[#351d2d]">
                    {vi
                        ? 'Việc xảy ra TRƯỚC đặt trước. Số 1-5: đặt thẻ · Backspace: lấy lại · Enter: kiểm tra'
                        : 'The EARLIEST first. 1-5: put a card · Backspace: take it back · Enter: check'}
                </p>
                <ol className="grid grid-cols-5 gap-2.5">
                    {slots.map((id, i) => {
                        const Icon = id && ICONS[id];
                        return (
                            <li key={i}>
                                <button
                                    type="button"
                                    disabled={!id || won}
                                    onMouseDown={(event) =>
                                        event.preventDefault()
                                    }
                                    onClick={() => back(i)}
                                    className={`grid h-24 w-full content-center justify-items-center gap-1 rounded-md border-[3px] px-1.5 text-center text-base leading-tight font-bold text-[#351d2d] ${id ? (keep[i] ? 'border-[#1f7a4d] bg-[#c9f2d9]' : 'border-[#351d2d] bg-[#fbd452]') : 'border-dashed border-[#351d2d]/50'}`}
                                >
                                    {Icon ? (
                                        <>
                                            <Icon className="size-6" />
                                            <span lang="en">
                                                {cards[id].en}
                                            </span>
                                        </>
                                    ) : (
                                        <span className="text-2xl opacity-50">
                                            {i + 1}.
                                        </span>
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ol>
                {!won && !full && (
                    <ul className="grid grid-cols-5 gap-2.5">
                        {DECK.map((id, i) => {
                            const Icon = ICONS[id];
                            const used = slots.includes(id);
                            return (
                                <li key={id}>
                                    <button
                                        type="button"
                                        disabled={used}
                                        onMouseDown={(event) =>
                                            event.preventDefault()
                                        }
                                        onClick={() => put(i)}
                                        className={`${button} relative grid h-24 w-full content-center justify-items-center gap-1 bg-white px-1.5 text-center text-base leading-tight text-[#351d2d] disabled:opacity-25`}
                                    >
                                        <span className="absolute top-1 left-1 grid size-6 place-items-center rounded-md border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                            {i + 1}
                                        </span>
                                        <Icon className="size-6" />
                                        <span lang="en">{cards[id].en}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {!won && full && (
                    <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={check}
                        className={`${button} justify-self-center bg-[#ba4374] px-6 text-lg text-white`}
                    >
                        {vi ? 'Kiểm tra (Enter)' : 'Check (Enter)'}
                    </button>
                )}
            </div>
        </section>
    );
}

/** One word over each lane, always where the lane is. */
function Lanes({ game, lanes }: Props & { lanes: readonly string[] }) {
    const { run, street } = game;
    const all = useRef<(HTMLSpanElement | null)[]>([]);
    useFrames(() => {
        const x = GATE_X[run.game.step] + 1.6;
        lanes.forEach((_, i) => {
            const own = all.current[i];
            const at = own && street.project({ x, y: 0.3, z: (i - 1) * 2 });
            if (!own || !at) return;
            own.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
        });
    });
    return lanes.map((word, i) => (
        <span
            key={word}
            ref={(own) => {
                all.current[i] = own;
            }}
            lang="en"
            className={`${plate} pointer-events-none absolute top-0 left-0 z-10 bg-[#fbd452] px-3 py-1 text-2xl font-bold whitespace-nowrap text-[#351d2d]`}
        >
            {word}
        </span>
    ));
}
function Gate({ game }: Props) {
    const vi = useLang() === 'vi';
    const meanings = useMeanings();
    const { run } = game;
    const { step, missed } = run.game;
    const { en, vi: meaning } = GATES[step];
    return (
        <section
            key={step}
            aria-label={vi ? 'Câu thiếu chữ' : 'A sentence with a gap'}
            data-written
            className={`${plate} animate-enter absolute bottom-6 left-1/2 z-10 grid w-[min(46rem,calc(100%-2rem))] -translate-x-1/2 gap-1.5 bg-[#fff4e6] px-6 py-4 text-center text-[#351d2d]`}
        >
            <p lang="en" className="text-2xl leading-snug font-bold">
                {en[0]}{' '}
                <span className="mx-1 inline-block w-28 border-b-4 border-[#ba4374]" />{' '}
                {en[1]}
            </p>
            {(missed[`gate${step}`] ?? 0) > 1 && meanings && (
                <p lang="vi" className="text-lg">
                    {meaning}
                </p>
            )}
            <p className="text-base font-semibold">
                {vi
                    ? 'Chạy sang trái, qua làn có từ đúng. W / S để đổi làn. Cứ đọc kỹ, không mất vé.'
                    : 'Run left, through the lane with the right word. W / S to change lanes. No ticket is lost here.'}
            </p>
        </section>
    );
}

function Letter({ game, covered }: Covered) {
    const vi = useLang() === 'vi';
    const meanings = useMeanings();
    const { run } = game;
    const reads = run.phase === 'letter';
    const all = run.phase === 'won' && run.game.step === 2;
    return (
        <Sheet
            run={run}
            title={vi ? 'Lá thư trong bụng đồng hồ' : 'The letter in his belly'}
            top={!reads}
        >
            <div
                lang="en"
                className={`font-bold ${reads ? 'text-2xl leading-snug' : 'text-lg leading-snug'}`}
            >
                {LETTER.en.map((each) => (
                    <p key={each}>{each}</p>
                ))}
            </div>
            {all && meanings && (
                <p lang="vi" className="text-base leading-snug">
                    {LETTER.vi.join(' ')}
                </p>
            )}
            {reads && (
                <Next on={!covered} onNext={() => run.next()}>
                    {vi ? 'Đọc xong, trả lời' : 'I have read it'}
                </Next>
            )}
        </Sheet>
    );
}

export function Hud({ game, covered, off }: HudProps<BossRun>) {
    const { run } = game;
    const again = useRun(game as unknown as Game, () =>
        [
            run.phase,
            run.whistled,
            run.slots.join(),
            run.game.step,
            run.game.drill,
            run.lanes?.join(),
        ].join(),
    );
    const vi = useLang() === 'vi';
    const hides = covered || off;
    const { phase, drill, lanes, game: saved } = run;
    const { stage, tickets } = saved;
    if (hides) return null;
    const four = stage === 'four' && phase !== 'grab';
    const plays = ['one', 'two', 'four'].includes(stage) && phase !== 'grab';
    return (
        <>
            <Time run={run}>{plays && <Tickets n={tickets} />}</Time>
            {phase === 'rules' && <Rules game={game} covered={hides} />}
            {stage === 'one' && (phase === 'read' || phase === 'won') && (
                <Paper game={game} />
            )}
            {phase === 'study' && <Study game={game} covered={hides} />}
            {stage === 'two' && (phase === 'order' || phase === 'won') && (
                <Order game={game} covered={hides} />
            )}
            {lanes && <Lanes game={game} lanes={lanes} />}
            {(phase === 'run' || phase === 'back') && <Gate game={game} />}
            {four && ['letter', 'ask', 'won'].includes(phase) && (
                <Letter game={game} covered={hides} />
            )}
            {drill?.text && (
                <Sheet run={run} title={vi ? 'Khoa kể' : 'Khoa tells'} top>
                    <p lang="en" className="text-lg leading-snug font-bold">
                        {drill.text}
                    </p>
                </Sheet>
            )}
            {phase === 'turn' ? (
                <Reasons asking={run.asking} off={false} />
            ) : (
                <Asked
                    game={game as unknown as Game}
                    asking={run.asking}
                    hides={false}
                    onDone={again}
                />
            )}
        </>
    );
}
