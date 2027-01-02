import { useMeanings } from '../../../../street/hooks/use-meanings';
import { useLang } from '../../place/components/panels';
import { fullOf, GATES, LETTER, PAGE, PAPERS } from '../data/talk';
import type { BossRun } from '../engine/run';
import { STAGES } from '../logic/game';

/** What you have read and done so far. What is still a puzzle has no meaning yet. */
export function Clues({ run }: { run: BossRun }) {
    const lang = useLang();
    const meanings = useMeanings();
    const { stage, step } = run.game;
    const at = STAGES.indexOf(stage);
    const past = (each: (typeof STAGES)[number]) => at > STAGES.indexOf(each);
    const gates = past('three') ? GATES.length : stage === 'three' ? step : 0;
    const papers = past('one') ? PAPERS.length : stage === 'one' ? step : 0;
    const vi = lang === 'vi';
    const all = [
        ...PAPERS.slice(0, papers).map(({ en, vi: own }) => [en, own]),
        ...(past('two') ? [[PAGE.en, PAGE.vi]] : []),
        ...GATES.slice(0, gates).map((gate) => [fullOf(gate), gate.vi]),
        ...(past('four') ? [[LETTER.en.join(' '), LETTER.vi.join(' ')]] : []),
    ];
    return (
        <section>
            <h2 className="mb-2 text-2xl">
                {vi ? 'Đã đọc trong toa của Đồng Hồ Cát' : 'What Bu has read'}
            </h2>
            {!all.length && (
                <p className="leading-snug">
                    {vi
                        ? 'Chưa có gì. Đọc xong tờ nào, Bu ghi tờ đó vào đây kèm nghĩa.'
                        : 'Nothing yet. What you have read and done comes here.'}
                </p>
            )}
            <ul className="grid gap-3">
                {all.map(([en, own]) => (
                    <li key={en} className="leading-snug">
                        <span lang="en">{en}</span>
                        {meanings && (
                            <span
                                lang="vi"
                                className="block text-base opacity-70"
                            >
                                {own}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
