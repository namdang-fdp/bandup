/** The last card of a chapter: what is known, what is not, and where it goes on. */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { portrait } from '../../../data/cast';
import type { Pose, Text, Who } from '../../../data/types';
import { sentence } from '../../../street/logic/sentence';
import type { Ask } from './asks';
import type { Saved } from './desk';
import { useText } from './text';

const words = {
    next: { en: 'Where now?', vi: 'Đi tiếp' },
    again: { en: 'Sentences you had to say again', vi: 'Câu phải nói lại' },
} satisfies Record<string, Text>;

export type Story = {
    title: Text;
    face?: { who: Who; pose: Pose };
    known: readonly Text[];
    open: readonly Text[];
    next: Text;
};

export function Result({
    saved,
    story,
    asks,
    onAgain,
}: {
    saved: Saved;
    story: Story;
    asks: readonly Ask[];
    onAgain: () => void;
}) {
    const t = useTranslations('journey.street');
    const text = useText();
    const [{ missed, time }] = useState(saved);
    const again = asks.filter(({ id }) => missed[id]);
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    const { title, face, known, open, next } = story;
    return (
        <section
            aria-label={text(title)}
            data-written
            data-result
            className={`${plate} animate-enter absolute top-1/2 right-[4%] z-20 grid max-h-[92%] w-[27rem] -translate-y-1/2 gap-4 overflow-auto bg-[#fff4e6] p-6 text-base leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{text(title)}</h2>
            <div className="flex items-start gap-3">
                {face && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={portrait(face.who, face.pose)}
                        alt=""
                        className={`${plate} size-24 shrink-0 bg-[#cfe3f2] object-cover object-top`}
                    />
                )}
                <div>
                    <h3 className="mb-1 text-lg text-[#1d7a72]">
                        {t('done.known')}
                    </h3>
                    <ul className="grid gap-1 font-medium">
                        {known.map((each) => (
                            <li key={each.en}>{text(each)}</li>
                        ))}
                    </ul>
                </div>
            </div>
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">{t('done.open')}</h3>
                <ul className="grid gap-1">
                    {open.map((each) => (
                        <li key={each.en}>{text(each)}</li>
                    ))}
                </ul>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">
                    {text(words.next)}
                </h3>
                <p className="font-medium">{text(next)}</p>
            </div>
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                <p>
                    {text(words.again)}:{' '}
                    {again.length
                        ? again
                              .map((ask) => sentence(ask, ask.answer))
                              .join(' ')
                        : t('done.none')}
                </p>
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href="/journey/rule-island"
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
