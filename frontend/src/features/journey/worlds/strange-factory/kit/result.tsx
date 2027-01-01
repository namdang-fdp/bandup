/** The last card of a chapter, and the left page of the notebook. */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { portrait } from '../../../data/cast';
import type { Text } from '../../../data/types';
import { sentence } from '../../../street/logic/sentence';
import { questionOf, t, type Ask } from './ask';
import type { Face } from './desk';
import { useWords } from './hud';

export function ResultCard({
    title,
    known,
    open,
    next,
    face,
    asks,
    missed,
    time,
    onAgain,
    children,
}: {
    title?: Text;
    known: readonly Text[];
    open: Text;
    next: { title: Text; text: Text };
    face: Face;
    asks: readonly Ask[];
    missed: Record<string, number>;
    time: number;
    onAgain: () => void;
    children?: ReactNode;
}) {
    const words = useWords();
    const shared = useTranslations('journey.street');
    const [again] = useState(() =>
        asks
            .filter(({ id }) => missed[id])
            .map((ask) => sentence(questionOf(ask), ask.answer)),
    );
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    const head = words(title ?? t('What do we know?', 'Chuyện tới đâu rồi?'));
    return (
        <section
            aria-label={head}
            data-written
            className={`${plate} animate-enter absolute top-1/2 right-[4%] z-20 grid max-h-[92%] w-[27rem] -translate-y-1/2 gap-3.5 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{head}</h2>
            <div className="flex items-start gap-3">
                <div className="flex-1">
                    <h3 className="mb-1 text-lg text-[#1d7a72]">
                        {shared('done.known')}
                    </h3>
                    <ul className="grid list-disc gap-1 pl-5 font-medium">
                        {known.map((text) => (
                            <li key={text.en}>{words(text)}</li>
                        ))}
                    </ul>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={portrait(face.who, face.pose)}
                    alt=""
                    className={`${plate} size-24 shrink-0 bg-[#d9cbe8] object-cover object-top`}
                />
            </div>
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">{shared('done.open')}</h3>
                <p>{words(open)}</p>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">
                    {words(next.title)}
                </h3>
                <p className="font-medium">{words(next.text)}</p>
            </div>
            {children}
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-base font-medium">
                <p>
                    {shared('done.time')}: {minutes}:{seconds}
                </p>
                <p>
                    {words(t('Sentences to look at again', 'Câu nên xem lại'))}:{' '}
                    {again.length ? again.join(' ') : shared('done.none')}
                </p>
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href="/journey/strange-factory"
                    autoFocus
                    className={`${button} bg-[#ba4374] text-white`}
                >
                    {shared('back')}
                </Link>
                <button
                    type="button"
                    onClick={onAgain}
                    className={`${button} bg-white`}
                >
                    {shared('restart')}
                </button>
            </div>
        </section>
    );
}

export type Clue = {
    head: Text;
    en: string;
    /** Nothing while the English is still the puzzle. */
    vi?: string;
};
export function ClueList({ clues }: { clues: readonly Clue[] }) {
    const words = useWords();
    if (!clues.length)
        return (
            <p className="text-lg font-medium">
                {words(t('Nothing yet.', 'Chưa có gì. Đi xem quanh đã!'))}
            </p>
        );
    return (
        <ul className="grid gap-3">
            {clues.map(({ head, en, vi }) => (
                <li
                    key={head.en + en}
                    className="rounded-sm border-2 border-[#351d2d]/30 bg-white px-3 py-2 leading-snug"
                >
                    <h3 className="text-base text-[#ba4374]">{words(head)}</h3>
                    <p lang="en" className="text-lg">
                        {en}
                    </p>
                    {vi && (
                        <p lang="vi" className="text-base font-medium">
                            {vi}
                        </p>
                    )}
                </li>
            ))}
        </ul>
    );
}
