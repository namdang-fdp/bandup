'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { auth } from '../api/auth';
import { useAction } from './session';
import { useSearchParams } from 'next/navigation';
import { MailCheck, ShieldCheck, MailWarning } from 'lucide-react';
import { AuthCard, Code } from './controls';
import { useIdentity } from './session';

export function TwoFactor() {
    const { t } = useIdentity();
    const [backup, setBackup] = useState(false);
    const { pending, run, feedback } = useAction();
    return (
        <AuthCard icon={ShieldCheck} title={t('twoStepVerification')}>
            <p>
                {backup
                    ? t('enterAnUnusedBackupCode')
                    : t('enterThe6DigitsFromYour')}
            </p>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault();
                    const code = new FormData(e.currentTarget).get('code');
                    void run(async () => {
                        await auth('two-factor/verify', { code });
                        location.replace('/account');
                    });
                }}
            >
                <Code key={String(backup)} backup={backup} />
                {feedback}
                <button disabled={pending} className="primary">
                    {t('verify')}
                </button>
                <button
                    className="text-action"
                    type="button"
                    onClick={() => setBackup(!backup)}
                >
                    {backup ? t('useAuthenticatorApp') : t('useABackupCode')}
                </button>
            </form>
        </AuthCard>
    );
}

export function VerifyEmail() {
    return (
        <Suspense>
            <EmailResult />
        </Suspense>
    );
}

function EmailResult() {
    const result = useSearchParams().get('result');
    const { t } = useIdentity();
    const { pending: busy, run, feedback } = useAction();
    const [sent, setSent] = useState(false);
    const provider = result === 'provider-pending';
    const invalid = result === 'invalid';
    const done = result === 'verified' || result === 'changed';
    const pending = result === 'change-pending';
    const title = invalid
        ? t('linkExpired')
        : done
          ? result === 'changed'
              ? t('emailChanged')
              : t('emailVerified')
          : t('checkYourInbox');
    const message = provider
        ? t('openTheConfirmationEmailInThis')
        : pending
          ? t('confirmTheOtherAddressWithin30')
          : invalid
            ? t('thisLinkIsInvalidOrUsed')
            : done
              ? t('youCanNowSignInWith')
              : t('openTheLinkWithin24Hours');
    return (
        <AuthCard icon={invalid ? MailWarning : MailCheck} title={title}>
            <p>{message}</p>
            {done ? (
                <Link className="primary" href="/auth/login">
                    {t('signIn')}
                </Link>
            ) : (
                <>
                    {!pending && !provider && (
                        <form
                            className="stack"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const email = new FormData(e.currentTarget).get(
                                    'email',
                                );
                                void run(async () => {
                                    await auth('send-verification-email', {
                                        email,
                                    });
                                    setSent(true);
                                });
                            }}
                        >
                            <label>
                                Email
                                <input
                                    className="field"
                                    type="email"
                                    name="email"
                                    required
                                    onChange={() => setSent(false)}
                                />
                            </label>
                            {sent && (
                                <p className="success" role="status">
                                    {t('ifEligibleYouWillReceiveAn')}
                                </p>
                            )}
                            {feedback}
                            <button disabled={busy} className="primary">
                                {t('resendEmail')}
                            </button>
                            <Link href="/auth/register">
                                {t('useAnotherEmail')}
                            </Link>
                        </form>
                    )}
                </>
            )}
        </AuthCard>
    );
}
