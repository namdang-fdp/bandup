import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../street/chapter';
import { useFrames } from '../../../street/hooks/use-frames';
import { NAMES, portrait } from '../../../data/cast';
import { t } from '../kit/ask';
import { DeskPanels, Sheet, useRun, useWords } from '../kit/hud';
import { ClueList, ResultCard } from '../kit/result';
import { calls, forks, talks } from './data';
import type { TrailRun } from './run';

function Way({
    side,
    label,
    children,
}: {
    side: 'left' | 'right';
    label: string;
    children: ReactNode;
}) {
    const Arrow = side === 'left' ? ArrowLeft : ArrowRight;
    return (
        <p
            className={`${plate} flex flex-1 items-center gap-3 bg-[#fffaf0] px-4 py-3 text-[#351d2d] ${side === 'right' ? 'flex-row-reverse text-right' : ''}`}
        >
            <span className="grid shrink-0 justify-items-center text-base text-[#ba4374]">
                <Arrow aria-hidden strokeWidth={3} className="size-9" />
                {label}
            </span>
            <span lang="en" className="flex-1 text-2xl leading-snug">
                {children}
            </span>
        </p>
    );
}

/** One sentence of the order, and the two sheets that lie here. */
function Sheets({ run }: { run: TrailRun }) {
    const words = useWords();
    const { order, left, right } = forks[run.game.forks];
    return (
        <>
            <Sheet
                head={t('The order says', 'Đơn hàng ghi')}
                en={order.en}
                vi={order.vi}
                tone="bg-[#cfe3f2]"
            />
            <div
                data-written
                className="animate-enter absolute inset-x-4 bottom-4 z-10 mx-auto flex max-w-6xl gap-4"
            >
                <Way side="left" label={words(t('Left', 'Trái'))}>
                    {left}
                </Way>
                <Way side="right" label={words(t('Right', 'Phải'))}>
                    {right}
                </Way>
            </div>
        </>
    );
}

/** What is called, large, with the time you have for it. */
function CallCard({ run }: { run: TrailRun }) {
    const line = useRef<HTMLDivElement>(null);
    useFrames(() => {
        if (!line.current) return;
        const left = run.chase.left ?? 0;
        line.current.style.width = `${left * 100}%`;
        line.current.style.background = left < 0.3 ? '#e0312f' : '#fbd452';
    });
    const { line: said } = calls[run.chase.call];
    const pose = {
        thoa: 'busy',
        vinh: 'worried',
        bolt: 'cross',
        cuc: 'surprised',
    } as const;
    return (
        <section
            data-written
            className={`${plate} journey-pop absolute top-24 left-1/2 z-10 w-[min(46rem,calc(100%-2rem))] -translate-x-1/2 overflow-hidden bg-[#fff4e6] text-[#351d2d]`}
        >
            <div className="flex items-center gap-4 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={portrait(said.who, pose[said.who as 'thoa'])}
                    alt=""
                    className={`${plate} size-20 shrink-0 bg-[#d9cbe8] object-cover object-top`}
                />
                <p lang="en" className="text-2xl leading-snug">
                    <span className="block text-base text-[#ba4374]">
                        {NAMES[said.who]}
                    </span>
                    {said.en}
                </p>
            </div>
            <div ref={line} className="h-2.5 bg-[#fbd452]" />
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<TrailRun>) {
    const { run } = game;
    const words = useWords();
    useRun(game, () => `${run.chase.phase} ${run.chase.call}`);
    const hides = covered || off;
    const { desk } = run;
    const { step, forks: n, talks: m } = run.game;
    const free = !hides && !desk.reads;
    return (
        <>
            {free && step === 'trail' && n < forks.length && (
                <Sheets key={n} run={run} />
            )}
            {free && step === 'chase' && run.chase.phase === 'call' && (
                <CallCard key={run.chase.call} run={run} />
            )}
            {free && step === 'chase' && (
                <p
                    data-written
                    className={`${plate} absolute bottom-4 left-1/2 z-10 -translate-x-1/2 bg-[#fff4e6] px-4 py-2.5 text-lg text-[#351d2d]`}
                >
                    {words(
                        t(
                            'A, D: change the belt · Space: jump',
                            'A, D: đổi băng · Space: nhảy',
                        ),
                    )}
                </p>
            )}
            {free && step === 'talk' && desk.ask && (
                <Sheet
                    head={t('Reword says', 'Reword nói')}
                    en={talks[m].says.en}
                    vi={talks[m].says.vi}
                />
            )}
            <DeskPanels game={game} hides={hides} />
        </>
    );
}

export function Clues({ run }: { run: TrailRun }) {
    const { forks: n, calls: c, talks: m } = run.game;
    return (
        <ClueList
            clues={[
                ...forks.map(({ order }) => ({
                    head: t('The order of the school', 'Đơn hàng của trường'),
                    ...order,
                })),
                ...forks.slice(0, n).map(({ way, left, right, same }) => ({
                    head: t('The same in other words', 'Cùng ý, khác lời'),
                    en: way === 'left' ? left : right,
                    vi: same,
                })),
                ...calls.slice(0, c).map(({ line }) => ({
                    head: t('They called', 'Mọi người gọi'),
                    en: line.en,
                    vi: line.vi,
                })),
                ...talks.slice(0, m).map(({ says, answer, meaning }) => ({
                    head: t(says.en, says.en),
                    en: `${answer.join(' ').replace(/^./, (x) => x.toUpperCase())}.`,
                    vi: meaning,
                })),
            ]}
        />
    );
}

export const Ending = ({
    run,
    onAgain,
}: {
    run: TrailRun;
    onAgain: () => void;
}) => (
    <ResultCard
        known={[
            t(
                'Reword wants to be read, and to be thanked.',
                'Máy Đổi Lời muốn được đọc và được cảm ơn.',
            ),
            t('Bu has the order back.', 'Bu đã lấy lại tờ đơn hàng.'),
        ]}
        open={t(
            'How can two hundred labels be changed back before six?',
            'Làm sao đổi lại hai trăm cái nhãn trước sáu giờ?',
        )}
        next={{
            title: t('What comes next', 'Việc tiếp theo'),
            text: t(
                'Into the printing room. Reword is waiting for you.',
                'Vào phòng in. Máy Đổi Lời đang đợi bạn.',
            ),
        }}
        face={{ who: 'reword', pose: 'happy' }}
        asks={talks}
        missed={run.game.missed}
        time={run.game.time}
        onAgain={onAgain}
    />
);
