import { plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../../street/chapter';
import { AskBar, Choices, Reason, useHud, useText } from '../../place/panels';
import { answers, paper } from '../data/talk';
import type { YardRun } from '../engine/run';
import { MOST } from '../logic/kiki';

const STATES = {
    preen: {
        en: 'busy with its feathers',
        vi: 'đang rỉa lông',
        color: '#dff5e4',
    },
    alert: {
        en: 'heard something',
        vi: 'vểnh mào, sắp nhìn!',
        color: '#ffe6a3',
    },
    look: {
        en: 'is looking around!',
        vi: 'đang nhìn quanh!',
        color: '#ffc9cf',
    },
    stare: {
        en: 'stares at the way',
        vi: 'nhìn chằm chằm lối đi',
        color: '#ffc9cf',
    },
    lured: {
        en: 'looks the other way',
        vi: 'quay ra chỗ tiếng động',
        color: '#dff5e4',
    },
    eat: { en: 'is eating', vi: 'đang ăn', color: '#dff5e4' },
} as const;

/** What the guard does, how sure it is, and whether it could see you. */
function Guard({ run }: { run: YardRun }) {
    const say = useText();
    const { guard, game, hidden, inCab } = run;
    const { minute, level, stage } = game;
    const state = STATES[guard.phase];
    return (
        <div
            data-written
            className={`${plate} pointer-events-none absolute top-20 left-4 z-10 w-60 bg-[#fff4e6] px-3 py-2 text-base leading-snug text-[#351d2d]`}
        >
            <p className="flex items-center justify-between">
                <span>Kiki</span>
                <span
                    className="flex gap-1"
                    role="img"
                    aria-label={say({
                        en: `${level} of ${MOST} feathers are up`,
                        vi: `${level} trong ${MOST} cái mào đã dựng`,
                    })}
                >
                    {Array.from({ length: MOST }, (_, i) => (
                        <svg
                            key={i}
                            viewBox="0 0 12 26"
                            width={12}
                            height={26}
                            aria-hidden
                        >
                            <path
                                d="M6 1C11 8 10 18 6 25C2 18 1 8 6 1Z"
                                fill={i < level ? '#d9533f' : '#fffaf7'}
                                stroke="#351d2d"
                                strokeWidth={1.6}
                                transform={
                                    i < level
                                        ? undefined
                                        : 'rotate(62 6 20) scale(.8) translate(1 5)'
                                }
                            />
                        </svg>
                    ))}
                </span>
            </p>
            <p
                className="mt-1 rounded-md px-1.5 py-0.5"
                style={{ background: state.color }}
            >
                {say(state)}
            </p>
            {!inCab && (
                <p className="mt-1 font-semibold">
                    {hidden
                        ? say({ en: 'You are hidden.', vi: 'Bu đang nấp kín.' })
                        : say({
                              en: 'It can see you here!',
                              vi: 'Chỗ này Kiki nhìn thấy!',
                          })}
                </p>
            )}
            {(inCab || stage === 'door') && (
                <p className="mt-1 font-semibold">
                    {say({
                        en: 'The clock in the yard: ',
                        vi: 'Đồng hồ trong sân: ',
                    })}
                    4:{String(Math.floor(minute)).padStart(2, '0')}
                </p>
            )}
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<YardRun>) {
    const { street, run } = game;
    useHud(street);
    const say = useText();
    if (off) return null;
    const { choosing, reads } = run;
    const guards =
        run.game.stage !== 'meet' && run.game.stage !== 'end' && !run.done;
    return (
        <>
            {guards && !covered && <Guard run={run} />}
            {reads && !covered && (
                <div
                    data-written
                    className={`${plate} animate-enter pointer-events-none absolute top-24 left-1/2 z-20 w-[34rem] max-w-[calc(100%-2rem)] bg-[#fffaf0] px-7 py-5 text-center text-[#351d2d]`}
                    style={{ transform: 'translateX(-50%) rotate(-1deg)' }}
                >
                    <p className="text-2xl leading-snug" lang="en">
                        {paper.en}
                    </p>
                    <p className="mt-3 text-base font-semibold">
                        {say({
                            en: 'When is the best time to get out again? Press E to get in.',
                            vi: 'Đọc xem lúc nào dễ trốn ra nhất. Bấm E để vào xe.',
                        })}
                    </p>
                </div>
            )}
            <AskBar game={game as never} covered={covered} />
            {choosing && (
                <Choices
                    title={{ en: 'Answer Kiki', vi: 'Trả lời Kiki' }}
                    why={{
                        en: '“What are you doing?” Say what you are doing now.',
                        vi: 'Kiki vừa hỏi một câu. Chọn câu đáp đúng điều nó hỏi.',
                    }}
                    options={answers}
                    covered={covered}
                    onPick={(id) => run.choose(id as 'list')}
                />
            )}
            {!covered && (
                <Reason
                    note={run.notes.now}
                    high={!!run.asker.now}
                    higher={choosing}
                />
            )}
        </>
    );
}
