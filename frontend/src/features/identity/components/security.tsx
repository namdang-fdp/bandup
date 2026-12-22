'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { auth, social, type Overview } from '../api/auth';
import { useAction, endSession } from './session';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useRouter } from 'next/navigation';
import {
    ChevronRight,
    Fingerprint,
    KeyRound,
    Link2,
    Mail,
    Monitor,
    Smartphone,
} from 'lucide-react';
import { useAccount } from './session';
import { Workspace } from './workspace';
import { Code, Modal, Password } from './controls';

type Action =
    | 'password'
    | 'email'
    | 'enable'
    | 'scan'
    | 'disable'
    | 'codes'
    | 'regenerate'
    | 'provider'
    | 'revoke'
    | 'all';
export function Security() {
    const { t, locale, session } = useAccount();
    const client = useQueryClient();
    const overview = useQuery({
        queryKey: ['security', session.id],
        queryFn: () => auth<Overview>('manage/list'),
    });
    const message = useErrorMessage();
    const { run, pending, feedback, reset } = useAction();
    const {
        providers = [],
        twoFactor: mfa = false,
        sessions = [],
    } = overview.data ?? {};
    const password = providers.includes('credential');
    const [uri, setUri] = useState('');
    const [codes, setCodes] = useState<string[]>([]);
    function close() {
        show(null);
        setCodes([]);
        setUri('');
        reset();
    }
    const [action, show] = useState<Action | null>(null);
    const [target, setTarget] = useState('');
    const [backup, setBackup] = useState(false);
    const [notice, setNotice] = useState(false);
    const [error, setError] = useState(false);

    const router = useRouter();
    const linked = providers.includes(target.toLowerCase());
    const labels = {
        password: password ? t('changePassword') : t('setPassword'),
        email: t('changeEmail'),
        enable: t('enableTwoStepVerification'),
        scan: t('scanTheQrCode'),
        disable: t('disableTwoStepVerification'),
        codes: t('backupCodes'),
        regenerate: t('replaceBackupCodes'),
        provider: (linked ? t('unlink') : t('link')) + ' ' + target,
        revoke: t('revokeSession'),
        all: t('signOutEverywhere'),
    };
    const rotates = t('otherSessionsWillBeSignedOut');
    const descriptions = {
        password: rotates,
        enable: rotates,
        disable: rotates,
        scan: t('scanWithYourAuthenticatorAndEnter'),
        codes: t('saveAll10CodesPrivatelyBefore'),
        regenerate: t('yourOldCodesWillStopWorking') + ' ' + rotates,
        email: t('confirmBothAddressesWithin30Minutes'),
        provider: linked
            ? t('youCanStillSignInWith')
            : t('continueWithTheProviderToConfirm'),
        revoke:
            (sessions.find((s) => s.id === target)?.userAgent ?? '') +
            ' · ' +
            t('thisDeviceWillLoseAccess'),
        all: t('youWillNeedToSignIn'),
    };
    function start(kind: Action, item = '') {
        setNotice(false);
        setTarget(item);
        setBackup(false);
        setError(false);
        show(kind);
    }
    const needsPassword =
        action === 'password' ||
        action === 'email' ||
        action === 'enable' ||
        action === 'disable' ||
        (action === 'provider' && linked);
    function submit(form: HTMLFormElement) {
        const data = new FormData(form);
        if (action === 'password' && data.get('new') !== data.get('repeat')) {
            setError(true);
            return;
        }
        if (!action || action === 'codes') return;
        void run(async () => {
            if (action === 'provider' && !linked) {
                await social(target, true);
                return;
            }
            const endpoint = {
                provider: 'unlink',
                password: 'password',
                email: 'email',
                enable: 'enroll',
                scan: 'enable',
                disable: 'disable',
                regenerate: 'regenerate',
                revoke: 'revoke',
                all: 'revoke-all',
            }[action];
            const result = await auth('manage/' + endpoint, {
                password: data.get('password') ?? undefined,
                code: data.get('code') ?? undefined,
                email: data.get('email') ?? undefined,
                newPassword: data.get('new') ?? undefined,
                id: action === 'revoke' ? target : undefined,
                provider:
                    action === 'provider' ? target.toLowerCase() : undefined,
            });
            if (action === 'enable' && result.uri) {
                setUri(result.uri);
                show('scan');
                return;
            }
            if (action === 'email') {
                close();
                router.push('/auth/verify-email?result=change-pending');
                return;
            }
            if (
                action === 'all' ||
                (action === 'revoke' &&
                    sessions.some((s) => s.current && s.id === target))
            ) {
                endSession();
                return;
            }
            if (result.backupCodes) {
                setCodes(result.backupCodes);
                setUri('');
                show('codes');
            } else {
                close();
                setNotice(true);
            }
            await overview.refetch();
            await client.invalidateQueries({ queryKey: ['session'] });
        });
    }
    if (!overview.data || overview.error)
        return (
            <p role="status">
                {overview.error ? message(overview.error) : t('waiting')}
            </p>
        );
    return (
        <Workspace title={t('accountSecurity')}>
            {notice && (
                <p role="status" className="success">
                    {t('updated')}
                </p>
            )}
            <section className="panel">
                <h2 className="inline">
                    <span className="tile">
                        <Fingerprint />
                    </span>
                    {t('signInAndVerification')}
                </h2>
                <button className="entry" onClick={() => start('password')}>
                    <KeyRound />
                    {labels.password}
                    <ChevronRight />
                </button>
                <button
                    className="entry"
                    disabled={!password || providers.length !== 1}
                    onClick={() => start('email')}
                >
                    <Mail />
                    {labels.email}
                    <ChevronRight />
                </button>
                {(!password || providers.length !== 1) && (
                    <small>{t('setAPasswordAndUnlinkSocial')}</small>
                )}
                <button
                    className="entry"
                    onClick={() => start(mfa ? 'disable' : 'enable')}
                >
                    <Smartphone />
                    {mfa ? labels.disable : labels.enable}
                    <ChevronRight />
                </button>
                {mfa && (
                    <button
                        className="entry"
                        onClick={() => start('regenerate')}
                    >
                        <KeyRound />
                        {labels.regenerate}
                        <ChevronRight />
                    </button>
                )}
            </section>
            <section className="panel">
                <h2 className="inline">
                    <span className="tile blue">
                        <Link2 />
                    </span>
                    {t('linkedAccounts')}
                </h2>
                {['Google', 'Facebook'].map((p) => (
                    <button
                        className="entry"
                        key={p}
                        disabled={
                            providers.length === 1 &&
                            providers.includes(p.toLowerCase())
                        }
                        onClick={() => start('provider', p)}
                    >
                        {p}
                        <span className="text-action">
                            {providers.includes(p.toLowerCase())
                                ? t('unlink')
                                : t('link')}
                        </span>
                    </button>
                ))}
            </section>
            <section className="panel">
                <h2 className="inline">
                    <span className="tile">
                        <Monitor />
                    </span>
                    {t('sessions')}
                </h2>
                {sessions.map((session) => (
                    <div className="entry" key={session.id}>
                        <div>
                            <strong>{session.userAgent || t('device')}</strong>{' '}
                            {session.current && (
                                <span className="badge">{t('current')}</span>
                            )}
                            <small>
                                {t('createdAlt')}{' '}
                                {new Date(session.createdAt).toLocaleString(
                                    locale,
                                )}{' '}
                                · {t('expires')}{' '}
                                {new Date(session.expiresAt).toLocaleString(
                                    locale,
                                )}
                            </small>
                        </div>
                        <button
                            className="text-action"
                            onClick={() => start('revoke', session.id)}
                        >
                            {t('revoke')}
                        </button>
                    </div>
                ))}
                <button className="outline-action" onClick={() => start('all')}>
                    {labels.all}
                </button>
            </section>
            {action && (
                <Modal
                    key={action}
                    title={labels[action]}
                    description={descriptions[action]}
                    close={close}
                >
                    {action === 'codes' ? (
                        <div className="pair">
                            {codes.map((code) => (
                                <code key={code}>{code}</code>
                            ))}
                        </div>
                    ) : (
                        <form
                            className="stack"
                            method="post"
                            onSubmit={(e) => {
                                e.preventDefault();
                                submit(e.currentTarget);
                            }}
                        >
                            {action === 'scan' && (
                                <QRCodeSVG
                                    value={uri}
                                    size={180}
                                    marginSize={4}
                                />
                            )}
                            {needsPassword && password && (
                                <Password
                                    name="password"
                                    autoComplete="current-password"
                                    label={t('currentPassword')}
                                />
                            )}
                            {action === 'email' && (
                                <label>
                                    {t('newEmail')}
                                    <input
                                        type="email"
                                        name="email"
                                        className="field"
                                        required
                                    />
                                </label>
                            )}
                            {action === 'password' && (
                                <>
                                    <Password
                                        name="new"
                                        label={t('newPassword')}
                                    />
                                    <Password
                                        name="repeat"
                                        label={t('confirmNewPassword')}
                                    />
                                    {error && (
                                        <small role="alert">
                                            {t('passwordsDoNotMatchAlt')}
                                        </small>
                                    )}
                                </>
                            )}
                            {(action === 'scan' ||
                                action === 'regenerate' ||
                                (mfa && needsPassword)) && (
                                <>
                                    <Code
                                        backup={backup}
                                        key={String(backup)}
                                    />
                                    {action !== 'scan' && (
                                        <button
                                            type="button"
                                            className="text-action"
                                            onClick={() => setBackup(!backup)}
                                        >
                                            {backup
                                                ? t('useAuthenticatorApp')
                                                : t('useABackupCode')}
                                        </button>
                                    )}
                                </>
                            )}
                            {feedback}
                            <button disabled={pending} className="primary">
                                {t('confirm')}
                            </button>
                        </form>
                    )}
                </Modal>
            )}
        </Workspace>
    );
}
