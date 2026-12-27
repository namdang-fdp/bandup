import { useLocale, useTranslations } from 'next-intl';
import type { Voice } from '../api/speaking';

const known = ['US', 'GB', 'AU', 'IE', 'CA', 'NZ', 'IN', 'ZA', 'SG'] as const;
/** Of a locale, or of the code of a voice. */
export const regionOf = (from: string) => from.split('-')[1] ?? '';

/** "Sonia" and "Giọng Anh". The code alone is enough while the list of voices is on its way. */
export function useVoiceText() {
    const t = useTranslations('speaking.voice');
    const locale = useLocale();
    const accent = (from: string) => {
        const region = known.find((code) => code === regionOf(from));
        if (region) return t(`accent.${region}`);
        // Azure may add a country that nobody here has thought of.
        const names = new Intl.DisplayNames([locale], { type: 'region' });
        return t('accent.other', { country: names.of(regionOf(from)) ?? from });
    };
    return {
        accent,
        name: (code: string, voices?: Voice[]) =>
            voices?.find((voice) => voice.code === code)?.name ??
            code.replace(/^\w+-\w+-|Neural$/g, ''),
    };
}
