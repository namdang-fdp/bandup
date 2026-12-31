'use client';

/** The investigation board: every clue found, pinned and tied together. */
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import type { Clue } from '../data/types';
import { InkButton, Meaning } from './game';

export function Board({
    clues,
    onClose,
}: {
    clues: Clue[];
    onClose: () => void;
}) {
    const t = useTranslations('journey');
    const box = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        box.current?.showModal();
    }, []);
    return (
        <dialog
            ref={box}
            role="dialog"
            aria-label={t('board')}
            onClose={onClose}
            className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#160a2a] p-0 backdrop:bg-black/70"
        >
            <div className="flex h-full flex-col p-2 sm:p-5">
                <div className="flex items-center justify-between gap-3 pb-2">
                    <h2 className="font-heading text-2xl font-extrabold text-[#ffd36b]">
                        {t('board')}
                    </h2>
                    <InkButton
                        aria-label={t('close')}
                        data-play="close"
                        onClick={() => box.current?.close()}
                        className="px-3"
                    >
                        <X className="size-5" />
                    </InkButton>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border-[10px] border-[#7a3b32] bg-[#d9914f] bg-[radial-gradient(rgba(90,40,10,0.25)_1px,transparent_1.5px)] bg-[length:9px_9px] p-3 sm:p-6">
                    {clues.length === 0 ? (
                        <p className="rounded-lg bg-[#fff6e6] p-4 text-center font-bold text-[#3b1d4f]">
                            {t('noClues')}
                        </p>
                    ) : (
                        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
                            {clues.map((clue, i) => (
                                <li
                                    key={clue.id}
                                    className="journey-pop relative rounded-md bg-[#fffdf4] p-2 text-[#3b1d4f] shadow-xl"
                                    style={{
                                        rotate: `${((i * 7) % 5) - 2}deg`,
                                        animationDelay: `${i * 50}ms`,
                                    }}
                                >
                                    <span
                                        aria-hidden
                                        className="absolute -top-2 left-1/2 z-10 size-4 rounded-full border-2 border-[#3b1d4f] bg-[#e8468a]"
                                    />
                                    {/* A thread to the next pin. */}
                                    {i < clues.length - 1 && (
                                        <span
                                            aria-hidden
                                            className="absolute -top-0.5 left-1/2 h-0.5 w-[calc(100%+1rem)] origin-left bg-[#c2185b]/70"
                                            style={{
                                                rotate: `${i % 2 ? -5 : 5}deg`,
                                            }}
                                        />
                                    )}
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={`/journey/${clue.image}.webp`}
                                        alt=""
                                        className="mt-2 h-20 w-full rounded-sm object-contain"
                                    />
                                    <p
                                        lang="en"
                                        className="font-heading pt-1 text-sm leading-tight font-extrabold"
                                    >
                                        {clue.title.en}
                                    </p>
                                    <Meaning
                                        text={clue.text}
                                        className="text-xs font-semibold"
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </dialog>
    );
}
