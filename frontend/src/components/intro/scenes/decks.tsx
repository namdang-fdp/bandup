import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { bold, colors, In, vars } from './parts';
import s from './scenes.module.css';

const decks = [
    ['take up', colors.sun],
    ['commute', colors.pink],
    ['platform', '#351d2d'],
    ['landfill', colors.mint],
    ['look after', colors.lilac],
];

export function Library() {
    return (
        <div className={s.dks}>
            {decks.map(([term, color], index) => {
                const side = index - 2;
                return (
                    <div
                        key={term}
                        className={s.dkk}
                        style={{
                            ...vars({
                                '--d': `${index * 0.09}s`,
                                '--r': `${side * 7}deg`,
                                '--x': `${side * 128}px`,
                                '--y': `${side ** 2 * 11}px`,
                            }),
                            background: color,
                        }}
                    >
                        <i />
                        <i />
                        <b lang="en">{term}</b>
                    </div>
                );
            })}
        </div>
    );
}

const pairs = [
    ['landfill', 'bãi chôn rác', colors.pink],
    ['emission', 'khí thải', colors.sun],
    ['renewable', 'tái tạo được', colors.mint],
    ['commute', 'đi lại hằng ngày', colors.blue],
    ['cut down on', 'cắt giảm', colors.orange],
    ['deadline', 'hạn chót', colors.lilac],
];
const mixed = [0, 3, 1, 4, 2, 5];

export function Match() {
    const t = useTranslations('intro.scene');
    const look = (pair: number) =>
        vars({ '--c': pairs[pair][2], '--d': `${0.5 + pair * 0.4}s` });
    return (
        <>
            <div className={s.mt}>
                <div lang="en">
                    {pairs.map(([term], pair) => (
                        <div key={term} style={look(pair)}>
                            {term}
                        </div>
                    ))}
                </div>
                <div lang="vi">
                    {mixed.map((pair) => (
                        <div key={pair} style={look(pair)}>
                            {pairs[pair][1]}
                        </div>
                    ))}
                </div>
            </div>
            <In d={3} className={cn(s.pill, s.dk)}>
                <span>{t.rich('seconds', bold)}</span>
            </In>
        </>
    );
}

const rows = [
    ['sustainable', 'bền vững'],
    ['shortage', 'sự thiếu hụt'],
    ['take part in', 'tham gia'],
    ['available', 'có sẵn'],
];

export function Paste() {
    return (
        <div className={s.pst}>
            <div className={s.xl}>
                <div className={s.xh}>
                    <i>A</i>
                    <i>B</i>
                </div>
                {rows.map(([term, meaning]) => (
                    <div key={term}>
                        <i lang="en">{term}</i>
                        <i lang="vi">{meaning}</i>
                    </div>
                ))}
            </div>
            <div className={s.cards}>
                {rows.map(([term, meaning], index) => (
                    <div
                        key={term}
                        className={s.c}
                        style={vars({ '--d': `${0.8 + index * 0.22}s` })}
                    >
                        <b lang="en">{term}</b>
                        <span lang="vi">{meaning}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
