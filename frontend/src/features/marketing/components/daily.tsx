import { ArrowRight, Check, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';
import { features, type FeatureKey } from '../features';

const WAVE = [
    8, 14, 22, 12, 26, 18, 10, 24, 16, 28, 12, 20, 9, 17, 25, 11, 19, 7,
];

/** A small piece of each screen, from design/screens/Main.dc.html. No scores: nobody has sat these yet. */
function Piece({ of }: { of: FeatureKey }) {
    const t = useTranslations('landing.daily');
    switch (of) {
        case 'vocabulary':
            return (
                <div className="piece words">
                    <p>
                        <b lang="en">commute</b>
                        <ArrowRight aria-hidden="true" />
                        <span lang="vi">đi lại</span>
                    </p>
                    <p>
                        <b lang="vi">đi lại</b>
                        <ArrowRight aria-hidden="true" />
                        <span lang="en" className="typing">
                            comm
                        </span>
                    </p>
                </div>
            );
        case 'reading':
            return (
                <div className="piece">
                    <p lang="en" className="ask">
                        Where are the speakers?
                    </p>
                    <p lang="en" className="option right">
                        <Check aria-hidden="true" />
                        At an airport
                    </p>
                    <p lang="en" className="option">
                        At a train station
                    </p>
                    <p className="quiet-text">{t('reading.why')}</p>
                </div>
            );
        case 'writing':
            return (
                <div className="piece">
                    <p className="clock">
                        <b>38:12</b>
                        <span>{t('writing.task')}</span>
                    </p>
                    <div className="bar" />
                    <p className="quiet-text">
                        {t('writing.words', { count: 186 })}
                    </p>
                </div>
            );
        case 'speaking':
            return (
                <div className="piece">
                    <p className="quiet-text">{t('speaking.part')}</p>
                    <p lang="en" className="ask">
                        What do you like most about your hometown?
                    </p>
                    <div className="wave" aria-hidden="true">
                        {WAVE.map((height, i) => (
                            <i key={i} style={{ height: height * 1.6 }} />
                        ))}
                    </div>
                </div>
            );
        case 'mock':
            return (
                <div className="piece">
                    <p className="clock">
                        <b>41:07</b>
                        <span>{t('mock.part')}</span>
                    </p>
                    <div className="numbers" aria-hidden="true">
                        {Array.from({ length: 10 }, (_, i) => (
                            <i
                                key={i}
                                data-state={
                                    i === 3 ? 'flag' : i < 7 ? 'done' : 'open'
                                }
                            >
                                {i === 3 ? <Flag /> : i + 11}
                            </i>
                        ))}
                    </div>
                    <p className="quiet-text">{t('mock.done')}</p>
                </div>
            );
    }
}

export function Daily() {
    const t = useTranslations('landing.daily');
    const soon = useTranslations('landing')('soon');
    return (
        <section id="daily" className="daily">
            <div className="wrap">
                <h2>{t('title')}</h2>
                <ol>
                    {features.map(({ key, ready }, i) => (
                        <li
                            key={key}
                            data-feature={key}
                            style={{ '--i': i } as CSSProperties}
                        >
                            <p className="strip">
                                {t(`${key}.name`)}
                                {!ready && <span className="soon">{soon}</span>}
                            </p>
                            <div className="daily-body">
                                <div>
                                    <h3>{t(`${key}.title`)}</h3>
                                    <p className="lead">{t(`${key}.text`)}</p>
                                </div>
                                <Piece of={key} />
                            </div>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
