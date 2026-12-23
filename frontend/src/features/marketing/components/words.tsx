import { useTranslations } from 'next-intl';
import { kept } from '../examples';

const moments = ['today', 'after', 'tomorrow', 'later'] as const;

/** What is written on each note. */
function Note({ at }: { at: (typeof moments)[number] }) {
    switch (at) {
        case 'today':
            return (
                <p lang="en" className="sentence">
                    {kept.missing}
                </p>
            );
        case 'after':
            return (
                <p className="pair">
                    <b lang="en">{kept.phrase}</b>
                    <span lang="vi">{kept.meaning}</span>
                </p>
            );
        case 'tomorrow':
            return (
                <p className="pair">
                    <span lang="vi">{kept.meaning}</span>
                    <b lang="en" className="typing">
                        {kept.typed}
                    </b>
                </p>
            );
        case 'later':
            return (
                <p lang="en" className="sentence">
                    {kept.later}
                </p>
            );
    }
}

/** One missing word, from not knowing it to using it, hung on the string of lights from the hill. */
export function Words() {
    const t = useTranslations('landing.words');
    return (
        <section id="words" className="words">
            <div className="wrap">
                <h2>{t('title')}</h2>
                <p className="lead">{t('lead')}</p>
            </div>
            <ol className="lights">
                {moments.map((at) => (
                    <li key={at} data-at={at}>
                        <svg
                            viewBox="0 0 100 44"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                        >
                            <path d="M0 4Q50 76 100 4" />
                        </svg>
                        <i className="bulb" />
                        <i className="bulb" />
                        <div className="note">
                            <h3>{t(`${at}.when`)}</h3>
                            <Note at={at} />
                            <p>{t(`${at}.text`)}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </section>
    );
}
