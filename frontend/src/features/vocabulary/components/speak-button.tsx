import { Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { say, useVoice } from '../hooks/use-voice';

/** Reads an English word aloud. Nothing without a file and without an English voice. */
export function SpeakButton({
    text,
    sound,
    className,
}: {
    text: string;
    /** The file that reads it, if the word has one. */
    sound?: string | null;
    className?: string;
}) {
    const t = useTranslations('vocabulary');
    const voice = useVoice();
    if ((!sound && !voice) || !text.trim()) return null;
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('listen', { term: text })}
            className={className}
            onClick={() => void say(text, sound, voice)}
        >
            <Volume2 />
        </Button>
    );
}
