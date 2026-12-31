import type { Metadata } from 'next';
import { Baloo_2, Geist_Mono, Nunito } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { site } from '@/config/site';
import { Texts } from '@/i18n/texts';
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
    return (
        // Browser extensions write attributes here before React starts.
        <html
            suppressHydrationWarning
            lang={await getLocale()}
            className={`${nunito.variable} ${baloo.variable} ${geistMono.variable} antialiased`}
        >
            <body>
                {/* The browser downloads only the texts named here and in the routes. */}
                <NextIntlClientProvider messages={{}}>
                    <Texts names={['errors', 'status', 'locale']}>
                        <AppProviders>
                            {signedIn && <LocaleSync />}
                            {children}
                        </AppProviders>
                    </Texts>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
