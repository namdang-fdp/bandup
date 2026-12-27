import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { after, In } from './parts';
import s from './scenes.module.css';

const reviews = [
    { x: 130, d: 0.9, name: 'days3' },
    { x: 290, d: 1.6, name: 'days11' },
    { x: 540, d: 2.4, name: 'month' },
] as const;

/** What is left of a word, with reviews and without. */
export function Curve() {
    const t = useTranslations('intro.scene');
    return (
        <>
            <svg className={s.cu} viewBox="0 0 760 300">
                <path className={s.lo} d="M50 60C80 190 150 250 720 266" />
                <path
                    className={s.hi1}
                    pathLength="1"
                    d="M50 60Q90 110 130 124V60Q200 104 290 124V60Q420 104 540 124V60Q640 84 720 96"
                />
                <g className={s.dots}>
                    {reviews.map(({ x, d }) => (
                        <circle key={x} cx={x} cy="60" r="9" style={after(d)} />
                    ))}
                </g>
                {reviews.map(({ x, name }) => (
                    <text key={x} x={x} y="36">
                        {t(name)}
                    </text>
                ))}
                <text x="715" y="156" className={s.y}>
                    {t('onTime')}
                </text>
                <text x="715" y="222" className={s.z}>
                    {t('once')}
                </text>
            </svg>
            <div className={cn(s.wd, s.a)} style={after(0.2)} lang="en">
                commute
            </div>
        </>
    );
}

export function Both() {
    const t = useTranslations('intro.scene');
    return (
        <div className={cn(s.two, s.mid)}>
            <div className={s.fl}>
                <div className={s.fi}>
                    <div className={s.fa} lang="en">
                        <b>commute</b>
                        <small>/kəˈmjuːt/</small>
                    </div>
                    <div className={cn(s.fa, s.bk)} lang="vi">
                        <b>đi lại hằng ngày</b>
                        <small>đi làm, đi học</small>
                    </div>
                </div>
            </div>
            <div className={cn(s.c, s.ty)}>
                <small>{t('type')}</small>
                <b lang="vi">cắt giảm</b>
                <div className={s.in} lang="en">
                    <span>cut down on</span>
                </div>
                <In d={2.7} className={s.okl}>
                    {t('right')}
                </In>
            </div>
        </div>
    );
}
