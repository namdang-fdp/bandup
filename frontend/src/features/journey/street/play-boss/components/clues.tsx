import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { NAMES } from '../../../data/cast';
import { STATEMENTS } from '../../../data/culprit';
import { SUSPECTS } from '../../../data/types';
import { Note, Paper } from '../../play-4/components/papers';
import type { BossRun } from '../engine/run';

/** What they really said, word for word, and everything from ten past eight. */
export function Clues({ run }: { run: BossRun }) {
    const t = useTranslations('journey.street.ten');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const [{ culprit }] = useState(run.game);
    return (
        <div className="grid gap-4">
            {SUSPECTS.map((who) => (
                <section key={who} className="grid gap-1.5">
                    <h3 className="text-sm text-[#ba4374]">{NAMES[who]}</h3>
                    <ul className="grid gap-1 leading-snug font-medium">
                        {STATEMENTS[who].map(({ en, vi }) => (
                            <li key={en}>
                                <span lang="en">“{en}”</span>
                                {locale === 'vi' && (
                                    <span className="block text-sm opacity-65">
                                        {vi}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                    <Paper who={who} culprit={culprit} small />
                </section>
            ))}
            <figure className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={`/journey/cam-${culprit}.webp`}
                    alt=""
                    className="h-20 rounded border-2 border-[#351d2d]"
                />
                <figcaption className="text-sm">{t('camera')}</figcaption>
            </figure>
            <Note culprit={culprit} small />
        </div>
    );
}
