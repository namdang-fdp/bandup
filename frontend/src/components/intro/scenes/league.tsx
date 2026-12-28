import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { DivisionMedal } from '@/components/medal';
import { cn } from '@/lib/utils';
import { colors, Face, In, vars } from './parts';
import s from './scenes.module.css';

/** The learner starts last, as the stylesheet knows, and passes two. */
const board = [
    { name: 'Quang', color: colors.mint, xp: 412 },
    { name: 'Hà', color: colors.sun, xp: 398 },
    { name: null, color: colors.pink, xp: 385 },
    { name: 'Tú', color: colors.blue, xp: 371, from: -87 },
    { name: 'Mai', color: colors.lilac, xp: 356, from: -59 },
];

export function Race() {
    const t = useTranslations('intro.scene');
    const league = useTranslations('league');
    return (
        <div className={s.lb2}>
            {board.map(({ name, color, xp, from }, index) => (
                <Fragment key={xp}>
                    {index === 3 && (
                        <div className={s.ln}>{league('line.UP')}</div>
                    )}
                    <div className={s.rwk}>
                        <em>{index + 4}</em>
                        <div
                            className={cn(s.lr, !name && s.you, from && s.dn)}
                            style={vars({ '--f': `${from ?? 0}px` })}
                        >
                            <Face color={color} />
                            <span>{name ?? t('you')}</span>
                            {name ? (
                                <b>{xp} XP</b>
                            ) : (
                                <b className={s.xs}>
                                    <span>340 XP</span>
                                    <span>{xp} XP</span>
                                </b>
                            )}
                        </div>
                    </div>
                </Fragment>
            ))}
        </div>
    );
}

export function Divisions() {
    const t = useTranslations('league.division');
    return (
        <div className={s.mds}>
            {(['BRONZE', 'SILVER', 'GOLD'] as const).map((division, index) => (
                <In key={division} d={index * 0.45}>
                    <DivisionMedal division={division} className={s.medal} />
                    <b>{t(division)}</b>
                </In>
            ))}
        </div>
    );
}

const earned = { card: 1, sentence: 2, question: 3, essay: 40 } as const;

export function Xp() {
    const t = useTranslations('intro.scene.xp');
    return (
        <div className={s.xps}>
            {(Object.keys(earned) as (keyof typeof earned)[]).map(
                (name, index) => (
                    <In key={name} d={index * 0.3}>
                        <b>+{earned[name]}</b>
                        <span>{t(name)}</span>
                    </In>
                ),
            )}
        </div>
    );
}
