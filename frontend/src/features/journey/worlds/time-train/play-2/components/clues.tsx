import { useMeanings } from '../../../../street/hooks/use-meanings';
import { sentence } from '../../../../street/logic/sentence';
import { useLang } from '../../place/components/panels';
import { asks, CHANGES, list, said } from '../data/talk';
import type { DifferencesRun } from '../engine/run';

/** What is not as it was, and what Ms. Vy has written and said. */
export function Clues({ run }: { run: DifferencesRun }) {
    const lang = useLang();
    const meanings = useMeanings();
    const { found, read, stage } = run.game;
    return (
        <div className="grid gap-4">
            <section>
                <h2 className="mb-2 text-2xl">
                    {lang === 'vi' ? 'Chỗ đã khác' : 'What has changed'}
                </h2>
                <ol className="grid list-decimal gap-2 pl-5">
                    {CHANGES.map((id) => (
                        <li key={id} className="leading-snug">
                            {found.includes(id) ? (
                                <>
                                    <span lang="en">
                                        {sentence(asks[id], asks[id].answer)}
                                    </span>
                                    {meanings && (
                                        <span className="block text-base opacity-70">
                                            {asks[id].meaning}
                                        </span>
                                    )}
                                </>
                            ) : (
                                '…'
                            )}
                        </li>
                    ))}
                </ol>
            </section>
            {read && (
                <section>
                    <h2 className="mb-2 text-2xl">{list.title[lang]}</h2>
                    <p lang="en" className="leading-snug">
                        {list.en.join(' ')}
                    </p>
                    {meanings && found.includes('bread') && (
                        <p className="text-base opacity-70">
                            {list.vi.join(' ')}
                        </p>
                    )}
                </section>
            )}
            {(stage === 'locker' || stage === 'done') && (
                <p className="leading-snug">
                    <span lang="en">“{said.since.en}”</span>
                    {meanings && (
                        <span className="block text-base opacity-70">
                            {said.since.vi}
                        </span>
                    )}
                </p>
            )}
        </div>
    );
}
