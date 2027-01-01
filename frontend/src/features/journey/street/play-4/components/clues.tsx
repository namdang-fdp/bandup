import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { NAMES } from '../../../data/cast';
import { SUSPECTS } from '../../../data/types';
import { CLAIM } from '../data/case';
import type { CaseRun } from '../engine/run';
import { Transcript } from './listening';
import { Note, Paper } from './papers';

/** What each of them said, with the paper next to it, and all that came later. */
export function Clues({ run }: { run: CaseRun }) {
    const t = useTranslations('journey.street.ten');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const [game] = useState(run.game);
    const { culprit, solved } = game;
    const calls = ['call', 'fill', 'done'].includes(game.segment);
    return (
        <div className="grid gap-3">
            {SUSPECTS.map((who) => {
                const broken = who === culprit && game.placed.includes(who);
                return (
                    <section key={who} className="grid gap-1.5">
                        <h3 className="text-sm text-[#ba4374]">{NAMES[who]}</h3>
                        <p
                            lang="en"
                            className={`leading-snug font-medium ${broken ? 'line-through decoration-[#d2414b]/70 decoration-[1.5px]' : ''}`}
                        >
                            “{CLAIM[who].en}”
                        </p>
                        {locale === 'vi' && (
                            <p className="text-sm font-medium opacity-70">
                                {CLAIM[who].vi}
                            </p>
                        )}
                        {game.papers.includes(who) && (
                            <Paper who={who} culprit={culprit} small />
                        )}
                    </section>
                );
            })}
            {solved.includes('camera') && (
                <figure className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={`/journey/cam-${culprit}.webp`}
                        alt=""
                        className="h-20 rounded border-2 border-[#351d2d]"
                    />
                    <figcaption className="text-sm">{t('camera')}</figcaption>
                </figure>
            )}
            {solved.includes('two') && <Note culprit={culprit} small />}
            {calls && <Transcript run={run} />}
        </div>
    );
}
