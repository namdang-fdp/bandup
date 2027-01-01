import { CornerDownLeft } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { portrait } from '../../../data/cast';
import type { Exercise } from '../../../data/lesson';
import type { HudProps } from '../../../street/chapter';
import { Pin } from '../../../street/components/pin';
import { useFrames } from '../../../street/hooks/use-frames';
import { useMeanings } from '../../../street/hooks/use-meanings';
import { t } from '../kit/ask';
import {
    DeskPanels,
    keepFocus,
    Sheet,
    useKey,
    useRun,
    useWords,
} from '../kit/hud';
import { ClueList, ResultCard } from '../kit/result';
import {
    asks,
    order,
    pairs,
    promise,
    said,
    sheets,
    swaps,
    type Pair,
} from './data';
import { LANES } from './map';
import type { BossRun } from './run';
import { wordZ } from './scene';
import { SHIELDS } from './state';

type Props = { run: BossRun };

/** A pot lid, as good as any shield. */
const Lid = ({ on }: { on: boolean }) => (
    <svg
        aria-hidden
        viewBox="0 0 40 40"
        className={`size-9 ${on ? '' : 'journey-pop opacity-25 grayscale'}`}
    >
        <circle
            cx={20}
            cy={20}
            r={17}
            fill="#dcd8e6"
            stroke="#351d2d"
            strokeWidth={3}
        />
        <circle
            cx={20}
            cy={20}
            r={11}
            fill="none"
            stroke="#9a90b4"
            strokeWidth={2}
        />
        <circle
            cx={20}
            cy={20}
            r={5}
            fill="#d9534f"
            stroke="#351d2d"
            strokeWidth={2.5}
        />
    </svg>
);

/** Yours on the left. Its face, and how many rounds it has lost, on the right. */
function Score({ run }: Props) {
    const words = useWords();
    const { shields, round } = run.game;
    return (
        <>
            <p
                data-written
                className={`${plate} absolute top-20 left-4 z-10 flex items-center gap-1 bg-[#fff4e6] px-3 py-2 text-[#351d2d]`}
            >
                <span className="sr-only">
                    {words(t(`${shields} shields`, `${shields} khiên`))}
                </span>
                {Array.from({ length: SHIELDS }, (_, i) => (
                    <Lid key={`${i} ${i < shields}`} on={i < shields} />
                ))}
            </p>
            <div
                data-written
                className={`${plate} absolute top-20 right-4 z-10 flex items-center gap-3 bg-[#fff4e6] py-1.5 pr-3 pl-1.5 text-base text-[#351d2d]`}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    key={run.mood}
                    src={portrait('reword', run.mood)}
                    alt=""
                    className="journey-pop h-16 w-20 rounded-md object-contain"
                />
                <span className="grid gap-1.5">
                    Reword
                    <span className="flex gap-1">
                        {[1, 2, 3, 4].map((i) => (
                            <span
                                key={i}
                                className={`size-4 rounded-full border-2 border-[#351d2d] ${i < round ? 'bg-[#6fbf8f]' : i === round ? 'bg-[#fbd452]' : 'bg-transparent'}`}
                            />
                        ))}
                    </span>
                </span>
            </div>
        </>
    );
}

/** A bar that gets shorter. */
function Left({ part }: { part: () => number | undefined }) {
    const line = useRef<HTMLDivElement>(null);
    useFrames(() => {
        if (!line.current) return;
        const now = part();
        line.current.style.visibility =
            now === undefined ? 'hidden' : 'visible';
        line.current.style.width = `${(now ?? 0) * 100}%`;
        line.current.style.background =
            (now ?? 1) < 0.3 ? '#e0312f' : '#fbd452';
    });
    return <div ref={line} className="h-2.5" />;
}

const Top = ({ label, children }: { label: string; children: ReactNode }) => (
    <section
        data-written
        aria-label={label}
        className={`${plate} animate-enter absolute top-24 left-1/2 z-10 w-[min(44rem,calc(100%-27rem))] -translate-x-1/2 overflow-hidden bg-[#fffaf0] text-center text-[#351d2d]`}
    >
        {children}
    </section>
);

function PairCard({ pair, run }: Props & { pair: Pair }) {
    const words = useWords();
    return (
        <>
            <Top label={words(t('Two sentences', 'Hai câu'))}>
                <div className="grid gap-1.5 px-5 pt-3 pb-3 text-2xl leading-snug">
                    <p lang="en">{pair.one.en}</p>
                    <p className="text-3xl leading-none text-[#ba4374]">
                        ? = ?
                    </p>
                    <p lang="en">{pair.two.en}</p>
                </div>
                <Left part={() => run.pairLeft} />
            </Top>
            <p
                data-written
                className={`${plate} absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-5 bg-[#fff4e6] px-5 py-3 text-xl text-[#351d2d]`}
            >
                <span>{words(t('A: the same =', 'A: cùng ý ='))}</span>
                <span className="rounded-md bg-[#fbd452] px-3 py-1.5">
                    {words(t('E: I am sure', 'E: chốt'))}
                </span>
                <span>{words(t('D: different ≠', 'D: khác ý ≠'))}</span>
            </p>
        </>
    );
}

function SwapCard({ game, run }: Props & { game: HudProps<BossRun>['game'] }) {
    const words = useWords();
    const { label, boxes } = run.swap!;
    return (
        <>
            <Top label={words(t('The label', 'Cái nhãn'))}>
                <p lang="en" className="px-5 py-4 text-2xl leading-snug">
                    {label[0]}
                    <span className="rounded-md bg-[#fbd452] box-decoration-clone px-1.5">
                        {label[1]}
                    </span>
                    {label[2]}
                </p>
                <Left
                    part={() =>
                        run.trio === undefined ? undefined : 1 - run.trio
                    }
                />
            </Top>
            {boxes.map((box, i) => (
                <Pin
                    key={box}
                    written
                    street={game.street}
                    at={() =>
                        run.trio !== undefined && {
                            x: LANES[i as 0],
                            y: 1,
                            z: wordZ(run.trio),
                        }
                    }
                >
                    <span
                        lang="en"
                        className={`${plate} block max-w-64 bg-[#cfe3f2] px-3 py-2 text-center text-xl leading-tight`}
                    >
                        {box}
                    </span>
                </Pin>
            ))}
            <p
                data-written
                className={`${plate} absolute bottom-4 left-1/2 z-10 -translate-x-1/2 bg-[#fff4e6] px-5 py-3 text-lg text-[#351d2d]`}
            >
                {words(
                    t(
                        'A, D: be on the belt of the box that means the same',
                        'A, D: đứng ở băng có thùng cùng nghĩa',
                    ),
                )}
            </p>
        </>
    );
}

/** The whole order. It stays while you look for the label that keeps it. */
function Order({ run }: Props) {
    const words = useWords();
    const { read } = run.game;
    return (
        <section
            data-written
            aria-label={words(
                t('The order of the school', 'Đơn hàng của trường'),
            )}
            className={`${plate} absolute left-1/2 z-10 -translate-x-1/2 bg-[#cfe3f2] text-[#351d2d] ${read ? 'top-24 w-[min(52rem,calc(100%-26rem))] px-4 py-2.5' : 'animate-enter top-40 w-[min(60rem,calc(100%-3rem))] px-7 py-6'}`}
        >
            <h3
                className={`text-[#2c529c] ${read ? 'text-base' : 'mb-2 text-lg'}`}
            >
                {words(t('The order of the school', 'Đơn hàng của trường'))}
            </h3>
            <p
                lang="en"
                className={
                    read ? 'text-base leading-snug' : 'text-2xl leading-normal'
                }
            >
                {order.en}
            </p>
            {!read && (
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={run.fly}
                    className={`${button} mx-auto mt-5 flex items-center gap-2 bg-[#ba4374] px-6 text-xl text-white`}
                >
                    {words(t('I have read it', 'Mình đọc xong rồi'))}
                    <CornerDownLeft aria-hidden className="size-5" />
                    <span className="text-sm opacity-85">Enter</span>
                </button>
            )}
        </section>
    );
}
function Label({ run }: Props) {
    const words = useWords();
    const sheet = sheets.find(({ id }) => id === run.reading);
    const burnt = sheets.find(({ id }) => id === run.burns?.id);
    const shown = burnt ?? sheet;
    if (!shown)
        return (
            <p
                data-written
                className={`${plate} absolute bottom-4 left-1/2 z-10 -translate-x-1/2 bg-[#fff4e6] px-5 py-3 text-lg text-[#351d2d]`}
            >
                {words(
                    t(
                        'Walk to a label to read it',
                        'Đi tới gần một tờ nhãn để đọc',
                    ),
                )}
            </p>
        );
    // What is not in the order glows once it burns
    const parts = burnt
        ? shown.en.split(new RegExp(`(${shown.bad.join('|')})`))
        : [shown.en];
    return (
        <section
            key={shown.id}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-10 w-[min(60rem,calc(100%-2rem))] -translate-x-1/2 px-5 py-3.5 text-[#351d2d] ${burnt ? 'bg-[#f3c9a8]' : 'bg-[#fffaf0]'}`}
        >
            <h3 className="mb-1 text-base text-[#ba4374]">
                {words(
                    burnt
                        ? t('It burns!', 'Nó cháy rồi!')
                        : run.held === shown.id
                          ? t('You are holding', 'Bạn đang cầm')
                          : t('This label says', 'Tờ nhãn này ghi'),
                )}
            </h3>
            <p lang="en" className="text-xl leading-snug">
                {parts.map((part) =>
                    shown.bad.includes(part) && burnt ? (
                        <span
                            key={part}
                            className="rounded-sm bg-[#e0312f] px-1 text-white"
                        >
                            {part}
                        </span>
                    ) : (
                        part
                    ),
                )}
            </p>
        </section>
    );
}

const offers = (task: Exercise): readonly string[] =>
    task.type === 'gap'
        ? task.chips
        : task.type === 'choice' || task.type === 'match'
          ? task.options
          : [];

/** One question of a lesson, with the number keys or the mouse. */
function Drill({ task, run }: Props & { task: Exercise }) {
    const locale = useLocale();
    const words = useWords();
    const meanings = useMeanings();
    /** Steps to put in order are laid out the other way round. */
    const [steps] = useState(() =>
        task.type === 'tiles'
            ? task.answer.map((_, i, all) => all[(i * 3 + 2) % all.length])
            : undefined,
    );
    const list = steps ?? offers(task);
    const [picked, setPicked] = useState<readonly string[]>([]);
    function pick(text?: string) {
        if (!text || picked.includes(text)) return;
        if (!steps) return run.drill([text]);
        const now = [...picked, text];
        if (now.length < steps.length) return setPicked(now);
        setPicked([]);
        run.drill(now);
    }
    useKey(true, (code) => {
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (digit) pick(list[Number(digit[1]) - 1]);
        if (code === 'Backspace') setPicked(picked.slice(0, -1));
    });
    const prompt =
        task.type === 'match'
            ? { en: task.start, vi: task.ask?.vi ?? '' }
            : 'prompt' in task && task.prompt && 'vi' in task.prompt
              ? task.prompt
              : t('', '');
    return (
        <section
            data-written
            aria-label={words(t('Practice', 'Luyện lại'))}
            className={`${plate} animate-enter absolute top-1/2 right-6 z-20 grid w-[min(38rem,50%)] -translate-y-1/2 gap-3.5 bg-[#fff4e6] p-6 text-[#351d2d]`}
        >
            <h2 className="text-xl text-[#ba4374]">
                {words(
                    t(
                        `Three questions, and you are out · ${(run.game.packed ?? 0) + 1}/3`,
                        `Ba câu là ra khỏi hộp · ${(run.game.packed ?? 0) + 1}/3`,
                    ),
                )}
            </h2>
            {task.type === 'gap' && task.quote && (
                <p lang="en" className="text-lg leading-snug">
                    “{task.quote}”
                </p>
            )}
            <p lang="en" className="text-2xl leading-snug">
                {prompt.en}
                {meanings && locale !== 'en' && (
                    <span lang="vi" className="mt-1 block text-lg font-medium">
                        {prompt.vi}
                    </span>
                )}
            </p>
            <div className="grid gap-2.5">
                {list.map((text, i) => {
                    const at = picked.indexOf(text);
                    return (
                        <button
                            key={text}
                            type="button"
                            lang="en"
                            onMouseDown={keepFocus}
                            onClick={() => pick(text)}
                            className={`${button} flex items-baseline gap-3 pt-2.5 pb-2.5 text-left text-lg leading-snug ${at >= 0 ? 'bg-[#f2a3c0]' : 'bg-white'}`}
                        >
                            <span className="text-sm opacity-60">{i + 1}</span>
                            <span className="flex-1">{text}</span>
                            {at >= 0 && (
                                <span className="grid size-7 place-items-center rounded-full bg-[#351d2d] text-base text-white">
                                    {at + 1}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

/** The seventh piece: a wheel with teeth on its front, and a tower on its back. */
function Ticket({ calm }: { calm: boolean }) {
    const words = useWords();
    const [back, setBack] = useState(calm);
    useEffect(() => {
        if (calm) return;
        const timer = setTimeout(() => setBack(true), 4200);
        return () => clearTimeout(timer);
    }, [calm]);
    const paper =
        'M6 8L14 4L24 9L150 6L158 14L154 26L160 38L154 52L159 64L152 90L140 96L20 93L8 96L10 78L5 62L11 48L4 30Z';
    return (
        <figure
            data-written
            className="journey-pop absolute top-24 left-8 z-10 w-80 text-center"
        >
            <svg
                viewBox="0 0 164 100"
                role="img"
                aria-label={words(
                    back
                        ? t(
                              'A radio tower on a hill',
                              'Một cột phát sóng trên đồi',
                          )
                        : t('A piece of a ticket', 'Một mảnh vé'),
                )}
                className="w-full drop-shadow-lg"
            >
                <path
                    d={paper}
                    fill={back ? '#ecd49c' : '#f6e3b8'}
                    stroke="#351d2d"
                    strokeWidth={3}
                    strokeLinejoin="round"
                />
                {back ? (
                    <g
                        fill="none"
                        stroke="#351d2d"
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path
                            pathLength="1"
                            className="journey-string"
                            d="M30 82C55 62 110 62 136 82M82 67V30M82 30L70 67M82 30L94 67M74 54H90M78 42H86"
                        />
                        <path
                            pathLength="1"
                            className="journey-string"
                            stroke="#ba4374"
                            d="M72 32C66 27 66 19 72 14M64 37C55 29 55 16 64 9M92 32C98 27 98 19 92 14M100 37C109 29 109 16 100 9"
                        />
                    </g>
                ) : (
                    <g fill="none" stroke="#8a5a3c" strokeWidth={4}>
                        <circle cx={82} cy={50} r={20} />
                        <circle cx={82} cy={50} r={6} />
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                            <path
                                key={i}
                                strokeWidth={7}
                                d="M82 28V21"
                                transform={`rotate(${i * 45} 82 50)`}
                            />
                        ))}
                    </g>
                )}
            </svg>
            <figcaption
                className={`${plate} mx-auto mt-2 w-fit bg-[#fff4e6] px-3 py-2 text-base text-[#351d2d]`}
            >
                {words(
                    back
                        ? t(
                              'On its back: a radio tower',
                              'Mặt sau: một cột phát sóng',
                          )
                        : t(
                              'The seventh piece of the ticket',
                              'Mảnh vé thứ bảy',
                          ),
                )}
            </figcaption>
        </figure>
    );
}

export function Hud({ game, covered, off }: HudProps<BossRun>) {
    const { run, street } = game;
    useRun(
        game,
        () =>
            `${run.reading} ${run.mood} ${run.ending} ${!!run.burns} ${!!run.swap}`,
    );
    const hides = covered || off;
    const words = useWords();
    const { desk, pair, swap, drillTask, ending } = run;
    const { round, n, read, packed, stage } = run.game;
    const free =
        !hides && !desk.reads && stage === 'fight' && packed === undefined;
    const reads = free && round === 4 && !read;
    useKey(reads, (code) => {
        if (code === 'Enter' || code === 'NumpadEnter') run.fly();
    });
    return (
        <>
            {!hides && stage === 'fight' && !desk.brief && <Score run={run} />}
            {free && pair && <PairCard key={n} pair={pair} run={run} />}
            {free && swap && <SwapCard key={n} game={game} run={run} />}
            {free && round === 3 && desk.ask && (
                <Sheet
                    head={t('Reword reads', 'Máy đọc')}
                    en={asks[n].says.en}
                />
            )}
            {free && round === 4 && n === 0 && <Order run={run} />}
            {free && round === 4 && n === 0 && read && <Label run={run} />}
            {!hides && stage === 'fight' && drillTask && (
                <Drill key={drillTask.id} task={drillTask} run={run} />
            )}
            {!hides && (ending === 'ticket' || ending === 'radio') && (
                <Ticket calm={street.calm} />
            )}
            {!hides && ending === 'radio' && (
                <p
                    data-written
                    className={`${plate} animate-enter absolute bottom-6 left-1/2 z-10 -translate-x-1/2 bg-[#fff4e6] px-5 py-3 text-xl text-[#351d2d]`}
                >
                    {words(
                        t(
                            "Bolt's old radio turns itself on!",
                            'Cái radio cũ của Bolt tự bật!',
                        ),
                    )}
                </p>
            )}
            <DeskPanels game={game} hides={hides} />
        </>
    );
}

export function Clues({ run }: Props) {
    const { round, n, stage } = run.game;
    const won = (at: number, i: number) =>
        stage !== 'fight' || round > at || (round === at && i < n);
    return (
        <ClueList
            clues={[
                ...pairs
                    .filter((_, i) => won(1, i))
                    .map(({ one, two, same }) => ({
                        head: same
                            ? t('The same idea', 'Cùng ý')
                            : t('A different idea', 'Khác ý'),
                        en: `${one.en} ${same ? '=' : '≠'} ${two.en}`,
                        vi: `${one.vi} ${same ? '=' : '≠'} ${two.vi}`,
                    })),
                ...swaps
                    .filter((_, i) => won(2, i))
                    .map(({ label, boxes, answer, vi }) => ({
                        head: t('Words for words', 'Từ thay từ'),
                        en: `${label[1]} = ${boxes[answer]}`,
                        vi,
                    })),
                ...asks
                    .filter((_, i) => won(3, i))
                    .map(({ item, answer, meaning }) => ({
                        head: item,
                        en: `${answer.join(' ').replace(/^./, (c) => c.toUpperCase())}.`,
                        vi: meaning,
                    })),
                ...(round === 4
                    ? [
                          {
                              head: t(
                                  'The order of the school',
                                  'Đơn hàng của trường',
                              ),
                              en: order.en,
                              vi: n || stage !== 'fight' ? order.vi : undefined,
                          },
                      ]
                    : []),
            ]}
        />
    );
}

export const Ending = ({ run, onAgain }: Props & { onAgain: () => void }) => (
    <ResultCard
        title={t('The truck leaves at six!', 'Sáu giờ, xe tải lên đường!')}
        known={[
            t(
                'Two hundred labels say the right thing, each in its own words.',
                'Hai trăm cái nhãn đúng ý, mỗi cái một lời.',
            ),
            t(
                'Reword only wanted to be read. Now it writes all the labels.',
                'Máy Đổi Lời chỉ muốn được đọc. Giờ nó viết mọi cái nhãn.',
            ),
        ]}
        open={t(
            'Who is the traveller that leaves pieces of the ticket everywhere?',
            'Người khách để lại mảnh vé khắp nơi là ai?',
        )}
        next={{
            title: t('The old radio said', 'Cái radio cũ vừa nói'),
            text: said.radio,
        }}
        face={{ who: 'reword', pose: 'happy' }}
        asks={[...asks, promise]}
        missed={run.game.missed}
        time={run.game.time}
        onAgain={onAgain}
    />
);
