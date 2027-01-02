import { useState } from 'react';
import { useText } from '../../place/panels';
import { doors, forks, road, type DoorId } from '../data/talk';
import type { HillGame } from '../engine/run';
import { past, ROUTE } from '../logic/game';

const NAMES = {
    sau: { en: 'Mrs. Sau', vi: 'Bà Sáu' },
    minh: { en: 'Minh', vi: 'Minh' },
    linh: { en: 'Linh', vi: 'Linh' },
};
/** Every question so far, with the answer that fitted. */
export function Clues({ run }: { run: HillGame }) {
    const say = useText();
    const [{ opened, answered, ways, cat }] = useState(() => {
        const { game } = run;
        const got = past(game, 'chase') ? ROUTE.length : game.way;
        return {
            cat: game.cat,
            opened: (['sau', 'minh', 'linh'] as DoorId[]).filter((id) =>
                past(game, id),
            ),
            answered: road.filter(({ id }) => ROUTE.indexOf(id) < got),
            ways: forks.filter(({ id }) => ROUTE.indexOf(id) < got),
        };
    });
    return (
        <>
            <h2 className="mb-3 text-2xl">
                {say({
                    en: 'The real Bu listens',
                    vi: 'Bu thật thì nghe câu hỏi',
                })}
            </h2>
            <p className="text-base leading-snug font-medium">
                {say({
                    en: 'Kiki knocks at every door with Bu’s voice. It says the same sentence to every question.',
                    vi: 'Kiki gõ cửa từng nhà bằng giọng Bu. Hỏi gì nó cũng đáp một câu thuộc lòng.',
                })}
            </p>
            {opened.length > 0 && (
                <ul className="mt-3 grid gap-2 text-base leading-snug">
                    {opened.map((id) => (
                        <li key={id}>
                            <span className="text-[#ba4374]">
                                {say(NAMES[id])}:
                            </span>{' '}
                            <span lang="en">{doors[id].question.en}</span>{' '}
                            <span lang="en" className="text-[#1d7a72]">
                                {
                                    doors[id].replies.find(
                                        (each) =>
                                            each.id === doors[id].right(cat),
                                    )?.text.en
                                }
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {answered.length > 0 && (
                <>
                    <h3 className="mt-4 mb-1.5 text-lg">
                        {say({ en: 'Kiki shouted', vi: 'Kiki đã hét' })}
                    </h3>
                    <ul className="grid gap-1.5 text-base leading-snug font-medium">
                        {answered.map(({ id, question, answers }) => (
                            <li key={id}>
                                <span lang="en">{question.en}</span>{' '}
                                <span lang="en" className="text-[#1d7a72]">
                                    {answers[0].text}
                                </span>{' '}
                                <span lang="vi">{question.vi}</span>
                            </li>
                        ))}
                        {ways.map(({ id, call }) => (
                            <li key={id}>
                                <span lang="en">{call.en}</span>{' '}
                                <span lang="vi">{call.vi}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </>
    );
}
