import { Mic, MicOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { useVoice } from '../hooks/use-voice';
import type { Crowd } from '../live/crowd';
import type { Ears, VoiceControl } from '../live/voice';
import { button, plate } from './plate';

/** Bars that move while somebody talks. */
export const Wave = ({ label }: { label: string }) => (
    <span
        role="img"
        aria-label={label}
        className="inline-flex h-3.5 shrink-0 items-center gap-0.5 self-center"
    >
        {[0, 150, 300].map((delay) => (
            <span
                key={delay}
                className="h-full w-0.75 rounded-full bg-[#ba4374] motion-safe:animate-pulse"
                style={{ animationDelay: `${delay}ms` }}
            />
        ))}
    </span>
);

type VoiceProps = {
    alleyId: string;
    town: Ears;
    crowd: Crowd;
    muted: boolean;
    /** There is no V to hold. */
    touch?: boolean;
    onSpeaking: (userIds: readonly string[]) => void;
};

/** The microphone, and what stands in its way. */
export function Voice({
    alleyId,
    town,
    crowd,
    muted,
    touch = false,
    onSpeaking,
}: VoiceProps) {
    const control = useVoice(alleyId, town, crowd, muted);
    return (
        control && (
            <Microphone
                alleyId={alleyId}
                control={control}
                touch={touch}
                onSpeaking={onSpeaking}
            />
        )
    );
}

type MicrophoneProps = {
    alleyId: string;
    control: VoiceControl;
    touch: boolean;
    onSpeaking: (userIds: readonly string[]) => void;
};

function Microphone({ alleyId, control, touch, onSpeaking }: MicrophoneProps) {
    const t = useTranslations('town.voice');
    const { status, ended } = useStore(control.call);
    const { talking, speaking } = useStore(control.voice);
    useEffect(() => onSpeaking(speaking), [onSpeaking, speaking]);
    useEffect(() => () => onSpeaking([]), [onSpeaking]);
    const on = talking !== 'no';
    if (ended)
        return (
            <div className="flex max-w-72 flex-col items-end gap-2.5">
                <p
                    role="status"
                    className={`${plate} bg-[#fff4e6] px-3 pt-2 pb-1.5 text-[15px] leading-normal font-medium`}
                >
                    {t(`ended.${ended}`)}
                </p>
                {(ended === 'MOVED' || ended === 'FAILED') && (
                    <button
                        type="button"
                        className={`${button} bg-[#fbd452]`}
                        onClick={() => control.again(alleyId)}
                    >
                        {t('again')}
                    </button>
                )}
            </div>
        );
    return (
        <button
            type="button"
            aria-pressed={on}
            className={`${button} flex items-center gap-2 text-[15px] ${on ? 'bg-[#f2a3c0]' : 'bg-[#fff4e6]'}`}
            onClick={control.talk.toggle}
        >
            {on ? (
                <Mic aria-hidden className="size-4.5" />
            ) : (
                <MicOff aria-hidden className="size-4.5" />
            )}
            {status !== 'in'
                ? t('connecting')
                : touch
                  ? t(on ? 'touch.on' : 'touch.off')
                  : t(talking)}
        </button>
    );
}
