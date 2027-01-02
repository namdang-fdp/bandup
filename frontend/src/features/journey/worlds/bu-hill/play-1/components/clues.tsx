import { useState } from 'react';
import type { FolkId } from '../../place/folk';
import { useText } from '../../place/panels';
import { asked, habitsOf, items, names, type AskId } from '../data/talk';
import type { HillRun } from '../engine/run';

/** Six things, whose they are, and what everybody does every day. */
export function Clues({ run }: { run: HillRun }) {
    const say = useText();
    const [game] = useState(run.game);
    const people = (['sau', 'minh', 'linh'] as FolkId[]).map((id) => ({
        id,
        known: habitsOf(id).filter((habit) =>
            items.some(
                (item) => item.habit === habit && game.told.includes(item.id),
            ),
        ),
    }));
    return (
        <>
            <h2 className="mb-3 text-2xl">
                {say({ en: 'Whose is it?', vi: 'Đồ của ai?' })}
            </h2>
            <ul className="grid gap-2 text-[17px] leading-snug">
                {items.map(({ id, name, owner }) => {
                    const told = game.told.includes(id);
                    const user =
                        id === 'lamp' ? undefined : names[asked[id as AskId]];
                    const isOut = user && game.asked.includes(id as AskId);
                    return (
                        <li
                            key={id}
                            className="border-b-2 border-dashed border-[#351d2d]/20 pb-1.5"
                        >
                            <span className="text-[#ba4374]">{say(name)}</span>
                            {': '}
                            {told
                                ? say(
                                      owner === 'bu'
                                          ? { en: "Bu's", vi: 'của Bu' }
                                          : {
                                                en: `${names[owner].en}'s`,
                                                vi: `của ${names[owner].vi}`,
                                            },
                                  )
                                : isOut
                                  ? say({
                                        en: `not ${user.en}'s. Whose?`,
                                        vi: `không phải của ${user.vi}. Của ai?`,
                                    })
                                  : say({
                                        en: 'not known yet',
                                        vi: 'chưa biết',
                                    })}
                            {game.placed.includes(id) && ' ✓'}
                        </li>
                    );
                })}
            </ul>
            <h3 className="mt-4 mb-2 text-xl">
                {say({ en: 'Every day they…', vi: 'Ngày nào họ cũng…' })}
            </h3>
            <ul className="grid gap-1.5 text-base leading-snug font-medium">
                {people.flatMap(({ id, known }) =>
                    known.map((habit) => (
                        <li key={habit.en}>
                            <span className="text-[#ba4374]">
                                {say(names[id])}
                            </span>
                            : <span lang="en">{habit.en}</span>{' '}
                            <span lang="vi">{habit.vi}</span>
                        </li>
                    )),
                )}
                {!people.some(({ known }) => known.length) && (
                    <li>
                        {say({
                            en: 'Nothing yet. Talk to everybody.',
                            vi: 'Chưa có gì. Hãy nói chuyện với từng người.',
                        })}
                    </li>
                )}
            </ul>
        </>
    );
}
