import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { after, bold, In, Wave } from './parts';
import s from './scenes.module.css';

const typed = 'In a classroom the chalkboard is also called a state'.split(' ');

export function Dictation() {
    const t = useTranslations('intro.scene');
    return (
        <>
            <div className={s.ply}>
                <Wave bars={54} className={s.wh} />
            </div>
            <div className={cn(s.c, s.w7, s.cs)} lang="en">
                {typed.map((word, index) => (
                    <span
                        key={index}
                        className={cn(
                            s.ch,
                            s.a,
                            word === 'state' ? s.no : s.ok,
                        )}
                        style={after(0.5 + index * 0.22)}
                    >
                        {word}
                    </span>
                ))}
                <span className={cn(s.ch, s.gv, s.a)} style={after(3.2)}>
                    slate
                </span>
            </div>
            <In d={3.4} className={cn(s.pill, s.dk)}>
                <span>{t.rich('heard', bold)}</span>
            </In>
        </>
    );
}

const said = [
    ['A', '/ə/', s.ok],
    ['clean', '/kliːn/', s.ok],
    ['slate', '/sleɪt/', s.mid],
    ['means', '/miːnz/', s.no],
    ['a', '/ə/', s.ok],
    ['new', '/nuː/', s.ok],
    ['start', '/stɑːrt/', s.ok],
];

export function Shadowing() {
    const t = useTranslations('intro.scene');
    return (
        <div className={cn(s.c, s.w7)}>
            <div className={s.cs} lang="en">
                {said.map(([word, sound, look], index) => (
                    <span
                        key={index}
                        className={cn(s.ch, s.a, look)}
                        style={after(0.2 + index * 0.12)}
                    >
                        {word}
                        <small>{sound}</small>
                    </span>
                ))}
            </div>
            <div className={s.ww}>
                <span>{t('model')}</span>
                <Wave bars={60} className={s.bl} />
            </div>
            <div className={s.ww}>
                <span>{t('you')}</span>
                <Wave bars={60} className={s.pu} quiet={[24, 31]} />
            </div>
            <In d={1.6} className={s.fx}>
                <div>
                    {t.rich('sound', {
                        word: (text) => <b lang="en">{text}</b>,
                        bad: (text) => <b className={s.r}>{text}</b>,
                        good: (text) => <b className={s.g}>{text}</b>,
                    })}
                    <p>{t('mouth')}</p>
                </div>
                <div className={s.rg}>
                    <svg viewBox="0 0 80 80">
                        <circle cx="40" cy="40" r="33" />
                        <circle cx="40" cy="40" r="33" className={s.v} />
                    </svg>
                    <b>86</b>
                </div>
            </In>
        </div>
    );
}
