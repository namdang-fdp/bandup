import { Eye } from 'lucide-react';
import { plate } from '@/features/town/components/plate';
import type { Line, Text } from '../../../data/types';
import type { HudProps } from '../../../street/chapter';
import { Pin } from '../../../street/components/pin';
import { t } from '../kit/ask';
import { DeskPanels, Sheet, useRun, useWords } from '../kit/hud';
import { ClueList, ResultCard } from '../kit/result';
import { excuse, halves, names, papers, plan, printed } from './data';
import { LINE_Z } from './map';
import { CAUGHT, type LineRun } from './run';
import { START } from './state';

/** At the bottom: the plan as far as you have it, what Bolt said, and how often he has seen you. */
function Board({
    plan: paper,
    n,
    told,
}: {
    plan?: { head: Text; en: string };
    n: number;
    told?: Line;
}) {
    const words = useWords();
    return (
        <section
            data-written
            className={`${plate} absolute bottom-4 left-1/2 z-10 w-[min(74rem,calc(100%-2rem))] -translate-x-1/2 bg-[#cfe3f2] px-5 py-3 text-[#351d2d]`}
        >
            <div className="flex items-center gap-5 text-base">
                {paper && (
                    <h3 className="text-[#2c529c]">{words(paper.head)}</h3>
                )}
                {told && (
                    <p key={told.en} className="animate-enter leading-snug">
                        <span className="text-[#ba4374]">
                            {words(t('Bolt just said', 'Bolt vừa nói'))}:{' '}
                        </span>
                        <span lang="en">{told.en}</span>{' '}
                        <span lang="vi" className="font-medium">
                            {told.vi}
                        </span>
                    </p>
                )}
                <p className="ml-auto flex items-center gap-2 whitespace-nowrap">
                    {words(t('Bolt has seen you', 'Bolt thấy bạn'))}
                    <span className="flex gap-1">
                        {Array.from({ length: CAUGHT }, (_, i) => (
                            <Eye
                                key={`${i} ${i < n}`}
                                aria-hidden
                                className={`size-6 ${i < n ? 'journey-pop text-[#d8383f]' : 'opacity-25'}`}
                            />
                        ))}
                    </span>
                    <span className="sr-only">
                        {n}/{CAUGHT}
                    </span>
                </p>
            </div>
            {paper && (
                <p lang="en" className="mt-1 text-lg leading-snug">
                    {paper.en}
                </p>
            )}
        </section>
    );
}

/** What each machine does, over it. */
function Names({
    run,
    street,
}: {
    run: LineRun;
    street: HudProps<LineRun>['game']['street'];
}) {
    return START.map((id) => (
        <Pin
            key={id}
            street={street}
            at={() => {
                const at = { x: run.spots[id], y: 2.75, z: LINE_Z };
                const spot = street.project(at);
                // Not at the edge, where its machine is not
                return !!spot && spot.x > 0 && spot.x < innerWidth && at;
            }}
        >
            <span
                className={`${plate} grid justify-items-center bg-[#fff4e6] px-2 py-1 text-base`}
            >
                {names[id].en}
                <span lang="vi" className="text-[13px] font-semibold">
                    {names[id].vi}
                </span>
            </span>
        </Pin>
    ));
}

export function Hud({ game, covered, off }: HudProps<LineRun>) {
    const { run, street } = game;
    useRun(game, () => `${run.doubt} ${run.finale} ${!!run.sample}`);
    const hides = covered || off;
    const { desk } = run;
    const { step, papers: n, halves: got } = run.game;
    const free = !hides && !desk.reads;
    const sneaks =
        free &&
        (step === 'plan' || step === 'push') &&
        !run.sample &&
        !desk.ask;
    return (
        <>
            {free && step !== 'plan' && !run.finale && !desk.ask && (
                <Names run={run} street={street} />
            )}
            {sneaks && (
                <Board
                    n={run.doubt}
                    told={run.told}
                    plan={
                        step === 'push'
                            ? {
                                  head: t('The plan', 'Sơ đồ gốc'),
                                  ...plan,
                              }
                            : got.length === 1
                              ? {
                                    head: t('Half of the plan', 'Nửa tờ sơ đồ'),
                                    en: halves[got[0]],
                                }
                              : undefined
                    }
                />
            )}
            {free && step === 'papers' && desk.ask && (
                <Sheet
                    head={t(
                        'The paper in the machine, since Monday',
                        'Tờ giấy trong máy, từ thứ Hai',
                    )}
                    en={papers[n].old.en}
                    vi={papers[n].old.vi}
                    tone="bg-[#ffe3e0]"
                />
            )}
            {free && run.finale === 'prints' && (
                <Sheet
                    head={t('The printer on the wall', 'Máy in trên tường')}
                    {...printed}
                />
            )}
            <DeskPanels game={game} hides={hides} />
        </>
    );
}

export function Clues({ run }: { run: LineRun }) {
    const { halves: got, step, papers: n } = run.game;
    return (
        <ClueList
            clues={[
                ...(got.length === 2
                    ? [
                          {
                              head: t('The plan', 'Sơ đồ gốc'),
                              en: plan.en,
                              vi:
                                  step === 'plan' || step === 'push'
                                      ? undefined
                                      : plan.vi,
                          },
                      ]
                    : got.map((id) => ({
                          head: t('Half of the plan', 'Nửa tờ sơ đồ'),
                          en: halves[id],
                      }))),
                ...papers.slice(0, n).map(({ item, answer, meaning }) => ({
                    head: item,
                    en: `${answer.join(' ').replace(/^./, (c) => c.toUpperCase())}.`,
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
    run: LineRun;
    onAgain: () => void;
}) => (
    <ResultCard
        known={[
            t(
                'The line is right again: the first good bottle is made.',
                'Dây chuyền đã đúng: cái bình tốt đầu tiên đã ra lò.',
            ),
            t(
                'The papers come from the control room, and it has been locked since Monday.',
                'Giấy in ra từ phòng điều khiển, mà phòng đó bị khoá từ thứ Hai.',
            ),
        ]}
        open={t(
            'Who is in the control room?',
            'Ai đang ở trong phòng điều khiển?',
        )}
        next={{
            title: t('Whom to ask', 'Người cần hỏi'),
            text: t(
                'Mrs. Cuc, Ms. Thoa and Vinh: where were they on Monday?',
                'Bà Cúc, cô Thoa và Vinh: thứ Hai họ ở đâu?',
            ),
        }}
        face={{ who: 'bolt', pose: 'happy' }}
        asks={[excuse, ...papers]}
        missed={run.game.missed}
        time={run.game.time}
        onAgain={onAgain}
    />
);
