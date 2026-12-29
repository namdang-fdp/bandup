import { useTranslations } from 'next-intl';
import { useLive } from '@/lib/live/live';
import { useNameOnly, usePeople } from '../hooks/use-people';
import type { StrollView } from '../hooks/use-stroll';
import { button, plate } from './plate';

/** Who else is here, or why nobody is. Nothing at all for who walks alone. */
export function Company({ stroll }: { stroll: StrollView }) {
    const t = useTranslations('town.company');
    const online = useLive(({ state }) => state === 'open');
    const { state, people, visit, enter } = stroll;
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
            {visit?.locked && (
                <p
                    role="status"
                    className={`${plate} max-w-md bg-[#fbd452] px-3 pt-2 pb-1.5 text-[15px] leading-normal font-medium`}
                >
                    {t('locked')}
                </p>
            )}
            {text === 'inside' && visit && <NameOnly alleyId={visit.id} />}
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

/** Whether the others see more of you than your name. */
function NameOnly({ alleyId }: { alleyId: string }) {
    const t = useTranslations('town.company');
    const me = usePeople(alleyId).data?.find((one) => one.me);
    const choose = useNameOnly(alleyId);
    if (!me) return null;
    if (!me.canChoose)
        return (
            <p
                className={`${plate} bg-[#fff4e6] px-3 pt-2 pb-1.5 text-[15px] leading-normal font-medium`}
            >
                {t('hiddenPage')}
            </p>
        );
    const on = choose.isPending ? choose.variables : me.nameOnly;
    return (
        <button
            type="button"
            aria-pressed={on}
            disabled={choose.isPending}
            className={`${button} ${on ? 'bg-[#fbd452]' : 'bg-[#fff4e6]'} text-[15px]`}
            onClick={() => choose.mutate(!on)}
        >
            {t('nameOnly')}
        </button>
    );
}
