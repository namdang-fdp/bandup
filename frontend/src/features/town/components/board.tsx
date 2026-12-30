import { useTranslations } from 'next-intl';
import { usePeople } from '../hooks/use-people';
import type { AlleyPerson } from '../live/api';
import { button, plate } from './plate';

/** How many it names after those who are called. */
const NEXT = 3;

type BoardProps = {
    alleyId: string;
    onCheer: () => void;
    /** Lies on a page: as low as it can be, and gone when nobody waits. */
    flat?: boolean;
};

/** Who of this alley is called into the speaking room, and who comes after them. */
export function Board({ alleyId, onCheer, flat = false }: BoardProps) {
    const t = useTranslations('town.board');
    const { data = [] } = usePeople(alleyId);
    const called = data.filter(({ speaking }) => speaking === 'CALLED');
    const next = data
        .filter(({ speaking }) => speaking === 'WAITING')
        .sort((a, b) => a.place! - b.place!)
        .slice(0, NEXT);
    const empty = !called.length && !next.length;
    if (empty && flat) return null;
    const name = ({ me, displayName }: AlleyPerson) =>
        me ? t('you') : displayName;
    return (
        <section
            aria-label={t('title')}
            className={`${plate} pointer-events-auto grid shrink-0 ${flat ? '' : 'w-60'} gap-1.5 bg-[#2b4a43] px-3 pt-2.5 pb-3 text-[15px] leading-normal text-[#fff4e6]`}
        >
            <h2>{t('title')}</h2>
            {empty ? (
                <p className="font-medium group-data-far:hidden">
                    {t('empty')}
                </p>
            ) : (
                <div
                    className={`gap-1.5 group-data-far:hidden ${flat ? 'flex items-end justify-between' : 'grid'}`}
                >
                    <div className="grid min-w-0 gap-1.5">
                        {called.map((person) => (
                            <p
                                key={person.userId}
                                className="truncate text-lg text-[#fbd452]"
                            >
                                {t('called', { name: name(person) })}
                            </p>
                        ))}
                        {next.length > 0 && (
                            <ul className="font-medium">
                                {next.map((person) => (
                                    <li
                                        key={person.userId}
                                        className="truncate"
                                    >
                                        {t('next', {
                                            name: name(person),
                                            place: person.place!,
                                        })}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <button
                        type="button"
                        className={`${button} mt-1 shrink-0 justify-self-start bg-[#fbd452] text-[15px] text-[#351d2d]`}
                        onClick={onCheer}
                    >
                        {t('cheer')}
                    </button>
                </div>
            )}
        </section>
    );
}
