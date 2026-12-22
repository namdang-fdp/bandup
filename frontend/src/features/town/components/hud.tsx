import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { C } from '../engine/palette';
import { MOODS, moodNames, type Mood } from '../engine/sky';

const plate =
    'border-2 border-[#351d2d] rounded-[9px_7px_10px_6px/7px_10px_6px_9px] font-bold leading-none';
const button = `${plate} cursor-pointer px-3.5 pt-2.5 pb-2 shadow-[0_4px_0_#351d2d] outline-offset-3 outline-[#ba4374] hover:-translate-y-px hover:shadow-[0_5px_0_#351d2d] focus-visible:outline-3 active:translate-y-[3px] active:shadow-[0_1px_0_#351d2d] aria-pressed:translate-y-[3px] aria-pressed:shadow-[0_1px_0_#351d2d]`;

type HudProps = { mood: Mood; onMood: (mood: Mood) => void };

export function Hud({ mood, onMood }: HudProps) {
    const t = useTranslations('town');

    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.altKey || event.metaKey) return;
            const name = moodNames[Number(event.code.replace('Digit', '')) - 1];
            if (name) onMood(name);
        };
        window.addEventListener('keydown', press);
        return () => window.removeEventListener('keydown', press);
    }, [onMood]);

    return (
        <div className="pointer-events-none absolute inset-0 flex flex-wrap items-start justify-between gap-3 p-4.5 *:pointer-events-auto">
            <Link href="/" className={`${button} bg-[#fff4e6]`}>
                {t('leave')}
            </Link>
            <nav aria-label={t('sky')} className="flex flex-wrap gap-2">
                {moodNames.map((name) => (
                    <button
                        key={name}
                        type="button"
                        aria-pressed={name === mood}
                        className={button}
                        style={{
                            background: MOODS[name].sky,
                            color: name === 'night' ? C.cream : C.ink,
                        }}
                        onClick={() => onMood(name)}
                    >
                        {t(`moods.${name}`)}
                    </button>
                ))}
            </nav>
        </div>
    );
}
