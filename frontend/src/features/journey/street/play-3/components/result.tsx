import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { sentence } from '../../logic/sentence';
import { ORDER, questions, whispers } from '../data/mission';
import { ALL_WORDS } from '../logic/mission';
import type { StreetRun } from '../engine/run';

/** What you know, what you do not know, and where to go next. */
export function Result({
    run,
    onAgain,
}: {
    run: StreetRun;
    onAgain: () => void;
}) {
    const t = useTranslations('journey.street');
    const [mission] = useState(run.mission);
    const again = ORDER.filter((id) => mission.missed[id]);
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
                <p className="font-medium">{t('play3.known')}</p>
            </div>
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">{t('done.open')}</h3>
                <ul className="grid list-disc gap-1 pl-5">
                    <li>{t('play3.open1')}</li>
                    <li>{t('play3.open2')}</li>
                </ul>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">
                    {t('play3.next')}
                </h3>
                <p className="font-medium">{t('play3.nextText')}</p>
            </div>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-sm">
                {(
                    [
                        [t('done.time'), `${minutes}:${seconds}`],
                        [t('play3.kept'), `${mission.kept}/${ALL_WORDS}`],
                        [
                            t('play3.believed'),
                            `${mission.spread}/${whispers.length}`,
                        ],
                    ] as const
                ).map(([name, value]) => (
                    <div key={name} className="contents">
                        <dt className="font-medium">{name}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            {again.length > 0 && (
                <p className="text-sm font-medium">
                    {t('play3.again')}:{' '}
                    {again
                        .map((id) =>
                            sentence(questions[id], questions[id].answer),
                        )
                        .join(' ')}
                </p>
            )}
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
