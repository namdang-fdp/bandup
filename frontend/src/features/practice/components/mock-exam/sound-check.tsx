import { Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

const notes = [523.25, 659.25, 783.99];
const noteSeconds = 0.45;

/** Three notes, made by the browser, so nothing has to be downloaded for them. */
export function SoundCheck() {
    const t = useTranslations('mockExam.lobby.sound');
    const context = useRef<AudioContext>(null);
    const [state, setState] = useState<'idle' | 'playing' | 'played'>('idle');
    useEffect(() => () => void context.current?.close(), []);

    async function play() {
        const own = (context.current ??= new AudioContext());
        setState('playing');
        await own.resume();
        notes.forEach((pitch, i) => {
            const begin = own.currentTime + i * noteSeconds;
            const loud = own.createGain();
            loud.connect(own.destination);
            // Without a slope at both ends every note clicks.
            loud.gain.setValueAtTime(0, begin);
            loud.gain.linearRampToValueAtTime(0.3, begin + 0.03);
            loud.gain.linearRampToValueAtTime(0, begin + noteSeconds);
            const tone = own.createOscillator();
            tone.frequency.value = pitch;
            tone.connect(loud);
            tone.start(begin);
            tone.stop(begin + noteSeconds);
            if (i === notes.length - 1) tone.onended = () => setState('played');
        });
    }
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p role="status" className="min-w-0 flex-1 basis-48 font-medium">
                {t(state === 'played' ? 'heard' : 'text')}
            </p>
            <Button
                variant="outline"
                disabled={state === 'playing'}
                onClick={() => void play()}
            >
                <Volume2 aria-hidden="true" />
                {t(state === 'played' ? 'again' : 'play')}
            </Button>
        </div>
    );
}
