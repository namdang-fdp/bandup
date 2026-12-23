import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';
import { levels } from '../examples';
import { Level } from './level';

/** ULIS format. Listening is "about 40 minutes", so the total is approximate too. */
export const papers = [
    { key: 'listening', minutes: 40, about: true },
    { key: 'reading', minutes: 60, about: false },
    { key: 'writing', minutes: 60, about: false },
    { key: 'speaking', minutes: 12, about: false },
] as const;

export function Exam() {
    const t = useTranslations('landing.exam');
    return (
        <section id="exam" className="exam">
            <div className="wrap">
                <h2>{t('title')}</h2>
                <p className="lead">{t('lead')}</p>
                <ol className="exam-stair">
                    {papers.map(({ key, minutes, about }, i) => (
                        <li
                            key={key}
                            data-paper={key}
                            style={
                                { '--m': minutes, '--i': i } as CSSProperties
                            }
                        >
                            <h3>{t(`${key}.name`)}</h3>
                            <p className="minutes">
                                {about && <span>{t('about')} </span>}
                                <b>{minutes}</b> <span>{t('minutes')}</span>
                            </p>
                            <p className="parts">{t(`${key}.text`)}</p>
                            <div className="tread" aria-hidden="true" />
                        </li>
                    ))}
                </ol>
                <div className="bands">
                    <p className="lead">{t('average')}</p>
                    <ul>
                        {levels.map(({ level, from, to }) => (
                            <li key={level}>
                                <Level>{level}</Level>
                                <b>
                                    {from} – {to}
                                </b>
                            </li>
                        ))}
                    </ul>
                    <p className="quiet-text">
                        {t('below')}{' '}
                        <a
                            href="https://vstep.vnu.edu.vn/test-format/"
                            rel="noreferrer"
                        >
                            {t('source')}
                        </a>
                    </p>
                </div>
            </div>
        </section>
    );
}
