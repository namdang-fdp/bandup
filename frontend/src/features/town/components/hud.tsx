import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { C } from '../engine/palette';
import type { Offer } from '../engine/player';
import { MOODS, moodNames, type Mood } from '../engine/sky';
import type { Talk as Shown } from '../engine/visit';
import { Talk } from './talk';

const plate =
    'border-2 border-[#351d2d] rounded-[9px_7px_10px_6px/7px_10px_6px_9px] font-bold leading-none';
const button = `${plate} cursor-pointer px-3.5 pt-2.5 pb-2 shadow-[0_4px_0_#351d2d] outline-offset-3 outline-[#ba4374] hover:-translate-y-px hover:shadow-[0_5px_0_#351d2d] focus-visible:outline-3 active:translate-y-[3px] active:shadow-[0_1px_0_#351d2d] aria-pressed:translate-y-[3px] aria-pressed:shadow-[0_1px_0_#351d2d]`;

type HudProps = {
    mood: Mood;
    onMood: (mood: Mood) => void;
    muted: boolean;
    onMute: () => void;
    onEnter: () => void;
    offer?: Offer;
    /** What is going on between you and a guest. */
    talk?: Shown;
    /** Picks an answer, or what goes into the glass, counted from 0. */
    onChoose?: (index: number) => void;
};

const k = (key: ReactNode) => <b className="ml-2.5 first:ml-0">{key}</b>;

function onLockChange(onChange: () => void) {
    document.addEventListener('pointerlockchange', onChange);
    return () => document.removeEventListener('pointerlockchange', onChange);
}

export function Hud(props: HudProps) {
    const { mood, onMood, muted, onMute, onEnter, talk, onChoose } = props;
    const busy = !!talk?.busy;
    const offer = props.offer ?? (talk?.brewing ? 'drop' : talk?.offer);
    const t = useTranslations('town');
    const locked = useSyncExternalStore(
        onLockChange,
        () => !!document.pointerLockElement,
    );

    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.altKey || event.metaKey) return;
            // A key held down is one press, or it would choose twice.
            if (event.repeat) return;
            const index = Number(event.code.replace('Digit', '')) - 1;
            if (busy) {
                if (index >= 0) onChoose?.(index);
            } else if (moodNames[index]) onMood(moodNames[index]);
            if (event.code === 'KeyM') onMute();
        };
        window.addEventListener('keydown', press);
        return () => window.removeEventListener('keydown', press);
    }, [busy, onChoose, onMood, onMute]);

    return (
        <div
            className="pointer-events-none absolute inset-0 flex flex-wrap items-start justify-between gap-3 p-4.5 *:pointer-events-auto"
            onClick={(event) => {
                // After a mouse click Space means jump again. Keyboard users keep their place.
                if (
                    event.detail &&
                    document.activeElement instanceof HTMLElement
                )
                    document.activeElement.blur();
            }}
        >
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
                <button
                    type="button"
                    className={`${button} bg-[#fff4e6]`}
                    onClick={onMute}
                >
                    {t(muted ? 'unmute' : 'mute')}
                </button>
            </nav>
            <div
                className={`pointer-events-none! absolute left-1/2 w-[min(38rem,calc(100%-2.25rem))] -translate-x-1/2 ${locked && !offer ? 'bottom-21' : 'bottom-54'}`}
            >
                {talk && onChoose && <Talk talk={talk} onChoose={onChoose} />}
            </div>
            {/* Always there, so screen readers notice what appears in it. */}
            <output className="pointer-events-none! absolute bottom-38 left-1/2 -translate-x-1/2">
                {offer && (
                    <span
                        className={`${plate} block bg-[#fff4e6] px-4 pt-3 pb-2.5 text-lg font-medium whitespace-nowrap`}
                    >
                        {t.rich(`offers.${offer}`, { k })}
                    </span>
                )}
            </output>
            {!locked && (
                <button
                    type="button"
                    className={`${button} absolute bottom-21 left-1/2 -translate-x-1/2 bg-[#fbd452] px-5.5 pt-3.5 pb-2.5 text-[22px]`}
                    onClick={onEnter}
                >
                    {t('enter')}
                </button>
            )}
            <p
                className={`${plate} pointer-events-none! absolute bottom-4.5 left-4.5 max-w-[calc(100%-2.25rem)] bg-[#fff4e6] px-3.5 pt-2.5 pb-2 text-[15px] leading-normal font-medium`}
            >
                {t.rich(busy ? 'keysAtWork' : 'keys', { k })}
            </p>
        </div>
    );
}
