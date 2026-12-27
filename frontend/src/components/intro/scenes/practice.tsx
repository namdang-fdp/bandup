import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { after, In, Scores } from './parts';
import s from './scenes.module.css';

export function Answer() {
    const t = useTranslations('intro.scene');
    return (
        <>
            <div className={cn(s.c, s.w5)}>
                <p className={s.qs} lang="en">
                    Why did the family move to the coast?
                </p>
                <div className={s.ans} lang="en">
                    <div className={s.an}>
                        <b>A</b>To open a small hotel
                    </div>
                    <div className={cn(s.an, s.bad)} style={after(0.5)}>
                        <b>B</b>To be closer to work
                    </div>
                    <div className={cn(s.an, s.good)} style={after(1.1)}>
                        <b>C</b>For their daughter’s health
                    </div>
                </div>
            </div>
            <In d={1.7} className={cn(s.c, s.w5, s.ex)}>
                <b>{t('why')}</b>
                <p>
                    {t.rich('reason', {
                        mark: (text) => <mark lang="en">{text}</mark>,
                    })}
                </p>
            </In>
        </>
    );
}

const wrong = [3, 9, 14, 17, 22, 28, 31, 36];
const sure = [9, 22, 31];

export function Sure() {
    const t = useTranslations('intro.scene');
    return (
        <>
            <div className={cn(s.c, s.grid40)}>
                {Array.from({ length: 40 }, (_, cell) => (
                    <i
                        key={cell}
                        className={cn(
                            wrong.includes(cell) && s.x,
                            sure.includes(cell) && s.s,
                        )}
                        style={after(cell * 0.03)}
                    >
                        {cell + 1}
                    </i>
                ))}
            </div>
            <In d={2} className={cn(s.pill, s.dk)}>
                {t('sure')}
                <b>{sure.length}</b>
            </In>
        </>
    );
}

/** A word that was wrong, and what it should be. */
function Fix({ from, to, d }: { from: string; to: string; d: number }) {
    return (
        <>
            <s style={after(d)}>{from}</s>
            <ins className={s.a} style={after(d + 0.4)}>
                {to}
            </ins>
        </>
    );
}

export function Essay() {
    return (
        <div className={s.two}>
            <div className={cn(s.c, s.es)} lang="en">
                <p>
                    Nowadays, many people{' '}
                    <Fix from="prefers" to="prefer" d={0.4} /> to live in big
                    cities. There are <Fix from="much" to="many" d={1.1} />{' '}
                    reasons for this trend, such as better jobs and schools.
                </p>
                <p>
                    However, city life <Fix from="make" to="makes" d={1.8} />{' '}
                    people tired.
                </p>
            </div>
            <Scores
                d={2.5}
                total={6.5}
                parts={[
                    ['task', 7],
                    ['order', 6.5],
                    ['words', 6.5],
                    ['grammar', 6],
                ]}
            />
        </div>
    );
}
