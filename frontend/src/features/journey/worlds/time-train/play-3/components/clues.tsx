import { useMeanings } from '../../../../street/hooks/use-meanings';
import { sentence } from '../../../../street/logic/sentence';
import { useLang } from '../../place/components/panels';
import { LINKS } from '../data/talk';
import type { ChainRun } from '../engine/run';

/** The chain of causes, from the end to the beginning. */
export function Clues({ run }: { run: ChainRun }) {
    const lang = useLang();
    const meanings = useMeanings();
    return (
        <section>
            <h2 className="mb-2 text-2xl">
                {lang === 'vi' ? 'Lần ngược từ 5:40' : 'Back from 5:40'}
            </h2>
            <ol className="grid list-decimal gap-3 pl-5">
                {LINKS.map(({ id, ask, title, paper, meaning }, i) => (
                    <li key={id} className="leading-snug">
                        {i < run.game.links ? (
                            <>
                                <span lang="en">
                                    {sentence(ask, ask.answer)}
                                </span>
                                {meanings && (
                                    <span className="block text-base opacity-70">
                                        {ask.meaning}
                                    </span>
                                )}
                                <span className="mt-1 block text-base">
                                    {title[lang]}:{' '}
                                    <span lang="en">“{paper}”</span>
                                    {meanings && ` (${meaning})`}
                                </span>
                            </>
                        ) : (
                            '…'
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}
