import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { clue, grammar, questions, slip } from '../data/mission';
import type { Mission } from '../logic/mission';

type NotebookProps = {
    mission: Mission;
    /** The page that explains what went wrong. */
    page?: number;
    onClose: () => void;
};

/** Clues on the left, grammar on the right. The game waits meanwhile. */
export function Notebook({ mission, page, onClose }: NotebookProps) {
    const t = useTranslations('journey.street');
    const open = useRef<HTMLDivElement>(null);
    const wanted = useRef<HTMLElement>(null);
    useEffect(() => {
        open.current?.focus();
        wanted.current?.scrollIntoView({ block: 'nearest' });
    }, []);
    const heard = questions.filter(({ id }) => mission.solved.includes(id));
    return (
        <div
            className="absolute inset-0 z-40 grid place-items-center bg-[#1c1236]/60 p-6"
            onClick={onClose}
        >
            <div
                ref={open}
                role="dialog"
                aria-modal
                aria-label={t('notebook')}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                className={`${plate} animate-enter grid max-h-full w-full max-w-4xl grid-cols-2 gap-6 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d] outline-none`}
            >
                <section>
                    <h2 className="mb-3 text-2xl">{t('clues')}</h2>
                    {!mission.slip && !heard.length && (
                        <p className="font-medium">{t('noClues')}</p>
                    )}
                    {mission.slip && <Slip />}
                    <ul className="mt-4 grid gap-2.5">
                        {heard.map(({ id, reply }) => (
                            <li key={id}>
                                Nam: “{reply.en}”
                                <span
                                    lang="vi"
                                    className="block text-sm font-medium opacity-75"
                                >
                                    {reply.vi}
                                </span>
                            </li>
                        ))}
                    </ul>
                    {mission.segment === 'done' && (
                        <p className="mt-4 rounded-md bg-[#fbd452] p-3">
                            {clue.title.en}: {clue.text.en}
                        </p>
                    )}
                </section>
                <section className="border-l-2 border-dashed border-[#351d2d]/30 pl-6">
                    <h2 className="mb-3 text-2xl">{t('grammar')}</h2>
                    <ul className="grid gap-3">
                        {grammar.map(({ title, note }, i) => (
                            <li
                                key={title.en}
                                ref={(item) => {
                                    if (i === page) wanted.current = item;
                                }}
                                className={`rounded-lg p-3 ${i === page ? 'bg-[#fbd452] outline-3 outline-[#ba4374]' : 'bg-white/60'}`}
                            >
                                <h3>
                                    {title.en}{' '}
                                    <span
                                        lang="vi"
                                        className="font-medium opacity-75"
                                    >
                                        · {title.vi}
                                    </span>
                                </h3>
                                <p className="mt-1.5 text-lg">{note.en}</p>
                                <p lang="vi" className="font-medium">
                                    {note.vi}
                                </p>
                            </li>
                        ))}
                    </ul>
                </section>
                <button
                    type="button"
                    onClick={onClose}
                    className={`${button} col-span-2 justify-self-center bg-[#ba4374] text-white`}
                >
                    {t('close')} (N)
                </button>
            </div>
        </div>
    );
}

export function Slip({ meaning = true }: { meaning?: boolean }) {
    const t = useTranslations('journey.street');
    return (
        <div className="rotate-[-1.2deg] rounded-sm border-2 border-[#351d2d] bg-white px-4 py-3 font-bold text-[#351d2d] shadow-[0_4px_0_#351d2d]">
            <h3 className="mb-1.5 text-sm tracking-wide text-[#ba4374]">
                {t('slip')}
            </h3>
            {slip.map(({ en, vi }) => (
                <p key={en} className="text-lg leading-snug" title={vi}>
                    {en}
                    {meaning && (
                        <span
                            lang="vi"
                            className="block text-sm font-medium opacity-70"
                        >
                            {vi}
                        </span>
                    )}
                </p>
            ))}
        </div>
    );
}
