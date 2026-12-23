import { useTranslations } from 'next-intl';
import type { CSSProperties, ReactNode } from 'react';
import { draft, levels } from '../examples';
import { fontVariables } from '../fonts';
import '../landing.css';
import { SignInLink, StartButton } from './account-links';
import { Climb } from './climb';
import { Daily } from './daily';
import { Ending, Footer } from './ending';
import { Exam } from './exam';
import { FlipWords } from './flip-words';
import { Header } from './header';
import { Level } from './level';
import { Words } from './words';

const skills = ['listening', 'reading', 'writing', 'speaking'] as const;

/** The home page: one climb from the street to C1, then how to get there. */
export function Landing({
    signedIn,
    language,
}: {
    signedIn: boolean;
    language: ReactNode;
}) {
    const c = useTranslations('landing.climb');
    return (
        <div className={`landing ${fontVariables}`}>
            <Header signedIn={signedIn} language={language} />
            <main>
                <Climb
                    label={c('label')}
                    stops={[
                        <div key="street" className="hero">
                            <h1 aria-label={c('name')}>
                                {c.rich('title', {
                                    br: () => <br />,
                                    flip: () => (
                                        <FlipWords
                                            words={[
                                                { text: c('steps') },
                                                ...levels.map(({ level }) => ({
                                                    text: c('level', {
                                                        level,
                                                    }),
                                                    level,
                                                })),
                                            ]}
                                        />
                                    ),
                                })}
                            </h1>
                            <p className="lead">
                                {c.rich('lead', {
                                    br: () => <br />,
                                    ...Object.fromEntries(
                                        skills.map((skill, i) => [
                                            skill,
                                            (said: ReactNode) => (
                                                <mark
                                                    data-skill={skill}
                                                    style={
                                                        {
                                                            '--d': i,
                                                        } as CSSProperties
                                                    }
                                                >
                                                    {said}
                                                </mark>
                                            ),
                                        ]),
                                    ),
                                })}
                            </p>
                            <div className="actions">
                                <StartButton signedIn={signedIn} />
                                <a href="#climb" className="quiet follow">
                                    {c('follow')}
                                </a>
                                {!signedIn && (
                                    <SignInLink className="quiet md:hidden!" />
                                )}
                            </div>
                        </div>,
                        ...levels.map(({ key, level, en, vi }) => (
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
                <Words />
                <Daily />
                <Exam />
                <Ending signedIn={signedIn} />
            </main>
            <Footer signedIn={signedIn} />
        </div>
    );
}
