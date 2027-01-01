import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';
import { plate } from '@/features/town/components/plate';
import type { News } from '../chapter';

/** Stays for a moment. A note then flies into the notebook. */
export function Notice({ news, onDone }: { news: News; onDone: () => void }) {
    const t = useTranslations('journey.street');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const done = useEffectEvent(onDone);
    useEffect(() => {
        const timer = setTimeout(() => done(), 4200);
        return () => clearTimeout(timer);
    }, []);
    return (
        <div className="pointer-events-none absolute inset-x-4 bottom-6 z-20 grid justify-items-center text-[#351d2d]">
            <div
                role="status"
                data-written
                className={`${plate} max-w-xl bg-[#fff4e6] px-4 py-3 text-center text-lg leading-snug ${'note' in news ? 'journey-note' : 'journey-pop'}`}
            >
                {'note' in news ? (
                    <>
                        <span className="mb-1 block text-sm text-[#ba4374]">
                            {t('added')}
                            {news.by && ` · ${news.by[locale]}`}
                        </span>
                        {news.note[locale]}
                    </>
                ) : (
                    <>
                        {news.line.en}
                        <span lang="vi" className="block font-medium">
                            {news.line.vi}
                        </span>
                    </>
                )}
            </div>
        </div>
    );
}
