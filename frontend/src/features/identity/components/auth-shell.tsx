'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore, type ReactNode } from 'react';
import { Bu } from '@/components/bu';
import { Logo } from '@/components/logo';
import { LocaleSwitcher } from './locale-switcher';

const greetings = {
    '/auth/login': 'login',
    '/auth/register': 'register',
    '/auth/verify-email': 'verify',
    '/auth/2fa': 'twoFactor',
    '/auth/2fa/setup': 'twoFactorSetup',
    '/auth/forgot-password': 'forgot',
    '/reset-password': 'reset',
} as const;
const never = () => () => {};

/** The pink welcome panel stays put while the form beside it changes. */
export function AuthShell({ children }: { children: ReactNode }) {
    const t = useTranslations('identity.greeting');
    const identity = useTranslations('identity');
    const path = usePathname();
    const greeting = greetings[path as keyof typeof greetings] ?? 'login';
    // Typing or submitting before React is ready would lose the input.
    const ready = useSyncExternalStore(
        never,
        () => true,
        () => false,
    );
    return (
        <div
            data-auth-shell
            className="grid min-h-svh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1 lg:gap-4 lg:p-4"
        >
            <aside className="bg-brand flex flex-col gap-6 px-5 py-4 lg:rounded-[2rem] lg:p-10">
                <div className="flex items-center justify-between">
                    <Logo />
                    <LocaleSwitcher signedIn={false} />
                </div>
                <div
                    key={greeting}
                    className="my-auto hidden max-w-lg gap-5 lg:grid"
                >
                    <Bu className="enter size-56 xl:size-64" />
                    <h2 className="enter text-5xl [--i:1] xl:text-6xl">
                        {t(`${greeting}.title`)}
                    </h2>
                    <p className="enter max-w-md text-lg font-semibold [--i:2]">
                        {t(`${greeting}.text`)}
                    </p>
                </div>
            </aside>
            <main
                key={path}
                inert={!ready}
                className="flex justify-center px-5 py-10 lg:items-center lg:py-12"
            >
                <div className="grid w-full max-w-md gap-6">
                    {children}
                    {/* A new tab keeps what was typed in the form. */}
                    <Link
                        href="/privacy"
                        target="_blank"
                        prefetch={false}
                        className="text-muted-foreground justify-self-center text-sm underline underline-offset-4"
                    >
                        {identity('privacyLink')}
                    </Link>
                </div>
            </main>
        </div>
    );
}

/** Every auth screen: one heading, one sentence, then the task. */
export function AuthScreen({
    title,
    description,
    icon,
    children,
}: {
    title: string;
    description?: ReactNode;
    icon?: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className="grid gap-8">
            <header className="enter grid justify-items-center gap-3 text-center">
                {icon && (
                    <span className="bg-brand-soft text-brand-text mb-2 grid size-20 place-items-center rounded-[1.75rem]">
                        {icon}
                    </span>
                )}
                <h1 className="text-4xl">{title}</h1>
                {description && (
                    <p className="text-muted-foreground max-w-sm text-base text-pretty">
                        {description}
                    </p>
                )}
            </header>
            <div className="enter grid gap-6 [--i:1]">{children}</div>
        </div>
    );
}
