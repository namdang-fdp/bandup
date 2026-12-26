import { Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { speak, useVoice } from '../hooks/use-voice';

/** Reads an English word aloud. Nothing on a device without an English voice. */
export function SpeakButton({
    text,
    className,
}: {
    text: string;
    className?: string;
}) {
    const t = useTranslations('vocabulary');
    const voice = useVoice();
    if (!voice || !text.trim()) return null;
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('listen', { term: text })}
            className={className}
            onClick={() => speak(text, voice)}
        >
            <Volume2 />
        </Button>
    );
}
