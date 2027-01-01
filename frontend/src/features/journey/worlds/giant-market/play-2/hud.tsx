import { Volume2 } from 'lucide-react';
import { plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../street/chapter';
import { Tasks, useText, useTurn } from '../kit/hud';
import { End, Said } from '../kit/pages';
import { MOST, type TowerRun } from './run';
import { ALL, NOTE, outcome } from './talk';

const words = {
    says: { en: 'Mrs. Nga says', vi: 'Cô Nga bảo' },
    how: {
        en: 'Stand in front of it. Hold E, let go, hold again.',
        vi: 'Đứng trước món đồ. Giữ E, thả ra, rồi giữ tiếp: giữ một hơi là tháp lắc.',
    },
    leans: { en: 'The tower leans', vi: 'Tháp nghiêng' },
    receipt: { en: 'Receipt', vi: 'Biên lai' },
    jacket: { en: '1 jacket', vi: '1 áo khoác' },
    dress: { en: '1 dress', vi: '1 cái váy' },
    from: { en: 'Clothes shop', vi: 'Tiệm quần áo' },
    lost: { en: 'LOST!', vi: 'MẤT ĐỒ!' },
    thanks: { en: 'Thank you! Na', vi: 'Cảm ơn! Na' },
} as const;

/** What you have to take, only in English. It stays until you have it. */
function Call({ game: { run, say } }: { game: Game<TowerRun> }) {
    const text = useText();
    const { round, tilt } = run;
    if (!round) return null;
    return (
        <section
            data-written
            className={`${plate} journey-pop absolute top-24 left-1/2 z-10 w-[min(44rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 py-2.5 text-[#351d2d]`}
        >
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    aria-label={text(words.says)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => say([round.call])}
                    className="flex shrink-0 items-center gap-1.5 rounded-md border-2 border-[#351d2d] bg-[#fbd452] px-2 py-1 text-base font-bold"
                >
                    <Volume2 aria-hidden className="size-5" />
                    {text(words.says)}
                </button>
                <p lang="en" className="flex-1 text-[22px] leading-tight">
                    {round.call.en}
                </p>
                <p className="shrink-0 text-center text-base leading-tight">
                    {text(words.leans)}
                    <span
                        role="img"
                        aria-label={`${tilt}/${MOST}`}
                        className="mt-1 flex justify-center gap-1.5"
                    >
                        {Array.from({ length: MOST }, (_, i) => (
                            <span
                                key={i}
                                className={`h-5 w-4 rounded-[3px] border-2 border-[#351d2d] ${i < tilt ? 'rotate-12 bg-[#e0312f]' : 'bg-white'}`}
                            />
                        ))}
                    </span>
                </p>
            </div>
            <p className="mt-1 text-base">{text(words.how)}</p>
        </section>
    );
}

function Receipt() {
    const text = useText();
    return (
        <div
            data-written
            className={`${plate} journey-pop absolute top-28 left-10 z-10 w-64 -rotate-2 bg-white px-5 py-4 text-[#351d2d]`}
        >
            <h2 className="border-b-2 border-dashed border-[#351d2d]/40 pb-1 text-center text-xl">
                RECEIPT
                <span className="block text-base font-medium">
                    {text(words.receipt)}
                </span>
            </h2>
            {[words.jacket, words.dress].map((row) => (
                <p key={row.en} className="mt-2 text-lg leading-tight">
                    {row.en}
                    <span className="block text-base font-medium opacity-75">
                        {row.vi}
                    </span>
                </p>
            ))}
            <p className="mt-3 border-t-2 border-dashed border-[#351d2d]/40 pt-2 text-center text-lg leading-tight">
                {words.from.en}
                <span className="block text-base font-medium opacity-75">
                    {words.from.vi}
                </span>
            </p>
        </div>
    );
}

/** The whole note. What you choose is stuck on at once. */
function Note({ run }: { run: TowerRun }) {
    const text = useText();
    const { said } = run.tale.game;
    return (
        <div
            data-written
            className={`${plate} journey-pop absolute top-24 left-6 z-10 w-[27rem] -rotate-1 bg-white px-5 py-4 text-[#351d2d]`}
        >
            <h2 className="text-2xl">
                {words.lost.en}
                <span className="ml-2 text-base font-medium">
                    {text(words.lost)}
                </span>
            </h2>
            {NOTE.map(({ id, frame, meaning, options }) => {
                const [before, after] = frame!.split('___');
                const mine = run.tale.task?.id === id;
                return (
                    <p
                        key={id}
                        className={`mt-1.5 rounded px-1 text-lg leading-snug font-semibold ${mine ? 'bg-[#ffe3ee]' : ''}`}
                    >
                        {before}
                        {said[id] ? (
                            <span className="journey-pop rounded bg-[#ffe08a] px-1.5">
                                {options.find((option) => option.right)?.text}
                            </span>
                        ) : (
                            <span className="inline-block w-12 border-b-4 border-dotted border-[#ba4374]" />
                        )}
                        {after}
                        {said[id] && (
                            <span
                                lang="vi"
                                className="block text-base font-medium opacity-80"
                            >
                                {meaning}
                            </span>
                        )}
                    </p>
                );
            })}
            <p className="mt-2 text-right text-lg">{words.thanks.en}</p>
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<TowerRun>) {
    const { run, street } = game;
    useTurn(street);
    if (off) return null;
    return (
        <>
            {!covered && <Call game={game} />}
            {!covered && run.paper === 'receipt' && <Receipt />}
            {!covered && run.paper === 'note' && <Note run={run} />}
            <Tasks game={game} covered={covered} />
        </>
    );
}

export const Clues = ({ run }: { run: TowerRun }) => (
    <Said run={run} tasks={ALL} />
);
export const Ending = ({
    run,
    onAgain,
}: {
    run: TowerRun;
    onAgain: () => void;
}) => <End run={run} tasks={ALL} outcome={outcome} onAgain={onAgain} />;
