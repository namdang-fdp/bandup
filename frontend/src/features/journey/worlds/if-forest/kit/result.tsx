/** The last card of a chapter: what you know now, what you do not, and where it goes on. */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { portrait } from '../../../data/cast';
import type { Pose, Text, Who } from '../../../data/types';
import { spoken, type Ask } from './ask';
import type { Saved } from './hand';
import { useText } from './hud';

export type Ending = {
    title: Text;
    who: Who;
    pose: Pose;
    known: readonly Text[];
    open?: readonly Text[];
    next?: Text;
};
function Result({
    ending: { title, who, pose, known, open = [], next },
    asks,
    saved,
    onAgain,
}: {
    ending: Ending;
    /** Those that were wrong at first are shown once more. */
    asks: readonly Ask[];
    saved: Saved;
    onAgain: () => void;
}) {
    const t = useTranslations('journey.street');
    const say = useText();
    const [{ missed, time }] = useState(saved);
    const again = asks.filter(({ id }) => missed[id]);
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    const list = (lines: readonly Text[]) => (
        <ul className="grid list-disc gap-1 pl-5 font-medium">
            {lines.map((line) => (
                <li key={line.en}>{say(line)}</li>
            ))}
        </ul>
    );
    return (
        <section
            aria-label={say(title)}
            data-written
            className={`${plate} animate-enter absolute top-1/2 left-[4%] z-20 grid max-h-[92%] w-[27rem] -translate-y-1/2 gap-3 overflow-auto bg-[#fff4e6] p-5 text-base leading-snug text-[#351d2d]`}
        >
            <div className="flex items-end gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={portrait(who, pose)}
                    alt=""
                    className="h-28 w-24 shrink-0 object-contain object-bottom"
                />
                <h2 className="pb-2 text-3xl leading-tight text-balance">
                    {say(title)}
                </h2>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#1d7a72]">
                    {t('done.known')}
                </h3>
                {list(known)}
            </div>
            {open.length > 0 && (
                <div>
                    <h3 className="mb-1 text-lg text-[#ba4374]">
                        {t('done.open')}
                    </h3>
                    {list(open)}
                </div>
            )}
            {next && (
                <p className="rounded-md bg-[#fbd452] p-3 text-lg">
                    {say(next)}
                </p>
            )}
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-2.5 font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                {asks.length > 0 && (
                    <p>
                        {say({ en: 'Said again', vi: 'Câu phải nói lại' })}:{' '}
                        {again.length
                            ? again
                                  .map(({ answer }) => spoken(answer))
                                  .join(' ')
                            : t('done.none')}
                    </p>
                )}
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href="/journey/if-forest"
                    className={`${button} bg-[#ba4374] text-white`}
                >
                    {t('back')}
                </Link>
                <button
                    type="button"
                    onClick={onAgain}
                    className={`${button} bg-white`}
                >
                    {t('restart')}
                </button>
            </div>
        </section>
    );
}

/** The card of one chapter. */
export const createEnding = (ending: Ending, asks: readonly Ask[]) =>
    function End({
        run,
        onAgain,
    }: {
        run: { hand: { game: Saved } };
        onAgain: () => void;
    }) {
        return (
            <Result
                ending={ending}
                asks={asks}
                saved={run.hand.game}
                onAgain={onAgain}
            />
        );
    };
