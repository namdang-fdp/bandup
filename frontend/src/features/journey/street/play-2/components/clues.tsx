import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { NAM_SAYS, slip, timeline } from '../data/mission';
import { NAMES } from '../../../data/cast';
import { night } from '../data/night';
import type { NamRun } from '../engine/run';
import { Statements } from './radio';

/** What you have found, and the evening as far as you know it. */
export function Clues({ run }: { run: NamRun }) {
    const t = useTranslations('journey.street');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const [{ slip: taken, segment, solved }] = useState(run.mission);
    return (
        <>
            {run.night.on && <Tonight run={run} />}
            <div className="flex items-start gap-4">
                <figure className="w-24 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/journey/item-card.webp"
                        alt=""
                        className="h-24 w-full object-contain"
                    />
                    <figcaption className="text-sm">
                        {t('card')}
                        <span className="block font-medium opacity-75">
                            {t('cardNote')}
                        </span>
                    </figcaption>
                </figure>
                {taken && <Slip meaning={segment !== 'trail'} />}
            </div>
            <h2 className="mt-5 text-2xl">{t('timeline')}</h2>
            <p className="mt-1 mb-3 text-sm font-medium opacity-75">
                {t('timelineNote')}
            </p>
            <ol className="grid gap-2 border-l-4 border-[#ba4374]/40 pl-4">
                {timeline.map(({ time, text, from, open }) => {
                    const known = !from || solved.includes(from);
                    return (
                        <li
                            key={text.en}
                            className={`relative before:absolute before:top-1.5 before:-left-[1.45rem] before:size-3 before:rounded-full before:border-2 before:border-[#351d2d] ${known ? 'before:bg-[#ba4374]' : 'opacity-55 before:bg-[#fff4e6]'} ${open ? 'rounded-md bg-[#fbd452] px-2 py-1.5 text-lg' : ''}`}
                        >
                            <span className="mr-2 text-[#ba4374]">
                                {time[locale]}
                            </span>
                            <span className={open ? '' : 'font-medium'}>
                                {known ? text[locale] : t('unknown')}
                            </span>
                            {known && !open && (
                                <span
                                    className={`ml-2 rounded px-1.5 text-xs whitespace-nowrap ${from ? 'bg-[#bfe5df]' : 'bg-[#ffd3e0]'}`}
                                >
                                    {from ? NAM_SAYS[locale] : t('buSaw')}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </>
    );
}

/** Whom you look for. Only in English, until you have found them. */
function Tonight({ run }: { run: NamRun }) {
    const t = useTranslations('journey.street.night');
    const { step, pinned } = run.night.night;
    const told = (['hoa', 'tu'] as const).filter(
        (who) => who === 'hoa' || step !== 'hoa',
    );
    return (
        <div className="mb-5 grid gap-3">
            {Object.keys(pinned).length > 0 && (
                <div>
                    <h3 className="mb-2 text-lg">{t('said')}</h3>
                    <Statements run={run} />
                </div>
            )}
            {told.map((who) => (
                <div
                    key={who}
                    className={`rounded-md p-3 ${step === who ? 'bg-[#fbd452]' : 'bg-white/60'}`}
                >
                    <h3 className="text-sm text-[#ba4374]">{NAMES[who]}</h3>
                    <p className="text-lg">{night.clue[who].en}</p>
                    {step !== who && (
                        <p lang="vi" className="font-medium">
                            {night.clue[who].vi}
                        </p>
                    )}
                </div>
            ))}
        </div>
    );
}

export function Slip({ meaning = true }: { meaning?: boolean }) {
    const t = useTranslations('journey.street');
    return (
        <div className="rotate-[-1.2deg] rounded-sm border-2 border-[#351d2d] bg-white px-4 py-3 font-bold text-[#351d2d] shadow-[0_4px_0_#351d2d]">
            <h3 className="mb-1.5 text-sm tracking-wide text-[#ba4374]">
                {t('slip')}
            </h3>
            {slip.map(({ en, vi }) => (
                <p key={en} className="text-lg leading-snug">
                    {en}
                    {meaning && (
                        <span
                            lang="vi"
                            className="block text-sm font-medium opacity-70"
                        >
                            {vi}
                        </span>
                    )}
                </p>
            ))}
        </div>
    );
}
