import { useMeanings } from '../../../../street/hooks/use-meanings';
import { sentence } from '../../../../street/logic/sentence';
import { useLang } from '../../place/components/panels';
import { asks, claim, PAGES } from '../data/talk';
import type { TornRun } from '../engine/run';
import { STAGES } from '../logic/game';

/** His notebook put together again, and what he said in the tunnel. */
export function Clues({ run }: { run: TornRun }) {
    const lang = useLang();
    const meanings = useMeanings();
    const { pages, stage, missed } = run.game;
    const late = STAGES.indexOf(stage) > STAGES.indexOf('opened');
    return (
        <section>
            <h2 className="mb-2 text-2xl">
                {lang === 'vi' ? 'Sổ trực của chú Quang' : "Mr. Quang's notes"}
            </h2>
            <ol className="grid gap-3">
                {PAGES.slice(0, pages).map(({ en, vi, time, from }, i) => (
                    <li key={time} className="leading-snug">
                        <span lang="en">{en}</span>
                        {/* The last one is still the puzzle. */}
                        {meanings &&
                            (i < pages - 1 ||
                                pages === PAGES.length ||
                                (missed[`page${pages}`] ?? 0) > 1) && (
                                <span className="block text-base opacity-70">
                                    {vi}
                                </span>
                            )}
                        <span className="block text-base opacity-70">
                            {from[lang]}
                        </span>
                    </li>
                ))}
                {pages < PAGES.length && <li>…</li>}
            </ol>
            {pages === PAGES.length && (
                <p className="mt-4 leading-snug">
                    <span className="block text-base">
                        {lang === 'vi'
                            ? 'Chú nói trong hầm'
                            : 'What he said in the tunnel'}
                    </span>
                    <span lang="en">{claim.en}</span>
                    {meanings && (
                        <span className="block text-base opacity-70">
                            {claim.vi}
                        </span>
                    )}
                </p>
            )}
            {late && (
                <p className="mt-3 leading-snug" lang="en">
                    {sentence(asks.opened, asks.opened.answer)}
                </p>
            )}
        </section>
    );
}
