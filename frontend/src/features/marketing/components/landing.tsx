import { useTranslations } from 'next-intl';
import { draft, levels } from '../examples';
import { fontVariables } from '../fonts';
import '../landing.css';
import { AccountButton, SignInLink } from './account-links';
import { Climb } from './climb';
import { Daily } from './daily';
import { Ending, Footer } from './ending';
import { Exam } from './exam';
import { Header } from './header';
import { Level } from './level';
import { TryIt } from './try-it';

/** The home page: one climb from the street to C1, then how to get there. */
export function Landing({
    signedIn,
    language,
}: {
    signedIn: boolean;
    language: React.ReactNode;
}) {
    const t = useTranslations('landing');
    const c = useTranslations('landing.climb');
    const w = useTranslations('landing.try');
    return (
        <div className={`landing ${fontVariables}`}>
            <Header signedIn={signedIn} language={language} />
            <main>
                <Climb
                    label={c('label')}
                    stops={[
                        <div key="street" className="hero">
                            <h1>{c.rich('title', { br: () => <br /> })}</h1>
                            <p className="lead">{c('lead')}</p>
                            <div className="actions">
                                <AccountButton signedIn={signedIn} />
                                <a href="#climb" className="quiet follow">
                                    {c('follow')}
                                </a>
                                {!signedIn && (
                                    <SignInLink className="quiet md:hidden!" />
                                )}
                            </div>
                            <p className="status">{t('status')}</p>
                        </div>,
                        ...levels.map(({ key, level, from, to, en, vi }) => (
                            <div key={key}>
                                <h2>{c(key)}</h2>
                                <div className="card">
                                    {key === 'b1' && (
                                        <p className="draft">
                                            <span>{c('draft')}</span>
                                            <span lang="en">{draft}</span>
                                        </p>
                                    )}
                                    <p className="tag">
                                        <Level>{level}</Level>
                                        {c('average', { from, to })}
                                    </p>
                                    <p lang="en" className="sentence">
                                        {en}
                                    </p>
                                    <p lang="vi" className="quiet-text">
                                        {vi}
                                    </p>
                                </div>
                            </div>
                        )),
                    ]}
                />
                <TryIt
                    text={{
                        title: w('title'),
                        lead: w('lead'),
                        answer: w('answer'),
                        submit: w('submit'),
                        empty: w('empty'),
                        again: w('again'),
                        praise: w('praise'),
                        b2: w('b2'),
                        c1: w('c1'),
                        note: w('note'),
                        soon: t('soon'),
                    }}
                />
                <Daily />
                <Exam />
                <Ending signedIn={signedIn} />
            </main>
            <Footer signedIn={signedIn} />
        </div>
    );
}
