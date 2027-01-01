/** The left page of the notebook and the card at the end: the same in every chapter of this world. */
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Text } from '../../../data/types';
import { useText } from './hud';
import { rightOf, saidOf, type Task } from './task';
import type { TaleRun } from './tale';
import { words } from './words';

/** What was said right so far, with its meaning and the reason. */
export function Said({ run, tasks }: { run: TaleRun; tasks: readonly Task[] }) {
    const text = useText();
    const vi = useLocale() !== 'en';
    const [{ said }] = useState(run.tale.game);
    const done = tasks.filter(({ id }) => said[id]);
    return (
        <>
            <h2 className="mb-3 text-2xl">{text(words.said)}</h2>
            {!done.length && <p>{text(words.empty)}</p>}
            <ul className="grid gap-3 leading-snug">
                {done.map((task) => (
                    <li key={task.id}>
                        <span lang="en" className="block font-bold">
                            {said[task.id]}
                        </span>
                        {vi && <span className="block">{task.meaning}</span>}
                        <span className="block text-base text-[#8a2f57]">
                            {text(task.reason)}
                        </span>
                    </li>
                ))}
            </ul>
        </>
    );
}

export type Outcome = {
    title: Text;
    /** What was found. */
    known: readonly Text[];
    /** What nobody knows yet. */
    open: Text;
    /** Where that leads. */
    next: Text;
};
export function End({
    run,
    tasks,
    outcome: { title, known, open, next },
    onAgain,
    children,
    side = 'right',
}: {
    run: TaleRun;
    tasks: readonly Task[];
    outcome: Outcome;
    onAgain: () => void;
    children?: ReactNode;
    side?: 'left' | 'right';
}) {
    const t = useTranslations('journey.street');
    const text = useText();
    const [{ missed, time }] = useState(run.tale.game);
    const again = tasks.filter(({ id }) => missed[id]);
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    return (
        <section
            aria-label={text(title)}
            data-written
            className={`${plate} animate-enter absolute top-1/2 z-20 grid max-h-[90%] w-[27rem] -translate-y-1/2 gap-3.5 overflow-auto bg-[#fff4e6] p-6 text-[17px] leading-snug text-[#351d2d] ${side === 'right' ? 'right-[4%]' : 'left-[4%]'}`}
        >
            <h2 className="text-3xl">{text(title)}</h2>
            <div>
                <h3 className="mb-1 text-lg text-[#1d7a72]">
                    {t('done.known')}
                </h3>
                <ul className="grid list-disc gap-1 pl-5 font-medium">
                    {known.map((each) => (
                        <li key={each.en}>{text(each)}</li>
                    ))}
                </ul>
            </div>
            {children}
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">{t('done.open')}</h3>
                <p>{text(open)}</p>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">
                    {text(words.next)}
                </h3>
                <p className="font-medium">{text(next)}</p>
            </div>
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-base font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                <p>
                    {text(words.again)}:{' '}
                    {again.length
                        ? again
                              .map((task) => saidOf(task, rightOf(task)))
                              .join(' · ')
                        : t('done.none')}
                </p>
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href="/journey/giant-market"
                    autoFocus
                    className={`${button} bg-[#ba4374] text-white`}
                >
                    {t('back')}
                </Link>
                <button
                    type="button"
                    onClick={onAgain}
                    className={`${button} bg-white`}
                >
                    {t('restart')}
                </button>
            </div>
        </section>
    );
}
