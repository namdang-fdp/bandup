'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Languages, Target } from 'lucide-react';
import { useAccount, useAction, type ProfileDraft } from './session';
import { useUpdateProfile } from '../hooks/use-identity';
import { Workspace } from './workspace';
import { Language, Logo } from './controls';
import { levels, validGoal, validZone } from '../schemas/identity';

export function Goal() {
    return <ProfileForm onboarding />;
}
export function Profile() {
    return <ProfileForm onboarding={false} />;
}

function ProfileForm({ onboarding }: { onboarding: boolean }) {
    const { mutateAsync: save } = useUpdateProfile();
    const { pending, run, feedback } = useAction();
    const { profile, t, signOut } = useAccount();
    const [draft, setDraft] = useState(profile);
    const [saved, setSaved] = useState(false);
    const [invalid, setInvalid] = useState(false);
    const router = useRouter();
    const change = (values: Partial<ProfileDraft>) => {
        setSaved(false);
        setInvalid(false);
        setDraft({ ...draft, ...values });
    };
    const isVstep = draft.exam === 'VSTEP';
    const goalValid = validGoal(draft.exam, draft.level);
    const zoneValid = validZone(draft.zone);
    const form = (
        <form
            className="stack"
            onSubmit={(e) => {
                e.preventDefault();
                if (!goalValid || !zoneValid || !draft.name.trim()) {
                    setInvalid(true);
                    return;
                }
                void run(async () => {
                    await save({
                        displayName: draft.name.trim(),
                        targetExam: draft.exam || null,
                        targetLevel: draft.level || null,
                        examDate: draft.date || null,
                        timezone: draft.zone,
                        explanationLocale: draft.explanation,
                    });
                    setSaved(true);
                    if (onboarding) router.push('/account');
                });
            }}
        >
            {!onboarding && (
                <section className="panel person">
                    <span className="avatar">
                        {profile.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                        <h2>{profile.name}</h2>
                    </div>
                    <Link href="/account/security" className="outline-action">
                        {t('accountSecurity')}
                        <ArrowRight size={17} />
                    </Link>
                </section>
            )}
            {!onboarding && !profile.exam && (
                <section className="panel">
                    <h2>{t('whatSYourTargetLevel')}</h2>
                    <p>{t('chooseYourExamAndTargetYou')}</p>
                    <Link href="/account/goal">{t('setAGoal')}</Link>
                </section>
            )}
            <div className="cards">
                <section className="panel">
                    <h2 className="inline">
                        <span className="tile">
                            <Target />
                        </span>
                        {t('studyGoal')}
                    </h2>
                    <label>
                        {t('exam')}
                        <select
                            className="field"
                            value={draft.exam}
                            onChange={(e) =>
                                change({
                                    exam: e.target
                                        .value as ProfileDraft['exam'],
                                    level: '',
                                })
                            }
                        >
                            <option value="">{t('notSet')}</option>
                            <option>VSTEP</option>
                            <option>IELTS</option>
                        </select>
                    </label>
                    {isVstep && (
                        <fieldset>
                            <legend>{t('targetLevel')}</legend>
                            <div
                                className={
                                    onboarding ? 'level-cards' : 'segments'
                                }
                            >
                                {levels.VSTEP.map((level, index) => (
                                    <button
                                        key={level}
                                        type="button"
                                        aria-pressed={level === draft.level}
                                        onClick={() => change({ level })}
                                    >
                                        {level}
                                        {onboarding && (
                                            <small>
                                                {
                                                    [
                                                        '4.0 – 5.5',
                                                        '6.0 – 8.0',
                                                        '8.5 – 10',
                                                    ][index]
                                                }
                                            </small>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                    )}
                    {draft.exam === 'IELTS' && (
                        <label>
                            {t('targetBand')}
                            <select
                                className="field"
                                value={draft.level}
                                onChange={(e) =>
                                    change({ level: e.target.value })
                                }
                            >
                                <option value="">{t('selectABand')}</option>
                                {levels.IELTS.map((level) => (
                                    <option key={level}>{level}</option>
                                ))}
                            </select>
                        </label>
                    )}
                    {invalid && !goalValid && (
                        <small role="alert">
                            {t('chooseATargetLevelOrBand')}
                        </small>
                    )}
                    <label>
                        {t('examDate')}
                        <input
                            className="field"
                            type="date"
                            min="2000-01-01"
                            max="2100-12-31"
                            value={draft.date}
                            onChange={(e) => change({ date: e.target.value })}
                        />
                    </label>
                    {!onboarding && profile.exam && (
                        <Link href="/account/goal">
                            {t('setAGoalStepByStep')}
                        </Link>
                    )}
                </section>
                <section className="panel">
                    <h2 className="inline">
                        <span className="tile blue">
                            <Languages />
                        </span>
                        {t('personalDetails')}
                    </h2>
                    <label>
                        {t('displayName')}
                        <input
                            className="field"
                            required
                            pattern=".*\S.*"
                            value={draft.name}
                            maxLength={128}
                            onChange={(e) => change({ name: e.target.value })}
                        />
                    </label>
                    <label>
                        {t('timeZone')}
                        <input
                            className="field"
                            list="zones"
                            value={draft.zone}
                            onChange={(e) => change({ zone: e.target.value })}
                        />
                    </label>
                    <datalist id="zones">
                        {[
                            'Asia/Ho_Chi_Minh',
                            'Asia/Bangkok',
                            'Asia/Tokyo',
                            'Europe/London',
                            'America/New_York',
                            'UTC',
                        ].map((zone) => (
                            <option key={zone}>{zone}</option>
                        ))}
                    </datalist>
                    {invalid && !zoneValid && (
                        <small role="alert">{t('invalidTimeZone')}</small>
                    )}
                    <Language />
                    <fieldset>
                        <legend>{t('aiExplanationsIn')}</legend>
                        <div className="segments">
                            {(['vi', 'en'] as const).map((lang) => (
                                <button
                                    key={lang}
                                    type="button"
                                    aria-pressed={draft.explanation === lang}
                                    onClick={() =>
                                        change({ explanation: lang })
                                    }
                                >
                                    {lang === 'vi' ? 'Tiếng Việt' : 'English'}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                </section>
            </div>
            {feedback}
            {saved && (
                <p role="status" className="success">
                    {t('changesSaved')}
                </p>
            )}
            <div className="actions">
                {onboarding ? (
                    <Link href="/account">{t('skip')}</Link>
                ) : (
                    <>
                        <button
                            type="button"
                            onClick={signOut}
                            className="text-action"
                        >
                            {t('signOut')}
                        </button>
                        <button
                            className="outline-action"
                            type="button"
                            onClick={() => change(profile)}
                        >
                            {t('cancel')}
                        </button>
                    </>
                )}
                <button disabled={pending} className="primary">
                    {onboarding ? t('finish') : t('saveChanges')}
                </button>
            </div>
        </form>
    );
    if (!onboarding) return <Workspace title={t('settings')}>{form}</Workspace>;
    return (
        <main className="account-body">
            <header className="between">
                <Logo />
                <strong>{t('22Goal')}</strong>
            </header>
            <div className="inline">
                <Image src="/bu-hello.svg" width={90} height={90} alt="" />
                <h1>{t('letSSetAGoal')}</h1>
            </div>
            {form}
        </main>
    );
}
