import type { Metadata } from 'next';
import { Baloo_2, Geist_Mono, Nunito } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { site } from '@/config/site';
import { hasSessionCookie } from '@/lib/auth/session';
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

const nunito = Nunito({
    variable: '--font-nunito',
    subsets: ['latin', 'vietnamese'],
});

const baloo = Baloo_2({
    variable: '--font-baloo',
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
    // These long texts are printed on the server, so no page has to download them.
    const messages = {
        ...(await getMessages()),
        landing: undefined,
        privacy: undefined,
    };
    return (
        // Browser extensions write attributes here before React starts.
        <html
            suppressHydrationWarning
            lang={await getLocale()}
            className={`${nunito.variable} ${baloo.variable} ${geistMono.variable} antialiased`}
        >
            <body>
                <NextIntlClientProvider messages={messages}>
                    <AppProviders>
                        {signedIn && <LocaleSync />}
                        {children}
                    </AppProviders>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
