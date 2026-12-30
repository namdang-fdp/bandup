import './plural-rules';
import type { ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { useStore } from '~/lib/store';
import { localeStore } from './locale';
import { messages } from './messages';

export function I18n({ children }: { children: ReactNode }) {
    const locale = useStore(localeStore);
    return (
        <IntlProvider
            locale={locale}
            messages={messages[locale]}
            // The same as on the site.
            timeZone="Asia/Ho_Chi_Minh"
        >
            {children}
        </IntlProvider>
    );
}
