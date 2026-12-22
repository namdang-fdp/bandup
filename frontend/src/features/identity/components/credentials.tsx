'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useAction, useIdentity } from './session';
import { auth, social } from '../api/auth';
import { useSearchParams } from 'next/navigation';
import { Target } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { credentials } from '../schemas/identity';
import { Language, Logo, Password } from './controls';

export function Register() {
    return <Credentials registering />;
}
export function Login() {
    return <Credentials registering={false} />;
}

const loginSchema = credentials.omit({ name: true });
function Credentials({ registering }: { registering: boolean }) {
    const { t } = useIdentity();
    const { pending, run, feedback } = useAction();
    const reason = useSearchParams().get('error');
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<{ name?: string; email: string; password: string }>({
        resolver: zodResolver(registering ? credentials : loginSchema),
    });
    const title = registering ? t('createAccount') : t('signIn');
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
                        {registering ? t('letSGetStarted') : t('welcomeBack')}
                    </h2>
                    <p>
                        {registering
                            ? t('chooseYourTargetAndPractiseEach')
                            : t('aLittlePracticeEachDayBrings')}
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
                    onSubmit={handleSubmit((data) =>
                        run(async () => {
                            const result = await auth(
                                registering ? 'sign-up/email' : 'sign-in/email',
                                data,
                            );
                            location.assign(
                                registering
                                    ? '/auth/verify-email'
                                    : result.twoFactorRequired
                                      ? '/auth/2fa'
                                      : '/account',
                            );
                        }),
                    )}
                >
                    <div>
                        {registering && <small>{t('1Account2Goal')}</small>}
                        <h1>{title}</h1>
                        <p>
                            {registering
                                ? t('alreadyAMember')
                                : t('newToBandup')}{' '}
                            <Link
                                href={
                                    registering
                                        ? '/auth/login'
                                        : '/auth/register'
                                }
                            >
                                {registering ? t('signIn') : t('signUp')}
                            </Link>
                        </p>
                    </div>
                    <div>
                        <label>{t('continueWith')}</label>
                        <div className="pair mt-2">
                            {['Google', 'Facebook'].map((provider) => (
                                <button
                                    key={provider}
                                    type="button"
                                    className="outline-action"
                                    disabled={pending}
                                    onClick={() => run(() => social(provider))}
                                >
                                    {provider}
                                </button>
                            ))}
                        </div>
                    </div>
                    <span className="or">{t('orUseEmail')}</span>
                    {registering && (
                        <label>
                            {t('displayName')}
                            <input
                                className="field"
                                {...register('name')}
                                maxLength={128}
                                aria-invalid={!!errors.name}
                            />
                            {errors.name && (
                                <small role="alert">
                                    {t('enterYourDisplayName')}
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
                                {t('checkTheEmailAddress')}
                            </small>
                        )}
                    </label>
                    <div>
                        <Password
                            label={t('password')}
                            {...register('password')}
                            autoComplete={
                                registering
                                    ? 'new-password'
                                    : 'current-password'
                            }
                            aria-invalid={!!errors.password}
                        />
                        {errors.password ? (
                            <small role="alert">
                                {t('enter8To128Characters')}
                            </small>
                        ) : (
                            registering && (
                                <small>{t('8To128Characters')}</small>
                            )
                        )}
                    </div>
                    {!registering && (
                        <Link className="self-end" href="/auth/forgot-password">
                            {t('forgotPassword')}
                        </Link>
                    )}
                    {reason && (
                        <p role="alert">
                            {reason === 'limited'
                                ? t('limited')
                                : reason === 'unavailable'
                                  ? t('unavailable')
                                  : t('oauthFailed')}
                        </p>
                    )}
                    {feedback}
                    {!registering && (
                        <Link href="/auth/verify-email">{t('resend')}</Link>
                    )}
                    <button disabled={pending} className="primary">
                        {title}
                    </button>
                    <Language />
                </form>
            </section>
        </main>
    );
}
