'use client';

/** What the map and the lessons stand in: the sound, its button, and the purple night behind. */
import { Volume2, VolumeX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import { createJourneySound } from '../engine/sound';
import { loadMuted, saveMuted } from '../logic/progress';
import { GameContext, InkButton } from './game';
import './journey.css';

const never = () => () => {};

/** The saved game is in the browser, so nothing is drawn before it is there. */
export function Shell({ children }: { children: ReactNode }) {
    const browser = useSyncExternalStore(
        never,
        () => true,
        () => false,
    );
    return browser ? (
        <Inside>{children}</Inside>
    ) : (
        <div className="h-dvh bg-[#2b1259]" />
    );
}

function Inside({ children }: { children: ReactNode }) {
    const t = useTranslations('journey');
    const [calm] = useState(
        () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    const [sound] = useState(createJourneySound);
    const [muted, setMuted] = useState(loadMuted);
    const game = useMemo(() => ({ sound, calm }), [sound, calm]);

    useEffect(
        () => () => {
            sound.dispose();
            globalThis.speechSynthesis?.cancel();
        },
        [sound],
    );
    useEffect(() => {
        const first = () => {
            sound.start();
            sound.setMuted(loadMuted());
        };
        window.addEventListener('pointerdown', first, { once: true });
        window.addEventListener('keydown', first, { once: true });
        return () => {
            window.removeEventListener('pointerdown', first);
            window.removeEventListener('keydown', first);
        };
    }, [sound]);

    return (
        <GameContext value={game}>
            <main
                data-journey
                className="relative h-dvh w-full overflow-hidden bg-[#2b1259] text-base select-none"
            >
                {children}
                <InkButton
                    tone="night"
                    aria-pressed={muted}
                    aria-label={muted ? t('soundOn') : t('soundOff')}
                    onClick={() => {
                        sound.start();
                        sound.setMuted(!muted);
                        saveMuted(!muted);
                        setMuted(!muted);
                    }}
                    className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 z-20 px-3"
                >
                    {muted ? (
                        <VolumeX className="size-5" />
                    ) : (
                        <Volume2 className="size-5" />
                    )}
                </InkButton>
            </main>
        </GameContext>
    );
}
