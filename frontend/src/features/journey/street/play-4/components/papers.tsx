import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { Suspect } from '../../../data/types';
import { noteOf } from '../data/case';
import { textOf } from '../logic/case';

const INKS: Record<Suspect | 'note', string> = {
    nam: '#3a5fa8',
    hoa: '#a9302c',
    tu: '#33369a',
    note: '#b4501f',
};
function Sheet({
    of,
    title,
    children,
    small,
}: {
    of: Suspect | 'note';
    title: string;
    children: ReactNode;
    small?: boolean;
}) {
    return (
        <div
            className={`rounded-sm border-2 border-[#351d2d] bg-[#fffaf0] font-bold text-[#351d2d] shadow-[0_4px_0_#351d2d] ${small ? 'px-3 py-2' : 'rotate-[-1.2deg] px-4 py-3'}`}
        >
            <h3 className="mb-1 text-sm" style={{ color: INKS[of] }}>
                {title}
            </h3>
            <p
                className={`leading-snug ${small ? 'text-[15px]' : 'text-lg'}`}
                lang="en"
            >
                {children}
            </p>
        </div>
    );
}

/** One of the three, as it reads in this game. Only in English: to read it is the game. */
export function Paper({
    who,
    culprit,
    small,
}: {
    who: Suspect;
    culprit: Suspect;
    small?: boolean;
}) {
    const { title, text } = textOf(culprit, who);
    return (
        <Sheet of={who} title={title.en} small={small}>
            {text}
        </Sheet>
    );
}
export function Note({
    culprit,
    small,
}: {
    culprit: Suspect;
    small?: boolean;
}) {
    const t = useTranslations('journey.street.ten');
    return (
        <Sheet of="note" title={t('noName')} small={small}>
            {noteOf(culprit).en}
        </Sheet>
    );
}
