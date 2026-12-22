'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, LockKeyhole } from 'lucide-react';
import { useIdentity } from './preview';
import { AuthCard, Password } from './controls';

export function ForgotPassword() {
    const { t } = useIdentity();
    const [sent, setSent] = useState(false);
    return (
        <AuthCard icon={Mail} title={t('Quên mật khẩu', 'Forgot password')}>
            <p>
                {t(
                    'Nhập email đã đăng ký. Liên kết đặt lại mật khẩu có hiệu lực trong 30 phút.',
                    'Enter your email. The reset link is valid for 30 minutes.',
                )}
            </p>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault();
                    setSent(true);
                }}
            >
                <label>
                    Email
                    <input
                        type="email"
                        required
                        className="field"
                        onChange={() => setSent(false)}
                    />
                </label>
                <button className="primary">
                    {sent
                        ? t('Gửi lại thư', 'Resend email')
                        : t('Gửi đường dẫn', 'Send reset link')}
                </button>
            </form>
            {sent && (
                <>
                    <p className="success" role="status">
                        {t(
                            'Nếu địa chỉ này phù hợp, bạn sẽ nhận được thư. Nhớ kiểm tra cả thư rác nhé.',
                            'If this address is eligible, you’ll receive an email. Check your spam folder too.',
                        )}
                    </p>
                    <Link href="/reset-password">
                        {t('Xem thử liên kết trong thư', 'Preview reset link')}
                    </Link>
                </>
            )}
        </AuthCard>
    );
}

export function ResetPassword() {
    const { t } = useIdentity();
    const [step, setStep] = useState<'edit' | 'invalid' | 'saved'>('edit');
    const [error, setError] = useState(false);
    return (
        <AuthCard
            icon={LockKeyhole}
            title={t('Đặt mật khẩu mới', 'Reset password')}
        >
            {step === 'saved' ? (
                <>
                    <p role="status" className="success">
                        {t('Đã đặt lại mật khẩu.', 'Password reset.')}
                    </p>
                    <Link className="primary" href="/auth/login">
                        {t('Đăng nhập', 'Sign in')}
                    </Link>
                </>
            ) : step === 'invalid' ? (
                <>
                    <p role="alert">
                        {t(
                            'Liên kết không hợp lệ hoặc đã hết hạn.',
                            'Invalid or expired link.',
                        )}
                    </p>
                    <Link href="/auth/forgot-password">
                        {t('Xin liên kết mới', 'Request another link')}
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
                        else setStep('saved');
                    }}
                >
                    <Password
                        name="password"
                        label={t('Mật khẩu mới', 'New password')}
                    />
                    <Password
                        name="confirm"
                        label={t('Nhập lại mật khẩu', 'Confirm password')}
                    />
                    {error && (
                        <small role="alert">
                            {t(
                                'Hai mật khẩu chưa khớp.',
                                'Passwords do not match.',
                            )}
                        </small>
                    )}
                    <p>
                        {t(
                            'Mọi phiên đăng nhập cũ sẽ bị đăng xuất.',
                            'All existing sessions will be signed out.',
                        )}
                    </p>
                    <button className="primary">
                        {t('Lưu mật khẩu', 'Save password')}
                    </button>
                    <button
                        type="button"
                        className="text-action"
                        onClick={() => setStep('invalid')}
                    >
                        {t('Xem thử liên kết hết hạn', 'Preview expired link')}
                    </button>
                </form>
            )}
        </AuthCard>
    );
}
