import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { site } from '@/config/site';
import { hasSessionCookie } from '@/lib/session-cookie';
import { LocaleSync } from '@/features/identity/components/locale-sync';
import { AppProviders } from '@/providers/app-providers';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('site');
    return {
        title: { default: site.name, template: `%s | ${site.name}` },
        description: t('description'),
    };
}

const geistSans = Geist({
    variable: '--font-geist-sans',
    subsets: ['latin', 'vietnamese'],
});

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin', 'vietnamese'],
});

export default async function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const signedIn = await hasSessionCookie();
    return (
        <html
            lang={await getLocale()}
            suppressHydrationWarning
            className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
            <body>
                <NextIntlClientProvider>
                    <AppProviders>
                        {signedIn && <LocaleSync />}
                        {children}
                    </AppProviders>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
