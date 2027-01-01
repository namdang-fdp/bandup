import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { sentence } from '../../logic/sentence';
import { confession, QUESTIONS, questionOf } from '../data/talk';
import type { BossRun } from '../engine/run';

const PORTRAITS = {
    nam: 'nam-nervous',
    hoa: 'hoa-surprised',
    tu: 'tu-shy',
} as const;

export function Result({
    run,
    onAgain,
}: {
    run: BossRun;
    onAgain: () => void;
}) {
    const t = useTranslations('journey.street');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const [game] = useState(run.game);
    const { culprit, missed, time } = game;
    const again = QUESTIONS.filter((id) => missed[id]).map((id) => {
        const question = questionOf(culprit, id);
        return question.full?.en ?? sentence(question, question.answer);
    });
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    return (
        <section
            aria-label={t('boss.title')}
            data-written
            className={`${plate} animate-enter absolute top-1/2 left-[5%] z-20 grid max-h-[88%] w-96 -translate-y-1/2 gap-3.5 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{t('boss.title')}</h2>
            <div>
                <h3 className="mb-1.5 text-lg text-[#1d7a72]">
                    {t('done.known')}
                </h3>
                <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={`/journey/${PORTRAITS[culprit]}.webp`}
                        alt=""
                        className={`${plate} size-20 shrink-0 bg-[#d9cbe8] object-cover object-top`}
                    />
                    <p className="font-medium">
                        “
                        {confession(culprit)
                            .map((line) => line[locale])
                            .join(' ')}
                        ”
                    </p>
                </div>
                <ul className="mt-2 grid list-disc gap-1 pl-5 font-medium">
                    <li>{t('boss.music')}</li>
                    <li>{t('boss.papers')}</li>
                </ul>
            </div>
            <div className="flex items-center gap-3 rounded-md bg-[#fbd452] p-3">
                <div>
                    <h3 className="mb-1 text-lg">{t('done.open')}</h3>
                    <p>{t('boss.open')}</p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/journey/item-ticket.webp"
                    alt=""
                    className="w-24 shrink-0 rotate-6"
                />
            </div>
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-sm font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                <p>
                    {t('ten.again')}:{' '}
                    {again.length ? again.join(' ') : t('done.none')}
                </p>
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href="/journey/detective-town"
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
