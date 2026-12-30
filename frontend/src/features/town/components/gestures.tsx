import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { faces, gestures, type Gesture } from '../engine/gestures';
import { isTyping } from '../engine/typing';
import { button, plate } from './plate';

type GesturesProps = { onShow: (gesture: Gesture) => void };

/** Four things to say without words. F opens them, a number picks one. */
export function Gestures({ onShow }: GesturesProps) {
    const t = useTranslations('town.gestures');
    const [open, setOpen] = useState(false);

    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.altKey || event.metaKey) return;
            if (isTyping(event) || event.repeat) return;
            if (event.code === 'KeyF') return setOpen(!open);
            if (!open) return;
            if (event.key === 'Escape') return setOpen(false);
            const index = Number(event.code.replace('Digit', '')) - 1;
            if (!gestures[index]) return;
            // Without this the number would change the sky too.
            event.stopPropagation();
            setOpen(false);
            onShow(gestures[index]);
        };
        window.addEventListener('keydown', press, true);
        return () => window.removeEventListener('keydown', press, true);
    }, [open, onShow]);

    return (
        <>
            {open && (
                <GestureButtons
                    numbered
                    onShow={(gesture) => {
                        setOpen(false);
                        onShow(gesture);
                    }}
                />
            )}
            <button
                type="button"
                aria-expanded={open}
                className={`${button} bg-[#fff4e6] text-[15px]`}
                onClick={() => setOpen(!open)}
            >
                <b className="mr-2">F</b>
                {t('open')}
            </button>
        </>
    );
}

type GestureButtonsProps = GesturesProps & {
    /** Shows the key of each one. */
    numbered?: boolean;
};

export function GestureButtons({ numbered, onShow }: GestureButtonsProps) {
    const t = useTranslations('town.gestures');
    return (
        <div
            role="group"
            aria-label={t('title')}
            className={`${plate} flex gap-1 bg-[#fff4e6] p-1.5`}
        >
            {gestures.map((gesture, index) => (
                <button
                    key={gesture}
                    type="button"
                    aria-label={t(gesture)}
                    title={t(gesture)}
                    className="flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-1.5 text-2xl leading-none outline-[#ba4374] hover:bg-[#f9d3de] focus-visible:outline-3"
                    onClick={() => onShow(gesture)}
                >
                    {faces[gesture]}
                    {numbered && (
                        <span aria-hidden className="text-xs">
                            {index + 1}
                        </span>
                    )}
                </button>
            ))}
        </div>
    );
}
