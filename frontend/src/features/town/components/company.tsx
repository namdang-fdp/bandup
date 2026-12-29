import { useTranslations } from 'next-intl';
import { useLive } from '@/lib/live/live';
import type { StrollView } from '../hooks/use-stroll';
import { button, plate } from './plate';

/** Who else is here, or why nobody is. Nothing at all for who walks alone. */
export function Company({ stroll }: { stroll: StrollView }) {
    const t = useTranslations('town.company');
    const online = useLive(({ state }) => state === 'open');
    const { state, people, enter } = stroll;
    if (state === 'alone') return null;
    const away = state === 'elsewhere' || state === 'removed';
    const text = state === 'inside' && !online ? 'lost' : state;
    return (
        <div className="absolute top-19 left-4.5 z-10 flex max-w-[calc(100%-2.25rem)] flex-wrap items-center gap-2.5">
            <output
                className={`${plate} bg-[#fff4e6] px-3 pt-2 pb-1.5 text-[15px] leading-normal font-medium`}
            >
                {text === 'inside'
                    ? t('count', { count: people.length })
                    : t(text)}
            </output>
            {away && (
                <button
                    type="button"
                    className={`${button} bg-[#fbd452]`}
                    onClick={enter}
                >
                    {t('back')}
                </button>
            )}
        </div>
    );
}
