import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { points, posters, questions, TRACED } from '../data/mission';
import { sentence } from '../../logic/sentence';
import { CARRIED } from '../data/mission';
import type { StreetRun } from '../engine/run';

/** What you have told, who told whom, and what is true. */
export function Clues({ run }: { run: StreetRun }) {
    const t = useTranslations('journey.street.play3');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const [{ solved, posters: papers, card, missed }] = useState(run.mission);
    const told = CARRIED.filter((id) => solved.includes(id));
    const heard = TRACED.filter((id) => solved.includes(id));
    const torn = papers.filter(({ id, torn }) => torn && !posters[id].fact);
    return (
        <div className="grid gap-4">
            <section>
                <h3 className="mb-1.5 text-lg text-[#ba4374]">{t('told')}</h3>
                <ul className="grid gap-1.5">
                    {told.map((id) => (
                        <li
                            key={id}
                            className={`rounded-md px-2 py-1.5 ${missed[id] ? 'bg-[#ffd3e0]' : 'bg-white/70'}`}
                        >
                            {sentence(questions[id], questions[id].answer)}
                            <span className="block text-sm font-medium opacity-75">
                                {questions[id].meaning}
                            </span>
                        </li>
                    ))}
                    {!told.length && (
                        <li className="font-medium opacity-60">
                            {t('nothing')}
                        </li>
                    )}
                </ul>
            </section>
            {heard.length > 0 && (
                <section>
                    <h3 className="mb-1.5 text-lg text-[#ba4374]">
                        {t('chain')}
                    </h3>
                    <ol className="grid gap-1.5 border-l-4 border-[#ba4374]/40 pl-3">
                        {heard.map((id) => (
                            <li key={id}>
                                <span className="text-[#ba4374]">
                                    {questions[id].item[locale]}
                                </span>{' '}
                                <span className="font-medium">
                                    {id === 'doubt'
                                        ? questions.doubt.meaning
                                        : points[id].en}
                                </span>
                            </li>
                        ))}
                    </ol>
                </section>
            )}
            {torn.length > 0 && (
                <section>
                    <h3 className="mb-1.5 text-lg text-[#ba4374]">
                        {t('rumours')}
                    </h3>
                    <ul className="font-medium line-through opacity-70">
                        {torn.map(({ id, stretch }) => (
                            <li key={`${id} ${stretch}`}>{posters[id].en}</li>
                        ))}
                    </ul>
                </section>
            )}
            {card && (
                <figure className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/journey/item-card.webp"
                        alt=""
                        className="h-16 object-contain"
                    />
                    <figcaption className="font-medium">{t('card')}</figcaption>
                </figure>
            )}
        </div>
    );
}
