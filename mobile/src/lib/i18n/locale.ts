import Storage from 'expo-sqlite/kv-store';
import { createStore } from '~/lib/store';

export const locales = ['vi', 'en'] as const;
export type Locale = (typeof locales)[number];
export const isLocale = (value: unknown): value is Locale =>
    locales.includes(value as Locale);

const key = 'locale';
const read = () => {
    const saved = Storage.getItemSync(key);
    return isLocale(saved) ? saved : null;
};

export const localeStore = createStore<Locale>(read() ?? 'vi');

export function setLocale(locale: Locale) {
    Storage.setItemSync(key, locale);
    localeStore.set(locale);
}
/** Null when nobody chose a language on this phone. The default is not a choice. */
export const chosenLocale = read;
