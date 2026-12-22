'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MailCheck, ShieldCheck, MailWarning } from 'lucide-react';
import { AuthCard, Code } from './controls';
import { useIdentity } from './preview';

export function TwoFactor() {
    const { t } = useIdentity();
    const [backup, setBackup] = useState(false);
    const router = useRouter();
    return (
        <AuthCard
            icon={ShieldCheck}
            title={t('Xác thực hai bước', 'Two-step verification')}
        >
            <p>
                {backup
                    ? t(
                          'Nhập một mã dự phòng chưa dùng.',
                          'Enter an unused backup code.',
                      )
                    : t(
                          'Nhập 6 chữ số từ ứng dụng xác thực. Mã đăng nhập phải được gửi trong 5 phút.',
                          'Enter the 6 digits from your authenticator app within 5 minutes.',
                      )}
            </p>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault();
                    router.push('/account');
                }}
            >
                <Code key={String(backup)} backup={backup} />
                <button className="primary">{t('Xác nhận', 'Verify')}</button>
                <button
                    className="text-action"
                    type="button"
                    onClick={() => setBackup(!backup)}
                >
                    {backup
                        ? t('Dùng ứng dụng xác thực', 'Use authenticator app')
                        : t('Dùng mã dự phòng', 'Use a backup code')}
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
    const { t, mfa } = useIdentity();
    const [sent, setSent] = useState(false);
    const provider = result === 'provider-pending';
    const invalid = result === 'invalid';
    const done = result === 'verified' || result === 'changed';
    const pending = result === 'change-pending';
    const title = invalid
        ? t('Liên kết đã hết hạn', 'Link expired')
        : done
          ? result === 'changed'
              ? t('Đã đổi email', 'Email changed')
              : t('Đã xác minh email', 'Email verified')
          : t('Kiểm tra hộp thư', 'Check your inbox');
    const message = provider
        ? t(
              'Mở thư xác nhận trên trình duyệt này trong 10 phút.',
              'Open the confirmation email in this browser within 10 minutes.',
          )
        : pending
          ? t(
                'Hãy mở thư ở địa chỉ còn lại trong 30 phút để hoàn tất.',
                'Confirm the other address within 30 minutes to finish.',
            )
          : invalid
            ? t(
                  'Liên kết không hợp lệ hoặc đã được dùng. Hãy yêu cầu thư mới.',
                  'This link is invalid or used. Request a new email.',
              )
            : done
              ? t(
                    'Bạn có thể đăng nhập bằng địa chỉ đã xác minh.',
                    'You can now sign in with your verified address.',
                )
              : t(
                    'Mở liên kết trong thư trong vòng 24 giờ. Nếu chưa thấy, bạn nhớ kiểm tra thư rác nhé.',
                    'Open the link within 24 hours. Check your spam folder if you can’t find it.',
                );
    return (
        <AuthCard icon={invalid ? MailWarning : MailCheck} title={title}>
            <p>{message}</p>
            {done ? (
                <Link className="primary" href="/auth/login">
                    {t('Đăng nhập', 'Sign in')}
                </Link>
            ) : (
                <>
                    {!pending && !provider && (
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
                                    className="field"
                                    type="email"
                                    required
                                    onChange={() => setSent(false)}
                                />
                            </label>
                            {sent && (
                                <p className="success" role="status">
                                    {t(
                                        'Đã gửi lại thư mẫu.',
                                        'Sample email resent.',
                                    )}
                                </p>
                            )}
                            <button className="primary">
                                {t('Gửi lại thư', 'Resend email')}
                            </button>
                            <Link href="/auth/register">
                                {t('Dùng địa chỉ khác', 'Use another email')}
                            </Link>
                        </form>
                    )}
                    {(!invalid || sent) && (
                        <Link
                            href={
                                pending
                                    ? '/auth/verify-email?result=changed'
                                    : provider
                                      ? mfa
                                          ? '/auth/2fa'
                                          : '/account'
                                      : '/auth/verify-email?result=verified'
                            }
                        >
                            {t('Xem thử khi mở thư', 'Preview opening email')}
                        </Link>
                    )}
                    {!invalid && !pending && !provider && (
                        <Link href="/auth/verify-email?result=invalid">
                            {t(
                                'Xem thử liên kết hết hạn',
                                'Preview expired link',
                            )}
                        </Link>
                    )}
                </>
            )}
        </AuthCard>
    );
}
