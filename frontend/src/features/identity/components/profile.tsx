'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Languages, Target } from 'lucide-react';
import { useIdentity, type ProfileDraft } from './preview';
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
    const { profile, setProfile, t, signOut } = useIdentity();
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
                setProfile({ ...draft, name: draft.name.trim() });
                setSaved(true);
                if (onboarding) router.push('/account');
            }}
        >
            {!onboarding && (
                <section className="panel person">
                    <span className="avatar">
                        {profile.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                        <h2>{profile.name}</h2>
                        <p>demo@example.test</p>
                    </div>
                    <Link href="/account/security" className="outline-action">
                        {t('Bảo mật tài khoản', 'Account security')}
                        <ArrowRight size={17} />
                    </Link>
                </section>
            )}
            {!onboarding && !profile.exam && (
                <section className="panel">
                    <h2>
                        {t(
                            'Bạn muốn đạt bậc nào?',
                            'What’s your target level?',
                        )}
                    </h2>
                    <p>
                        {t(
                            'Chọn kỳ thi và mục tiêu học của bạn. Bạn có thể thay đổi sau.',
                            'Choose your exam and target. You can change them later.',
                        )}
                    </p>
                    <Link href="/account/goal">
                        {t('Đặt mục tiêu', 'Set a goal')}
                    </Link>
                </section>
            )}
            <div className="cards">
                <section className="panel">
                    <h2 className="inline">
                        <span className="tile">
                            <Target />
                        </span>
                        {t('Mục tiêu', 'Study goal')}
                    </h2>
                    <label>
                        {t('Kỳ thi', 'Exam')}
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
                            <option value="">
                                {t('Chưa chọn', 'Not set')}
                            </option>
                            <option>VSTEP</option>
                            <option>IELTS</option>
                        </select>
                    </label>
                    {isVstep && (
                        <fieldset>
                            <legend>{t('Bậc mục tiêu', 'Target level')}</legend>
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
                            {t('Điểm mục tiêu', 'Target band')}
                            <select
                                className="field"
                                value={draft.level}
                                onChange={(e) =>
                                    change({ level: e.target.value })
                                }
                            >
                                <option value="">
                                    {t('Chọn điểm', 'Select a band')}
                                </option>
                                {levels.IELTS.map((level) => (
                                    <option key={level}>{level}</option>
                                ))}
                            </select>
                        </label>
                    )}
                    {invalid && !goalValid && (
                        <small role="alert">
                            {t(
                                'Chọn bậc hoặc điểm mục tiêu.',
                                'Choose a target level or band.',
                            )}
                        </small>
                    )}
                    <label>
                        {t('Ngày thi dự kiến', 'Exam date')}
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
                            {t(
                                'Hướng dẫn đặt mục tiêu',
                                'Set a goal step by step',
                            )}
                        </Link>
                    )}
                </section>
                <section className="panel">
                    <h2 className="inline">
                        <span className="tile blue">
                            <Languages />
                        </span>
                        {t('Thông tin cá nhân', 'Personal details')}
                    </h2>
                    <label>
                        {t('Tên hiển thị', 'Display name')}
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
                        {t('Múi giờ', 'Time zone')}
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
                        <small role="alert">
                            {t('Múi giờ không hợp lệ.', 'Invalid time zone.')}
                        </small>
                    )}
                    <Language />
                    <fieldset>
                        <legend>
                            {t('AI giải thích bằng', 'AI explanations in')}
                        </legend>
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
            {saved && (
                <p role="status" className="success">
                    {t('Đã lưu trong bản xem thử.', 'Saved in preview.')}
                </p>
            )}
            <div className="actions">
                {onboarding ? (
                    <Link href="/account">{t('Bỏ qua', 'Skip')}</Link>
                ) : (
                    <>
                        <button
                            type="button"
                            onClick={signOut}
                            className="text-action"
                        >
                            {t('Đăng xuất', 'Sign out')}
                        </button>
                        <button
                            className="outline-action"
                            type="button"
                            onClick={() => change(profile)}
                        >
                            {t('Huỷ', 'Cancel')}
                        </button>
                    </>
                )}
                <button className="primary">
                    {onboarding
                        ? t('Hoàn tất', 'Finish')
                        : t('Lưu thay đổi', 'Save changes')}
                </button>
            </div>
        </form>
    );
    if (!onboarding)
        return <Workspace title={t('Cài đặt', 'Settings')}>{form}</Workspace>;
    return (
        <main className="account-body">
            <header className="between">
                <Logo />
                <strong>{t('2 / 2 · Mục tiêu', '2 / 2 · Goal')}</strong>
            </header>
            <div className="inline">
                <Image src="/bu-hello.svg" width={90} height={90} alt="" />
                <h1>{t('Mình đặt mục tiêu nhé!', 'Let’s set a goal!')}</h1>
            </div>
            {form}
        </main>
    );
}
