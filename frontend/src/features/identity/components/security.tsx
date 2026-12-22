'use client';

import { useState } from 'react';
import Image from 'next/image';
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
import { useIdentity } from './preview';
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
    const {
        t,
        providers,
        setProviders,
        mfa,
        setMfa,
        sessions,
        setSessions,
        signOut,
    } = useIdentity();
    const [action, show] = useState<Action | null>(null);
    const [target, setTarget] = useState('');
    const [notice, setNotice] = useState(false);
    const [error, setError] = useState(false);
    const [generation, setGeneration] = useState(0);
    const router = useRouter();
    const linked = providers.includes(target);
    const labels = {
        password: t('Đổi mật khẩu', 'Change password'),
        email: t('Đổi email', 'Change email'),
        enable: t('Bật xác thực hai bước', 'Enable two-step verification'),
        scan: t('Quét mã QR', 'Scan the QR code'),
        disable: t('Tắt xác thực hai bước', 'Disable two-step verification'),
        codes: t('Mã dự phòng', 'Backup codes'),
        regenerate: t('Tạo lại mã dự phòng', 'Replace backup codes'),
        provider:
            (linked ? t('Gỡ liên kết', 'Unlink') : t('Liên kết', 'Link')) +
            ' ' +
            target,
        revoke: t('Thu hồi phiên', 'Revoke session'),
        all: t('Đăng xuất mọi thiết bị', 'Sign out everywhere'),
    };
    const rotates = t(
        'Các phiên khác sẽ bị đăng xuất.',
        'Other sessions will be signed out.',
    );
    const descriptions = {
        password: rotates,
        enable: rotates,
        disable: rotates,
        scan: t(
            'Mã QR minh hoạ. Nhập 6 chữ số bất kỳ để xem bước tiếp theo.',
            'Sample QR code. Enter any 6 digits to preview the next step.',
        ),
        codes: t(
            'Đây là mã mẫu. Khi sử dụng thật, hãy lưu riêng cả 10 mã trước khi đóng.',
            'Sample codes only. In the app, save all 10 privately before closing.',
        ),
        regenerate:
            t(
                'Các mã cũ sẽ hết hiệu lực.',
                'Your old codes will stop working.',
            ) +
            ' ' +
            rotates,
        email: t(
            'Xác nhận ở cả hai địa chỉ trong vòng 30 phút.',
            'Confirm both addresses within 30 minutes.',
        ),
        provider: linked
            ? t(
                  'Bạn vẫn có thể đăng nhập bằng mật khẩu.',
                  'You can still sign in with a password.',
              )
            : t(
                  'Xem thử liên kết phương thức đăng nhập này.',
                  'Preview linking this sign-in method.',
              ),
        revoke:
            target +
            ' · ' +
            t(
                'Thiết bị này sẽ mất quyền truy cập.',
                'This device will lose access.',
            ),
        all: t(
            'Bạn sẽ phải đăng nhập lại trên tất cả thiết bị.',
            'You will need to sign in again on every device.',
        ),
    };
    function start(kind: Action, item = '') {
        setNotice(false);
        setTarget(item);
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
        if (action === 'enable') {
            show('scan');
            return;
        }
        if (action === 'email') {
            router.push('/auth/verify-email?result=change-pending');
            show(null);
            return;
        }
        if (
            action === 'all' ||
            (action === 'revoke' && target === sessions[0])
        ) {
            show(null);
            signOut();
            return;
        }
        if (action === 'revoke')
            setSessions(sessions.filter((s) => s !== target));
        if (action === 'provider')
            setProviders(
                linked
                    ? providers.filter((p) => p !== target)
                    : [...providers, target],
            );
        if (
            ['password', 'disable', 'scan', 'regenerate'].includes(action ?? '')
        )
            setSessions(sessions.slice(0, 1));
        if (action === 'disable') setMfa(false);
        if (action === 'scan' || action === 'regenerate') {
            setMfa(true);
            setGeneration(generation + 1);
            show('codes');
            return;
        }
        setNotice(true);
        show(null);
    }
    return (
        <Workspace title={t('Bảo mật tài khoản', 'Account security')}>
            {notice && (
                <p role="status" className="success">
                    {t('Đã cập nhật trong bản xem thử.', 'Updated in preview.')}
                </p>
            )}
            <section className="panel">
                <h2 className="inline">
                    <span className="tile">
                        <Fingerprint />
                    </span>
                    {t('Đăng nhập và xác thực', 'Sign-in and verification')}
                </h2>
                <button className="entry" onClick={() => start('password')}>
                    <KeyRound />
                    {labels.password}
                    <ChevronRight />
                </button>
                <button
                    className="entry"
                    disabled={!!providers.length}
                    onClick={() => start('email')}
                >
                    <Mail />
                    {labels.email}
                    <ChevronRight />
                </button>
                {!!providers.length && (
                    <small>
                        {t(
                            'Gỡ liên kết OAuth trước khi đổi email.',
                            'Unlink social accounts before changing email.',
                        )}
                    </small>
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
                    {t('Tài khoản liên kết', 'Linked accounts')}
                </h2>
                {['Google', 'Facebook'].map((p) => (
                    <button
                        className="entry"
                        key={p}
                        onClick={() => start('provider', p)}
                    >
                        {p}
                        <span className="text-action">
                            {providers.includes(p)
                                ? t('Gỡ liên kết', 'Unlink')
                                : t('Liên kết', 'Link')}
                        </span>
                    </button>
                ))}
            </section>
            <section className="panel">
                <h2 className="inline">
                    <span className="tile">
                        <Monitor />
                    </span>
                    {t('Phiên đăng nhập', 'Sessions')}
                </h2>
                {sessions.map((session, i) => (
                    <div className="entry" key={session}>
                        <div>
                            <strong>{session}</strong>{' '}
                            {i === 0 && (
                                <span className="badge">
                                    {t('Phiên này', 'Current')}
                                </span>
                            )}
                            <small>
                                {t(
                                    'Tạo ngày 20/12/2026 · Hết hạn 19/01/2027',
                                    'Created Dec 20, 2026 · Expires Jan 19, 2027',
                                )}
                            </small>
                        </div>
                        <button
                            className="text-action"
                            onClick={() => start('revoke', session)}
                        >
                            {t('Thu hồi', 'Revoke')}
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
                    close={() => show(null)}
                >
                    {action === 'codes' ? (
                        <div className="pair">
                            {Array.from({ length: 10 }, (_, i) => (
                                <code key={i}>
                                    DEMO-{generation}-
                                    {String(i + 1).padStart(2, '0')}
                                </code>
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
                                <Image
                                    src="/preview-qr.svg"
                                    alt={t('Mã QR mẫu', 'Sample QR code')}
                                    className="self-center"
                                    width={160}
                                    height={160}
                                />
                            )}
                            {needsPassword && (
                                <Password
                                    label={t(
                                        'Mật khẩu hiện tại',
                                        'Current password',
                                    )}
                                />
                            )}
                            {action === 'email' && (
                                <label>
                                    {t('Email mới', 'New email')}
                                    <input
                                        type="email"
                                        className="field"
                                        required
                                    />
                                </label>
                            )}
                            {action === 'password' && (
                                <>
                                    <Password
                                        name="new"
                                        label={t(
                                            'Mật khẩu mới',
                                            'New password',
                                        )}
                                    />
                                    <Password
                                        name="repeat"
                                        label={t(
                                            'Nhập lại mật khẩu mới',
                                            'Confirm new password',
                                        )}
                                    />
                                    {error && (
                                        <small role="alert">
                                            {t(
                                                'Mật khẩu chưa khớp.',
                                                'Passwords do not match.',
                                            )}
                                        </small>
                                    )}
                                </>
                            )}
                            {(action === 'scan' ||
                                action === 'regenerate' ||
                                (mfa && needsPassword)) && <Code />}
                            <button className="primary">
                                {t('Xác nhận', 'Confirm')}
                            </button>
                        </form>
                    )}
                </Modal>
            )}
        </Workspace>
    );
}
