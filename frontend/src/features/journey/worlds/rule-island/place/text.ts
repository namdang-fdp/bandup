import { useLocale } from 'next-intl';
import type { Text } from '../../../data/types';

/** Words of this world, in the language of the page. */
export function useText() {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (text: Text) => text[locale];
}
