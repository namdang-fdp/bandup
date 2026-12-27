import { useTranslations } from 'next-intl';
import { Bu } from '@/components/bu';
import { cn } from '@/lib/utils';
import { In, vars } from './parts';
import s from './scenes.module.css';

const parts = [
    { skill: 'LISTENING', minutes: 40, color: '#7ea6ff', score: 6.5 },
    { skill: 'READING', minutes: 60, color: '#7fd8a6', score: 7 },
    { skill: 'WRITING', minutes: 60, color: '#ffc27a', score: 6 },
    { skill: 'SPEAKING', minutes: 12, color: '#c9a4ff', score: 6.5 },
] as const;

export function Whole() {
    const t = useTranslations('intro.scene');
    const content = useTranslations('content');
    return (
        <>
            <In className={s.clk}>
                2<em>:</em>52<em>:</em>00
            </In>
            <div className={s.tl}>
                {parts.map(({ skill, minutes, color }, index) => (
                    <div
                        key={skill}
                        style={{
                            ...vars({
                                '--c': color,
                                '--d': `${0.3 + index * 0.55}s`,
                            }),
                            // The shortest still has to hold its name.
                            flex: Math.max(minutes, 22),
                        }}
                    >
                        <u />
                        <b>{content(`skill.${skill}`)}</b>
                        <span>{t('minutes', { count: minutes })}</span>
                    </div>
                ))}
            </div>
        </>
    );
}

export function Level() {
    const t = useTranslations('intro.scene');
    const content = useTranslations('content');
    return (
        <>
            <div className={cn(s.two, s.mid)}>
                <div className={s.gs}>
                    {parts.map(({ skill, score }, index) => (
                        <In key={skill} d={0.2 + index * 0.25} className={s.c}>
                            <span>{content(`skill.${skill}`)}</span>
                            <b>{score.toFixed(1)}</b>
                        </In>
                    ))}
                </div>
                <In d={1.4} className={s.lv}>
                    <div className={cn(s.hu, s.xl)}>6.5</div>
                    <b className={s.lvn}>{t('level')}</b>
                </In>
            </div>
            <In d={1.7} className={s.ld}>
                <span>
                    B1<small>4.0</small>
                </span>
                <span className={s.on}>
                    B2<small>6.0</small>
                </span>
                <span>
                    C1<small>8.5</small>
                </span>
                <i className={s.me}>
                    <Bu className="w-full" />
                </i>
            </In>
        </>
    );
}
