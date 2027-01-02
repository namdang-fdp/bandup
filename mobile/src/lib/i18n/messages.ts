import siteEn from '../../../../frontend/messages/en.json';
import siteVi from '../../../../frontend/messages/vi.json';
import en from '../../../messages/en.json';
import vi from '../../../messages/vi.json';
import type { Locale } from './locale';

/** The words of the site, and under `app` what only this app says. */
export const messages = {
    vi: { ...siteVi, app: vi },
    en: { ...siteEn, app: en },
};

declare module 'use-intl' {
    interface AppConfig {
        Locale: Locale;
        Messages: (typeof messages)['vi'];
    }
}
