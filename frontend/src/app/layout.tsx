import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { site } from '@/config/site';
import { AppProviders } from '@/providers/app-providers';
import './globals.css';

export const metadata: Metadata = {
    title: { default: site.name, template: `%s | ${site.name}` },
    description: site.description,
};

const geistSans = Geist({
    variable: '--font-geist-sans',
    subsets: ['latin', 'vietnamese'],
});

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin', 'vietnamese'],
});

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html
            lang="vi"
            suppressHydrationWarning
            className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
            <body>
                <AppProviders>{children}</AppProviders>
            </body>
        </html>
    );
}
