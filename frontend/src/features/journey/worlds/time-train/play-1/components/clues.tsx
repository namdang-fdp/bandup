import { useMeanings } from '../../../../street/hooks/use-meanings';
import { NAMES } from '../../../../data/cast';
import { useLang } from '../../place/components/panels';
import { photos, PHOTOS, told, WITNESSES } from '../data/talk';
import type { TunnelRun } from '../engine/run';

/** What they said about the dark, and what the photos show. */
export function Clues({ run }: { run: TunnelRun }) {
    const lang = useLang();
    const meanings = useMeanings();
    const { asked, photos: have } = run.game;
    return (
        <div className="grid gap-4">
            <section>
                <h2 className="mb-2 text-2xl">
                    {lang === 'vi' ? 'Lúc đèn tắt' : 'When the lights went out'}
                </h2>
                <ul className="grid gap-2.5">
                    {WITNESSES.map((who) => (
                        <li key={who} className="leading-snug">
                            <b className="text-[#ba4374]">{NAMES[who]}</b>{' '}
                            {asked.includes(who) ? (
                                <>
                                    <span lang="en">“{told[who].en}”</span>
                                    {meanings &&
                                        !run.hidesMeaning(told[who]) && (
                                            <span className="block text-base opacity-70">
                                                {told[who].vi}
                                            </span>
                                        )}
                                </>
                            ) : (
                                '…'
                            )}
                        </li>
                    ))}
                </ul>
            </section>
            <section>
                <h2 className="mb-2 text-2xl">
                    {lang === 'vi' ? 'Ảnh trong hầm' : 'Photos in the tunnel'}
                </h2>
                <ol className="grid list-decimal gap-1.5 pl-5 font-medium">
                    {PHOTOS.map((id) => (
                        <li key={id}>
                            {have.includes(id)
                                ? photos[id].shows[lang]
                                : photos[id].want[lang]}
                        </li>
                    ))}
                </ol>
            </section>
        </div>
    );
}
