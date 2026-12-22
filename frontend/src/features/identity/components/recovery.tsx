'use client';

import { auth, consumeResetToken } from '../api/auth';
import { ApiError } from '@/lib/api/errors';
import { useAction } from './session';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Mail, LockKeyhole } from 'lucide-react';
import { useIdentity } from './session';
import { AuthCard, Password } from './controls';

export function ForgotPassword() {
    const { t } = useIdentity();
    const { pending, run, feedback } = useAction();
    const [sent, setSent] = useState(false);
    return (
        <AuthCard icon={Mail} title={t('forgotPasswordAlt')}>
            <p>{t('enterYourEmailTheResetLink')}</p>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault();
                    const email = new FormData(e.currentTarget).get('email');
                    void run(async () => {
                        await auth('request-password-reset', { email });
                        setSent(true);
                    });
                }}
            >
                <label>
                    Email
                    <input
                        type="email"
                        name="email"
                        required
                        className="field"
                        onChange={() => setSent(false)}
                    />
                </label>
                {feedback}
                <button disabled={pending} className="primary">
                    {sent ? t('resendEmail') : t('sendResetLink')}
                </button>
            </form>
            {sent && (
                <>
                    <p className="success" role="status">
                        {t('ifThisAddressIsEligibleYou')}
                    </p>
                </>
            )}
        </AuthCard>
    );
}

export function ResetPassword() {
    const { t } = useIdentity();
    const { pending, run, feedback } = useAction();
    const token = useRef<string | null>(null);

    const [step, setStep] = useState<'edit' | 'invalid' | 'saved'>('edit');
    useEffect(() => {
        token.current ??= consumeResetToken();
        if (!token.current) queueMicrotask(() => setStep('invalid'));
    }, []);
    const [error, setError] = useState(false);
    return (
        <AuthCard icon={LockKeyhole} title={t('resetPassword')}>
            {step === 'saved' ? (
                <>
                    <p role="status" className="success">
                        {t('passwordReset')}
                    </p>
                    <Link className="primary" href="/auth/login">
                        {t('signIn')}
                    </Link>
                </>
            ) : step === 'invalid' ? (
                <>
                    <p role="alert">{t('invalidOrExpiredLink')}</p>
                    <Link href="/auth/forgot-password">
                        {t('requestAnotherLink')}
                    </Link>
                </>
            ) : (
                <form
                    className="stack"
                    method="post"
                    onChange={() => setError(false)}
                    onSubmit={(e) => {
                        e.preventDefault();
                        const form = new FormData(e.currentTarget);
                        if (form.get('password') !== form.get('confirm'))
                            setError(true);
                        else
                            void run(async () => {
                                try {
                                    await auth('reset-password', {
                                        token: token.current,
                                        newPassword: form.get('password'),
                                    });
                                    token.current = null;
                                    setStep('saved');
                                } catch (e) {
                                    if (
                                        e instanceof ApiError &&
                                        e.code === 'INVALID_TOKEN'
                                    ) {
                                        setStep('invalid');
                                        return;
                                    }
                                    throw e;
                                }
                            });
                    }}
                >
                    <Password name="password" label={t('newPassword')} />
                    <Password name="confirm" label={t('confirmPassword')} />
                    {error && (
                        <small role="alert">{t('passwordsDoNotMatch')}</small>
                    )}
                    <p>{t('allExistingSessionsWillBeSigned')}</p>
                    {feedback}
                    <button disabled={pending} className="primary">
                        {t('savePassword')}
                    </button>
                </form>
            )}
        </AuthCard>
    );
}
