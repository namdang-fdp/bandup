import { useState } from 'react';
import { useText } from '../../place/panels';
import { book, roofs, said, surprises } from '../data/talk';
import type { BossRun } from '../engine/run';
import { past } from '../logic/game';

/** What was asked and answered up here. */
export function Clues({ run }: { run: BossRun }) {
    const say = useText();
    const [{ answered, second, called, taught }] = useState(() => {
        const { game } = run;
        return {
            answered: surprises.filter(
                ({ id }) => past(game, 'r1') || !game.queue.includes(id),
            ),
            second: game.stage !== 'r1',
            called: roofs.filter(({ id }) => past(game, id)),
            taught: past(game, 'teach'),
        };
    });
    return (
        <>
            <h2 className="mb-3 text-2xl">
                {say({
                    en: 'Kiki knows answers by heart',
                    vi: 'Kiki chỉ thuộc câu trả lời',
                })}
            </h2>
            <p className="text-base leading-snug font-medium">
                {say({
                    en: 'It does not listen to the question. So a new question is the best thing you have.',
                    vi: 'Nó không nghe câu hỏi. Vì vậy một câu hỏi mới là thứ mạnh nhất bạn có.',
                })}
            </p>
            {answered.length > 0 && (
                <ul className="mt-3 grid gap-1.5 text-base leading-snug">
                    {answered.map(({ id, question, replies, answer }) => (
                        <li key={id}>
                            <span lang="en">{question.en}</span>{' '}
                            <span lang="en" className="text-[#1d7a72]">
                                {
                                    replies.find((each) => each.id === answer)
                                        ?.text.en
                                }
                            </span>{' '}
                            <span lang="vi" className="font-medium">
                                {question.vi}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {second && (
                <>
                    <h3 className="mt-4 mb-1.5 text-lg">
                        {say({
                            en: 'In the book of Kiki',
                            vi: 'Trong sách của Kiki',
                        })}
                    </h3>
                    <ul className="grid gap-1 text-base leading-snug font-medium">
                        {book.map(({ en, vi }) => (
                            <li key={en}>
                                <span lang="en">{en}</span>{' '}
                                <span lang="vi">{vi}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {(called.length > 0 || taught) && (
                <>
                    <h3 className="mt-4 mb-1.5 text-lg">
                        {say({
                            en: 'What they called',
                            vi: 'Mọi người đã gọi',
                        })}
                    </h3>
                    <ul className="grid gap-1 text-base leading-snug font-medium">
                        {[
                            ...called.map(({ call }) => call),
                            ...(taught ? [said.again] : []),
                        ].map(({ en, vi }) => (
                            <li key={en}>
                                <span lang="en">{en}</span>{' '}
                                <span lang="vi">{vi}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </>
    );
}
