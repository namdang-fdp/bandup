import { useTranslations } from 'next-intl';

export function CommentsTitle({ count }: { count?: number }) {
    const t = useTranslations('blog.comments');
    return (
        <h2 id="comments" className="scroll-mt-6 text-2xl">
            {t('title')}
            {count ? ` · ${count}` : ''}
        </h2>
    );
}
