'use client';

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';
import { useMemo, type ReactNode } from 'react';
import { merge } from './pick';

/** Adds texts to those around it. next-intl itself would replace them. */
export function TextProvider({
    messages,
    children,
}: {
    messages: object;
    children: ReactNode;
}) {
    const locale = useLocale();
    const around = useMessages();
    const all = useMemo(
        () => merge(around, messages as typeof around),
        [around, messages],
    );
    return (
        <NextIntlClientProvider locale={locale} messages={all}>
            {children}
        </NextIntlClientProvider>
    );
}
