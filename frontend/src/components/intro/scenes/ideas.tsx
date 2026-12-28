import { useTranslations } from 'next-intl';
import { Bu } from '@/components/bu';
import { cn } from '@/lib/utils';
import { after, In } from './parts';
import s from './scenes.module.css';

/** A Vietnamese word that turns into the English one. */
function Swap({ from, to, d }: { from: string; to: string; d: number }) {
    return (
        <span className={s.sw2} style={after(d)}>
            <span lang="vi">{from}</span>
            <span>{to}</span>
        </span>
    );
}

export function Swaps() {
    return (
        <>
            <div className={s.big2} lang="en">
                Factories <Swap from="thải ra" to="release" d={0.9} /> a lot of
                smoke, so the <Swap from="không khí" to="air" d={1.7} /> in my
                city is{' '}
                <Swap from="ô nhiễm nặng" to="heavily polluted" d={2.5} />.
            </div>
            <In d={3.4} className={s.bub}>
                <Bu className="w-full" />
            </In>
        </>
    );
}

const levels = [
    ['wrote', 'The air is bad and people are sick.'],
    ['sample', 'The polluted air makes many people sick.'],
    ['up', 'Air pollution has taken a serious toll on public health.'],
] as const;

export function Up() {
    const t = useTranslations('intro.scene');
    return (
        <div className={s.st3}>
            {levels.map(([name, sentence], index) => (
                <In key={name} d={index * 0.7}>
                    <b>{t(name)}</b>
                    <p lang="en">{sentence}</p>
                </In>
            ))}
        </div>
    );
}

export function Again() {
    const t = useTranslations('intro.scene');
    return (
        <>
            <div className={cn(s.two, s.mid)}>
                <In className={cn(s.c, s.nt)}>
                    <small>{t('first')}</small>
                    <p lang="en">
                        We should{' '}
                        <span className={s.gp} lang="vi">
                            giảm
                        </span>{' '}
                        plastic and{' '}
                        <span className={s.gp} lang="vi">
                            tái chế
                        </span>{' '}
                        more.
                    </p>
                </In>
                <In d={1} className={cn(s.c, s.nt)}>
                    <small>{t('second')}</small>
                    <p lang="en">
                        We should <span className={s.gd2}>reduce</span> plastic
                        and <span className={s.gd2}>recycle</span> more.
                    </p>
                </In>
            </div>
            <In d={1.9} className={cn(s.pill, s.dk)}>
                {t('unstuck')}
            </In>
        </>
    );
}
