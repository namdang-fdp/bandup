import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { questions } from '../data/mission';
import { sentence } from '../../logic/sentence';
import type { NamRun } from '../engine/run';

export function Result({ run, onAgain }: { run: NamRun; onAgain: () => void }) {
    const t = useTranslations('journey.street');
    const [mission] = useState(run.mission);
    const again = questions.filter(({ id }) => mission.missed[id]);
    const minutes = Math.floor(mission.time / 60);
    const seconds = String(Math.floor(mission.time % 60)).padStart(2, '0');
    return (
        <section
            aria-label={t('done.title')}
            data-written
            className={`${plate} animate-enter absolute top-1/2 right-[6%] z-20 grid max-h-[86%] w-96 -translate-y-1/2 gap-4 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{t('done.title')}</h2>
            <div>
                <h3 className="mb-1 text-lg text-[#1d7a72]">
                    {t('done.known')}
                </h3>
                <p className="font-medium">{t('done.knownText')}</p>
            </div>
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">{t('done.open')}</h3>
                <ul className="grid list-disc gap-1 pl-5">
                    <li>{t('done.open1')}</li>
                    <li>{t('done.open2')}</li>
                </ul>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">
                    {t('done.next')}
                </h3>
                <p className="mb-2 font-medium">{t('done.nextText')}</p>
                <div className="grid grid-cols-2 gap-3 text-center">
                    {(
                        [
                            ['hoa', 'hoa-chatty'],
                            ['tu', 'tu-proud'],
                        ] as const
                    ).map(([who, picture]) => (
                        <figure
                            key={who}
                            className={`${plate} overflow-hidden bg-[#d9cbe8]`}
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={`/journey/${picture}.webp`}
                                alt=""
                                className="h-28 w-full object-cover object-top"
                            />
                            <figcaption className="bg-white py-1.5">
                                {t(`done.${who}`)}
                            </figcaption>
                        </figure>
                    ))}
                </div>
            </div>
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-sm font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                <p>
                    {t('done.again')}:{' '}
                    {again.length
                        ? again
                              .map((question) =>
                                  sentence(question, question.answer),
                              )
                              .join(' ')
                        : t('done.none')}
                </p>
            </div>
            <div className="flex flex-wrap gap-3">
                <button
                    type="button"
                    autoFocus
                    onClick={onAgain}
                    className={`${button} bg-[#ba4374] text-white`}
                >
                    {t('restart')}
                </button>
                <Link
                    href="/journey/detective-town"
                    className={`${button} bg-white`}
                >
                    {t('back')}
                </Link>
            </div>
        </section>
    );
}
