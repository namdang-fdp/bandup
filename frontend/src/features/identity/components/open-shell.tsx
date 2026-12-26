'use client';

import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { rememberPlace } from '@/lib/auth/return-to';
import { OpenAccountContext } from '@/lib/auth/use-account';
import { LocaleSwitcher } from './locale-switcher';

// Visitors never see the sidebar, so they do not download it.
const SignedInShell = dynamic(() =>
    import('./signed-in-shell').then((module) => module.SignedInShell),
);

/**
 * Around pages everybody may read. The page itself is always there, also without JavaScript and
 * before it is known who is reading; the sidebar joins for whoever is signed in.
 */
export function OpenShell({
    signedIn,
    bell,
    dock,
    children,
}: {
    /** Whether there is a session cookie. The session itself may have ended. */
    signedIn: boolean;
    /** Belongs to another feature, so the layout brings it. */
    bell?: ReactNode;
    /** The same: what stays in a corner of every page. */
    dock?: ReactNode;
    children: ReactNode;
}) {
    const visitor = <VisitorPage>{children}</VisitorPage>;
    return signedIn ? (
        <SignedInShell fallback={visitor} bell={bell} dock={dock}>
            {children}
        </SignedInShell>
    ) : (
        visitor
    );
}

function VisitorPage({ children }: { children: ReactNode }) {
    const t = useTranslations('blog');
    return (
        <OpenAccountContext.Provider value={null}>
            <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 md:px-8">
                <Logo className="h-8 w-auto object-contain object-left md:h-9" />
                <div className="flex items-center gap-1 md:gap-3">
                    <LocaleSwitcher signedIn={false} />
                    <Button variant="ghost" asChild>
                        <Link
                            href="/auth/login"
                            prefetch={false}
                            onClick={() => rememberPlace()}
                        >
                            {t('signIn')}
                        </Link>
                    </Button>
                    <Button asChild className="max-sm:hidden">
                        <Link href="/auth/register" prefetch={false}>
                            {t('signUp')}
                        </Link>
                    </Button>
                </div>
            </header>
            {children}
        </OpenAccountContext.Provider>
    );
}
