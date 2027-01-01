import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ORDER, stepOf, type StepId } from '../data/talk';
import type { Text } from '../../../data/types';
import { sentence } from '../../logic/sentence';
import type { ParcelRun } from '../engine/run';
import { usePhotos } from './use-run';

/** What you know about the evening so far. */
const facts: readonly { time: string; from?: StepId; text: Text }[] = [
    ...(['parcel', 'ground', 'theatre'] as const).map((id) => ({
        time: '8:05',
        from: id,
        text: {
            en: sentence(stepOf(id), stepOf(id).answer),
            vi: stepOf(id).meaning,
        },
    })),
    {
        time: '8:20',
        text: {
            en: 'Bu opened the door. The step was empty.',
            vi: 'Bu mở cửa, bậc thềm trống.',
        },
    },
];

export function Clues({ run }: { run: ParcelRun }) {
    const t = useTranslations('journey.street');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const [{ solved }] = useState(run.game);
    const { then } = usePhotos(run);
    return (
        <>
            {solved.includes('callBack') && then && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={then.url}
                    alt={t('parcel.photo')}
                    className="aspect-video w-56 rotate-[-1deg] border-4 border-white object-cover shadow-[0_3px_0_#351d2d55]"
                />
            )}
            <h2 className="mt-4 mb-3 text-2xl">{t('timeline')}</h2>
            <ol className="grid gap-2 border-l-4 border-[#ba4374]/40 pl-4">
                {facts.map(({ time, text, from }) => {
                    const known = !from || solved.includes(from);
                    return (
                        <li
                            key={text.en}
                            className={known ? 'font-medium' : 'opacity-55'}
                        >
                            <span className="mr-2 text-[#ba4374]">{time}</span>
                            {known ? text[locale] : '…'}
                        </li>
                    );
                })}
            </ol>
            {solved.includes('strange') && (
                <ul className="mt-4 grid gap-1 border-2 border-[#351d2d] bg-white px-3 py-2 text-[15px]">
                    {ORDER.rows.map((row) => (
                        <li key={row}>{row}</li>
                    ))}
                </ul>
            )}
        </>
    );
}
