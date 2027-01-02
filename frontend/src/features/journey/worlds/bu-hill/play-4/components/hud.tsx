import { plate } from '@/features/town/components/plate';
import { Key } from '../../../../street/components/key';
import type { HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { useRef } from 'react';
import { AskBar, Choices, Reason, useHud, useText } from '../../place/panels';
import { doors } from '../data/talk';
import type { Item } from '../engine/chase';
import type { HillGame } from '../engine/run';
import { ROUTE } from '../logic/game';

const COLORS = ['#fff4e6', '#ffe28a', '#cfe8f5'];
/** What is before you, lane by lane, so that it can be read from far away. */
function Ahead({ run, item }: { run: HillGame; item: Item }) {
    const say = useText();
    const cards = useRef<(HTMLLIElement | null)[]>([]);
    useFrames(() => {
        const lane = run.chase?.lane;
        cards.current.forEach((card, i) => {
            if (!card) return;
            const here = (item.kind === 'fork' ? i * 2 : i) === lane;
            card.style.outline = here ? '5px solid #ba4374' : 'none';
            card.style.transform = here
                ? 'translateY(4px) scale(1.04)'
                : 'none';
        });
    });
    const helps = run.chase?.helps;
    const fork = item.kind === 'fork';
    const list = fork
        ? [
              {
                  text: `← ${say(item.own.left)}`,
                  right: item.own.right === 'left',
              },
              {
                  text: `${say(item.own.rightWay)} →`,
                  right: item.own.right === 'right',
              },
          ]
        : item.order.map((answer) => ({
              text: item.own.answers[answer].text,
              right: answer === 0,
          }));
    return (
        <section
            data-written
            className="pointer-events-none absolute inset-x-0 top-20 z-10 grid justify-items-center gap-3 text-[#351d2d]"
        >
            <p
                key={item.at}
                className={`${plate} animate-enter bg-white px-5 py-2 text-2xl leading-snug`}
            >
                <span className="mr-2 rounded-md bg-[#fbd452] px-1.5 py-0.5 text-base">
                    {fork
                        ? {
                              minh: 'Minh',
                              sau: say({ en: 'Mrs. Sau', vi: 'Bà Sáu' }),
                              linh: 'Linh',
                          }[item.own.call.who as 'minh']
                        : 'Kiki'}
                </span>
                <span lang="en">
                    {fork ? item.own.call.en : item.own.question.en}
                </span>
            </p>
            <ul className="flex justify-center gap-4">
                {list.map(({ text, right }, i) => (
                    <li
                        key={i}
                        ref={(card) => {
                            cards.current[i] = card;
                        }}
                        lang={fork ? undefined : 'en'}
                        style={{ background: fork ? '#fff4e6' : COLORS[i] }}
                        className={`${plate} relative grid w-60 place-items-center px-3 py-2 text-center text-xl leading-snug transition-transform`}
                    >
                        {text}
                        {helps && right && (
                            <span className="absolute -top-3 right-2 rounded-md bg-[#1d7a72] px-2 text-base text-white">
                                {say({ en: 'this one', vi: 'lối này' })}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** How many seconds are left before the false Bu answers. */
function Waits({ run }: { run: HillGame }) {
    const say = useText();
    const bar = useRef<HTMLSpanElement>(null);
    const box = useRef<HTMLDivElement>(null);
    useFrames(() => {
        const left = run.limit;
        if (box.current)
            box.current.style.visibility =
                left === undefined ? 'hidden' : 'visible';
        if (bar.current && left !== undefined)
            bar.current.style.transform = `scaleX(${Math.max(0, left / 15)})`;
    });
    return (
        <div
            ref={box}
            data-written
            className={`${plate} pointer-events-none absolute top-20 left-4 z-10 w-64 bg-[#fff4e6] px-3 py-2 text-base leading-snug text-[#351d2d]`}
        >
            <p>
                {say({
                    en: 'Answer before the false Bu does',
                    vi: 'Đáp trước khi Bu giả cướp lời',
                })}
            </p>
            <span className="mt-1.5 block h-3 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                <span
                    ref={bar}
                    className="block h-full origin-left bg-[#ba4374]"
                />
            </span>
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<HillGame>) {
    const { street, run } = game;
    useHud(street);
    const say = useText();
    if (off) return null;
    const { choosing, chase } = run;
    return (
        <>
            {run.curtain && (
                <div
                    data-written
                    className="animate-enter absolute inset-0 z-20 grid place-content-center gap-5 bg-[#351d4d] text-center text-white"
                >
                    <p className="text-4xl">
                        {chase?.index === ROUTE.length
                            ? say({
                                  en: 'The cart has stopped!',
                                  vi: 'Xe dừng lại rồi!',
                              })
                            : say({
                                  en: "Run after Bu's box!",
                                  vi: 'Đuổi theo thùng đồ của Bu!',
                              })}
                    </p>
                    {chase?.index !== ROUTE.length && (
                        <>
                            <p className="text-xl font-semibold">
                                {say({
                                    en: 'Kiki shouts a question. Run through the towel with the right answer.',
                                    vi: 'Kiki hét một câu hỏi. Chạy qua tấm khăn có câu đáp đúng.',
                                })}
                            </p>
                            <p className="flex items-center justify-center gap-2 text-xl font-semibold">
                                <Key>A</Key>
                                <Key>D</Key>
                                {say({
                                    en: 'change lanes. Bu runs by itself.',
                                    vi: 'đổi làn. Bu tự chạy, bạn chỉ cần chọn làn.',
                                })}
                            </p>
                        </>
                    )}
                </div>
            )}
            {!covered && !run.curtain && chase?.asks && chase.item && (
                <Ahead run={run} item={chase.item} />
            )}
            {choosing && !covered && <Waits run={run} />}
            {choosing && (
                <Choices
                    key={`${choosing}-${run.round}`}
                    title={{ en: 'Which answer?', vi: 'Đáp câu nào?' }}
                    why={doors[choosing].why}
                    question={doors[choosing].question}
                    options={doors[choosing].replies}
                    covered={covered}
                    onPick={run.choose}
                />
            )}
            <AskBar game={game as never} covered={covered} />
            {!covered && !run.curtain && (
                <Reason
                    note={run.notes.now}
                    high={!!run.asker.now}
                    higher={!!choosing}
                />
            )}
        </>
    );
}
