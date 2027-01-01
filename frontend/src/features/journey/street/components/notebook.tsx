import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Chapter } from '../chapter';

type NotebookProps = {
    grammar: Chapter['grammar'];
    /** The page that explains what went wrong. */
    page?: number;
    onClose: () => void;
    /** The clues. */
    children: ReactNode;
};

/** Clues on the left, grammar on the right. The game waits meanwhile. */
export function Notebook({ grammar, page, onClose, children }: NotebookProps) {
    const t = useTranslations('journey.street');
    const open = useRef<HTMLDivElement>(null);
    const wanted = useRef<HTMLElement>(null);
    useEffect(() => {
        open.current?.focus();
        wanted.current?.scrollIntoView({ block: 'nearest' });
    }, []);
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
                    {children}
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
