'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Target } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { credentials } from '../schemas/identity';
import { useIdentity } from './preview';
import { Language, Logo, Password } from './controls';

export function Register() {
    return <Credentials registering />;
}
export function Login() {
    return <Credentials registering={false} />;
}

const loginSchema = credentials.omit({ name: true });
function Credentials({ registering }: { registering: boolean }) {
    const { t, mfa, profile, setProfile } = useIdentity();
    const router = useRouter();
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<{ name?: string; email: string; password: string }>({
        resolver: zodResolver(registering ? credentials : loginSchema),
    });
    const title = registering
        ? t('Tạo tài khoản', 'Create account')
        : t('Đăng nhập', 'Sign in');
    const destination = registering
        ? '/account/goal'
        : mfa
          ? '/auth/2fa'
          : '/account';
    return (
        <main className="auth-split">
            <section className="welcome">
                <Logo />
                <div className="stack">
                    <Image
                        src="/bu-hello.svg"
                        width={160}
                        height={160}
                        alt=""
                        priority
                    />
                    <h2>
                        {registering
                            ? t('Cùng bắt đầu nhé!', 'Let’s get started!')
                            : t('Chào mừng bạn quay lại!', 'Welcome back!')}
                    </h2>
                    <p>
                        {registering
                            ? t(
                                  'Chọn mục tiêu của bạn và cùng Bu luyện từng kỹ năng.',
                                  'Choose your target and practise each skill with Bu.',
                              )
                            : t(
                                  'Mỗi ngày ôn một chút, bạn lại gần hơn với bậc mục tiêu. Vào học tiếp nha!',
                                  'A little practice each day brings you closer to your goal. Let’s pick up where you left off!',
                              )}
                    </p>
                </div>
                <strong className="inline">
                    <Target size={20} /> B1 · B2 · C1
                </strong>
            </section>
            <section className="credentials">
                <form
                    className="stack"
                    noValidate
                    autoComplete="off"
                    method="post"
                    onSubmit={handleSubmit(({ name }) => {
                        if (name)
                            setProfile({
                                ...profile,
                                name,
                                exam: '',
                                level: '',
                                date: '',
                            });
                        router.push(
                            registering ? '/auth/verify-email' : destination,
                        );
                    })}
                >
                    <div>
                        {registering && (
                            <small>
                                {t(
                                    '1 · Tài khoản     /     2 · Mục tiêu',
                                    '1 · Account     /     2 · Goal',
                                )}
                            </small>
                        )}
                        <h1>{title}</h1>
                        <p>
                            {registering
                                ? t('Đã có tài khoản?', 'Already a member?')
                                : t(
                                      'Chưa có tài khoản?',
                                      'New to BandUp?',
                                  )}{' '}
                            <Link
                                href={
                                    registering
                                        ? '/auth/login'
                                        : '/auth/register'
                                }
                            >
                                {registering
                                    ? t('Đăng nhập', 'Sign in')
                                    : t('Đăng ký', 'Sign up')}
                            </Link>
                        </p>
                    </div>
                    <div>
                        <label>{t('Tiếp tục với', 'Continue with')}</label>
                        <div className="pair mt-2">
                            {['Google', 'Facebook'].map((provider) => (
                                <button
                                    key={provider}
                                    type="button"
                                    className="outline-action"
                                    onClick={() =>
                                        router.push(
                                            provider === 'Facebook'
                                                ? '/auth/verify-email?result=provider-pending'
                                                : destination,
                                        )
                                    }
                                >
                                    {provider}
                                </button>
                            ))}
                        </div>
                    </div>
                    <span className="or">
                        {t('hoặc dùng email', 'or use email')}
                    </span>
                    {registering && (
                        <label>
                            {t('Tên hiển thị', 'Display name')}
                            <input
                                className="field"
                                {...register('name')}
                                maxLength={128}
                                aria-invalid={!!errors.name}
                            />
                            {errors.name && (
                                <small role="alert">
                                    {t(
                                        'Nhập tên hiển thị.',
                                        'Enter your display name.',
                                    )}
                                </small>
                            )}
                        </label>
                    )}
                    <label>
                        Email
                        <input
                            className="field"
                            type="email"
                            {...register('email')}
                            placeholder="ban@example.test"
                            aria-invalid={!!errors.email}
                        />
                        {errors.email && (
                            <small role="alert">
                                {t(
                                    'Kiểm tra lại địa chỉ email.',
                                    'Check the email address.',
                                )}
                            </small>
                        )}
                    </label>
                    <div>
                        <Password
                            label={t('Mật khẩu', 'Password')}
                            {...register('password')}
                            aria-invalid={!!errors.password}
                        />
                        {errors.password ? (
                            <small role="alert">
                                {t(
                                    'Nhập mật khẩu từ 8 đến 128 ký tự.',
                                    'Enter 8 to 128 characters.',
                                )}
                            </small>
                        ) : (
                            registering && (
                                <small>
                                    {t(
                                        'Từ 8 đến 128 ký tự',
                                        '8 to 128 characters',
                                    )}
                                </small>
                            )
                        )}
                    </div>
                    {!registering && (
                        <Link className="self-end" href="/auth/forgot-password">
                            {t('Quên mật khẩu?', 'Forgot password?')}
                        </Link>
                    )}
                    <button className="primary">{title}</button>
                    <Language />
                </form>
            </section>
        </main>
    );
}
