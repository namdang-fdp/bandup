import { useTranslations } from 'next-intl';

const passage = / – P(\d+)$/;

/** Where the words of a deck come from, in the language of the page. Null when nobody said. */
export function useSource(source: string | null | undefined) {
    const t = useTranslations('vocabulary');
    if (!source?.trim()) return null;
    const number = passage.exec(source)?.[1];
    return number
        ? t('source', { book: source.replace(passage, ''), number })
        : source;
}
