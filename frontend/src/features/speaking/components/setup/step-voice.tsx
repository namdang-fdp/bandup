import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { useExaminers } from '../../hooks/use-examiners';
import { useVoiceSample, useVoices } from '../../hooks/use-voices';
import { usePreferences } from '../../utils/preferences';
import { useVoiceText } from '../../utils/voices';
import { PlayButton } from '../play-button';
import { Portrait } from '../portrait';
import { VoiceList } from '../voice-list';
import { chosenExaminer } from './choices';

/** For who chose neither a face nor a voice. */
export const FIRST_VOICE = 'en-US-JennyNeural';

/** How the examiner sounds. The face stays in sight, because the voice is for it. */
export function StepVoice() {
    const t = useTranslations('speaking.setup');
    const { examinerId, voice, prefer } = usePreferences();
    const { data } = useExaminers();
    const examiner = chosenExaminer(data?.examiners, examinerId);
    const voices = useVoices().data;
    const wanted = voice ?? examiner?.voice ?? FIRST_VOICE;
    // Azure retires voices.
    const chosen =
        !voices || voices.some(({ code }) => code === wanted)
            ? wanted
            : voices[0].code;
    const text = useVoiceText();
    const sample = useVoiceSample();
    const speaking = sample.state === 'playing';
    return (
        <div className="grid gap-6 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:items-start md:gap-8">
            <div className="relative mx-auto w-40 md:w-full">
                <span
                    aria-hidden
                    className={cn(
                        'bg-skill-speaking/25 absolute -inset-3 rounded-[2.75rem] opacity-0 transition-opacity',
                        speaking && 'opacity-100 motion-safe:animate-pulse',
                    )}
                />
                <div className="relative aspect-[3/4] overflow-hidden rounded-[2rem] shadow-lg">
                    <Portrait examiner={examiner} />
                    <div className="bg-card/90 absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-3xl p-2 backdrop-blur-sm max-md:hidden">
                        <PlayButton
                            sample={sample}
                            code={chosen}
                            id="face"
                            name={text.name(chosen, voices)}
                        />
                        <span className="min-w-0">
                            <span className="block truncate font-extrabold">
                                {examiner?.name ?? t('bu')}
                            </span>
                            <span className="text-muted-foreground block truncate text-sm font-semibold">
                                {text.name(chosen, voices)}
                            </span>
                        </span>
                    </div>
                </div>
            </div>
            <VoiceList
                value={chosen}
                sample={sample}
                onChange={(next) => prefer({ voice: next })}
            />
        </div>
    );
}
