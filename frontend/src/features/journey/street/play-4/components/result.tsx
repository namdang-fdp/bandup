import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { CLAIM, questions } from '../data/case';
import { sentence } from '../../logic/sentence';
import type { CaseRun } from '../engine/run';

const PORTRAITS = {
    nam: 'nam-nervous',
    hoa: 'hoa-surprised',
    tu: 'tu-shy',
} as const;

export function Result({
    run,
    onAgain,
}: {
    run: CaseRun;
    onAgain: () => void;
}) {
    const t = useTranslations('journey.street');
    const [game] = useState(run.game);
    const { culprit, missed, time } = game;
    const again = questions(culprit).filter(({ id }) => missed[id]);
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    return (
        <section
            aria-label={t('done.title')}
            data-written
            className={`${plate} animate-enter absolute top-1/2 left-[5%] z-20 grid max-h-[86%] w-96 -translate-y-1/2 gap-3.5 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{t('done.title')}</h2>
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
                    <div className="font-medium">
                        <p>
                            {t('ten.known', {
                                name:
                                    culprit === 'nam'
                                        ? 'Nam'
                                        : t(`done.${culprit}`),
                            })}
                        </p>
                        <p
                            lang="en"
                            className="mt-1 text-[15px] line-through decoration-[#d2414b]/70 decoration-[1.5px]"
                        >
                            “{CLAIM[culprit].en}”
                        </p>
                    </div>
                </div>
            </div>
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">{t('done.open')}</h3>
                <p>{t('ten.open')}</p>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">{t('ten.next')}</h3>
                <p>{t('ten.nextText')}</p>
            </div>
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-sm font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                <p>
                    {t('ten.again')}:{' '}
                    {again.length
                        ? again
                              .map(
                                  (question) =>
                                      question.full?.en ??
                                      sentence(question, question.answer),
                              )
                              .join(' ')
                        : t('done.none')}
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
