import { useRef } from 'react';
import { plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../street/chapter';
import { useFrames } from '../../../street/hooks/use-frames';
import { NAMES } from '../../../data/cast';
import { t } from '../kit/ask';
import { DeskPanels, Sheet, useRun, useWords } from '../kit/hud';
import { ClueList, ResultCard } from '../kit/result';
import { jobs, question, sheet, talks } from './data';
import type { HelpRun } from './run';
import { TOP } from './state';

/** From ten to eight, over the top, to ten past four. */
const turnOf = (pressure: number) => -120 + (pressure / TOP) * 240;

/** The hand of the boiler. It counts while you think. */
function Gauge({ run }: { run: HelpRun }) {
    const words = useWords();
    const hand = useRef<SVGGElement>(null);
    const box = useRef<HTMLDivElement>(null);
    useFrames(() => {
        const { pressure } = run.game;
        if (hand.current)
            hand.current.style.transform = `rotate(${turnOf(pressure)}deg)`;
        box.current?.toggleAttribute('data-high', pressure > 7);
    });
    const label = words(t('Pressure', 'Áp suất nồi hơi'));
    return (
        <div
            ref={box}
            data-written
            className={`${plate} group absolute top-20 left-4 z-10 grid w-36 justify-items-center gap-1 bg-[#fff4e6] p-2 text-base text-[#351d2d] data-high:bg-[#ffc9c0]`}
        >
            <svg viewBox="-50 -50 100 84" role="img" aria-label={label}>
                {Array.from({ length: TOP }, (_, i) => {
                    const at = (n: number, r: number) => {
                        const a = (turnOf(n) * Math.PI) / 180;
                        return `${Math.sin(a) * r} ${-Math.cos(a) * r}`;
                    };
                    return (
                        <path
                            key={i}
                            d={`M${at(i + 0.1, 42)}A42 42 0 0 1 ${at(i + 0.9, 42)}`}
                            fill="none"
                            strokeWidth={10}
                            stroke={
                                i < 5
                                    ? '#6fbf8f'
                                    : i < 8
                                      ? '#fbd452'
                                      : '#e0443f'
                            }
                        />
                    );
                })}
                <g ref={hand}>
                    <path d="M-4 6L0 -36L4 6Z" fill="#351d2d" />
                </g>
                <circle r={6} fill="#351d2d" />
            </svg>
            {label}
        </div>
    );
}

/** What each of them has said. Nobody has to remember it. */
function Stories({ run }: { run: HelpRun }) {
    const words = useWords();
    return (
        <section
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-10 grid w-[min(70rem,calc(100%-2rem))] -translate-x-1/2 gap-2 bg-[#fff4e6] px-5 py-3.5 text-[#351d2d]`}
        >
            <h3 lang="en" className="text-center text-2xl">
                {question.en}
                <span
                    lang="vi"
                    className="mt-1 block text-lg font-semibold text-[#ba4374]"
                >
                    {question.vi}
                </span>
            </h3>
            <ul className="grid grid-cols-3 gap-4">
                {run.game.asked.map((id) => {
                    const { who, tells } = talks[id];
                    return (
                        <li key={id} className="text-lg leading-snug">
                            <span className="block text-base text-[#ba4374]">
                                {NAMES[who]} {words(t('said', 'nói'))}
                            </span>
                            <span lang="en">“{tells.en}”</span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<HelpRun>) {
    const { run } = game;
    useRun(game, () => `${run.finale} ${run.turned === 1}`);
    const hides = covered || off;
    const words = useWords();
    const { desk, holds } = run;
    const { step } = run.game;
    const free = !hides && !desk.reads;
    return (
        <>
            {free && step === 'ask' && holds && (
                <p
                    data-written
                    className={`${plate} animate-enter absolute top-24 left-4 z-10 bg-[#fff4e6] px-4 py-3 text-lg text-[#351d2d]`}
                >
                    {words(talks[holds].name)}
                </p>
            )}
            {free && step === 'who' && !desk.cued && <Stories run={run} />}
            {!hides &&
                (step === 'hall' || (step === 'wheel' && !desk.cued)) &&
                !desk.brief && <Gauge run={run} />}
            {free && (run.finale === 'reads' || run.finale === 'speaks') && (
                <Sheet
                    wide
                    head={t('A sheet on the floor', 'Một tờ giấy dưới sàn')}
                    en={sheet.en}
                />
            )}
            <DeskPanels game={game} hides={hides} />
        </>
    );
}

export function Clues({ run }: { run: HelpRun }) {
    const { asked, step, jobs: n } = run.game;
    return (
        <ClueList
            clues={[
                ...asked.map((id) => ({
                    head: talks[id].name,
                    en: talks[id].tells.en,
                    vi:
                        step === 'ask' || step === 'who'
                            ? undefined
                            : talks[id].tells.vi,
                })),
                ...jobs.slice(0, n).map(({ item, meaning, answer, end }) => ({
                    head: item,
                    en: `${answer.join(' ').replace(/^./, (c) => c.toUpperCase())}${end ?? '?'}`,
                    vi: meaning,
                })),
                ...(step === 'done'
                    ? [
                          {
                              head: t(
                                  'A sheet on the floor',
                                  'Một tờ giấy dưới sàn',
                              ),
                              ...sheet,
                          },
                      ]
                    : []),
            ]}
        />
    );
}

export const Ending = ({
    run,
    onAgain,
}: {
    run: HelpRun;
    onAgain: () => void;
}) => (
    <ResultCard
        known={[
            t(
                'Reword, the old printing machine, changes the papers.',
                'Máy Đổi Lời, cái máy in già, sửa mấy tờ giấy.',
            ),
            t(
                'It does that because it loves the new words on its roll.',
                'Nó làm vậy vì mê những chữ mới trên cuộn giấy.',
            ),
        ]}
        open={t('What does it want?', 'Nó muốn gì?')}
        next={{
            title: t('What comes next', 'Việc tiếp theo'),
            text: t(
                'Get the order of the school back from the little printer.',
                'Lấy lại tờ đơn hàng của trường từ chiếc xe in nhỏ.',
            ),
        }}
        face={{ who: 'reword', pose: 'smirk' }}
        asks={jobs}
        missed={run.game.missed}
        time={run.game.time}
        onAgain={onAgain}
    />
);
