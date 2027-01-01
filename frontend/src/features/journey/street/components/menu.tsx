import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Chapter } from '../chapter';
import { Key } from './key';

const KEYS = [
    [['W', 'A', 'S', 'D'], 'walk'],
    [['Shift'], 'run'],
    [['Space'], 'jump'],
    [['E'], 'use'],
    [['F'], 'torch'],
    [['1', '2', '3', 'Enter'], 'build'],
    [['N'], 'notebook'],
    [['T'], 'meanings'],
    [['Esc'], 'pause'],
] as const;

/** Every key, and what is special in this chapter. */
function Keys({ tip }: Pick<Chapter, 'tip'>) {
    const t = useTranslations('journey.street.guide');
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (
        <section>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5">
                {KEYS.map(([keys, name]) => (
                    <div key={name} className="contents">
                        <dt className="flex justify-end gap-1">
                            {keys.map((key) => (
                                <Key key={key}>{key}</Key>
                            ))}
                        </dt>
                        <dd className="leading-snug font-medium">{t(name)}</dd>
                    </div>
                ))}
            </dl>
            {tip && (
                <p className="mt-4 rounded-lg bg-[#fbd452] p-3 leading-snug font-semibold">
                    {tip[locale]}
                </p>
            )}
        </section>
    );
}

function Sheet({
    label,
    wide,
    children,
}: {
    label: string;
    wide?: boolean;
    children: ReactNode;
}) {
    return (
        <div className="absolute inset-0 z-40 grid place-items-center bg-[#1c1236]/60 p-6">
            <div
                role="dialog"
                aria-modal
                aria-label={label}
                className={`${plate} animate-enter grid max-h-full w-full gap-6 overflow-auto bg-[#fff4e6] p-7 text-[#351d2d] ${wide ? 'max-w-3xl' : 'max-w-lg'}`}
            >
                <h2 className="text-3xl">{label}</h2>
                {children}
            </div>
        </div>
    );
}

/** Before the first game: the keys, once. */
export function Guide({
    tip,
    onStart,
}: Pick<Chapter, 'tip'> & { onStart: () => void }) {
    const t = useTranslations('journey.street');
    return (
        <Sheet label={t('guide.title')}>
            <Keys tip={tip} />
            <button
                type="button"
                autoFocus
                onClick={onStart}
                className={`${button} justify-self-center bg-[#ba4374] px-8 text-xl text-white`}
            >
                {t('guide.start')}
            </button>
        </Sheet>
    );
}

/** On or off, as it is now. */
function Switch({
    on,
    onFlip,
    children,
}: {
    on: boolean;
    onFlip: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            onClick={onFlip}
            className="flex cursor-pointer items-center justify-between gap-4 rounded-md py-1 text-left font-semibold outline-offset-3 outline-[#ba4374] focus-visible:outline-3"
        >
            {children}
            <span
                aria-hidden
                className={`flex h-7 w-12 shrink-0 rounded-full border-2 border-[#351d2d] p-0.5 transition-colors ${on ? 'justify-end bg-[#4fb39f]' : 'bg-[#e6d3df]'}`}
            >
                <span className="h-full w-5 rounded-full border-2 border-[#351d2d] bg-white" />
            </span>
        </button>
    );
}

type MenuProps = Pick<Chapter, 'tip'> & {
    /** The address of the map. */
    map: string;
    sound: boolean;
    onSound: () => void;
    meanings: boolean;
    onMeanings: () => void;
    /** Only where there are questions with a limit. */
    timed?: boolean;
    onTimed: () => void;
    onResume: () => void;
    /** Only where there is a film. */
    onFilm?: () => void;
    onAgain: () => void;
};

/** Esc: the game waits. What you can change is on the left, how to play on the right. */
export function Menu({
    map,
    tip,
    sound,
    onSound,
    meanings,
    onMeanings,
    timed,
    onTimed,
    onResume,
    onFilm,
    onAgain,
}: MenuProps) {
    const t = useTranslations('journey.street');
    /** Starting again loses the game, so it asks once more. */
    const [sure, setSure] = useState(false);
    return (
        <Sheet label={t('paused')} wide>
            <div className="grid grid-cols-[17rem_1fr] gap-8">
                <div className="grid content-start gap-3">
                    <button
                        type="button"
                        autoFocus
                        onClick={onResume}
                        className={`${button} bg-[#ba4374] pt-3 pb-2.5 text-lg text-white`}
                    >
                        {t('resume')}
                    </button>
                    <div className="my-1 grid gap-2 border-y-2 border-dashed border-[#351d2d]/30 py-3">
                        <Switch on={sound} onFlip={onSound}>
                            {t('menu.sound')}
                        </Switch>
                        <Switch on={meanings} onFlip={onMeanings}>
                            {t('menu.meanings')}
                        </Switch>
                        {timed !== undefined && (
                            <Switch on={timed} onFlip={onTimed}>
                                {t('menu.timed')}
                            </Switch>
                        )}
                    </div>
                    {onFilm && (
                        <button
                            type="button"
                            onClick={onFilm}
                            className={`${button} bg-white`}
                        >
                            {t('film.again')}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => (sure ? onAgain() : setSure(true))}
                        onBlur={() => setSure(false)}
                        className={`${button} ${sure ? 'bg-[#fbd452]' : 'bg-white'}`}
                    >
                        <span aria-live="polite">
                            {t(sure ? 'menu.sure' : 'restart')}
                        </span>
                    </button>
                    <Link
                        href={map}
                        className={`${button} bg-white text-center`}
                    >
                        {t('back')}
                    </Link>
                </div>
                <div className="border-l-2 border-dashed border-[#351d2d]/30 pl-8">
                    <h3 className="mb-3 text-lg">{t('guide.title')}</h3>
                    <Keys tip={tip} />
                </div>
            </div>
        </Sheet>
    );
}
