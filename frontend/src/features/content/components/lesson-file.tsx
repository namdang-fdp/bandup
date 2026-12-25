import { FileVideo, ImagePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import { createLessonUpload, type LessonFileKind } from '../api/lessons';
import { mediaType, useUpload } from '../hooks/use-upload';

export type SentFile = { key: string; name: string; type: string };

const looks = {
    media: {
        icon: FileVideo,
        kinds: ['VIDEO', 'AUDIO'] as LessonFileKind[],
        accept: '.mp4,.mp3,.m4a',
    },
    poster: {
        icon: ImagePlus,
        kinds: ['POSTER'] as LessonFileKind[],
        accept: '.png,.jpg,.jpeg,.webp',
    },
};

/** Sends the recording or the picture of a new lesson as soon as it is chosen. */
export function LessonFile({
    slot,
    file,
    onFile,
    onBusy,
}: {
    slot: keyof typeof looks;
    file?: SentFile;
    onFile: (file?: SentFile) => void;
    onBusy: (busy: boolean) => void;
}) {
    const t = useTranslations('content.lessons.file');
    const media = useTranslations('content.media');
    const message = useErrorMessage();
    const id = useId();
    const { icon: Icon, kinds, accept } = looks[slot];
    const { upload, progress, cancel, error } = useUpload(
        kinds,
        createLessonUpload,
    );
    const [over, setOver] = useState(false);
    const busy = progress !== null;
    useEffect(() => onBusy(busy), [busy, onBusy]);

    async function send(chosen: File | undefined) {
        if (!chosen || busy) return;
        const key = await upload(chosen);
        if (key) onFile({ key, name: chosen.name, type: mediaType(chosen)! });
    }

    return (
        <div className="grid min-w-0 content-start gap-2">
            <p className="text-sm font-bold">{t(`${slot}.label`)}</p>
            {busy ? (
                <div className="flex items-center gap-4">
                    <div className="grid flex-1 gap-1.5">
                        <span className="text-muted-foreground text-sm font-semibold tabular-nums">
                            {media('sending', {
                                percent: Math.round(progress),
                            })}
                        </span>
                        <Progress
                            value={progress}
                            aria-label={t(`${slot}.label`)}
                        />
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={cancel}
                    >
                        {media('cancel')}
                    </Button>
                </div>
            ) : file ? (
                <div className="bg-success-soft flex items-center gap-3 rounded-2xl px-4 py-3">
                    <Icon aria-hidden className="size-6 shrink-0" />
                    <span
                        role="status"
                        className="min-w-0 flex-1 truncate font-bold"
                    >
                        {t('sent', { name: file.name })}
                    </span>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onFile(undefined)}
                    >
                        {t('replace')}
                    </Button>
                </div>
            ) : (
                <Label
                    onDragOver={(event) => {
                        event.preventDefault();
                        setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={(event) => {
                        event.preventDefault();
                        setOver(false);
                        void send(event.dataTransfer.files[0]);
                    }}
                    className={cn(
                        'focus-within:border-ring focus-within:ring-ring/50 hover:border-ring hover:bg-accent border-input flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-3 transition-colors focus-within:ring-[3px]',
                        over && 'border-primary bg-accent',
                    )}
                >
                    <Icon
                        aria-hidden
                        className="text-brand-text size-6 shrink-0"
                    />
                    <span className="grid gap-0.5">
                        <span className="font-extrabold">
                            {t(`${slot}.choose`)}
                        </span>
                        <span className="text-muted-foreground text-sm font-semibold">
                            {t(`${slot}.limit`)}
                        </span>
                    </span>
                    <Input
                        id={id}
                        type="file"
                        accept={accept}
                        className="sr-only"
                        onChange={({ target }) => {
                            void send(target.files?.[0]);
                            // Or choosing the same file again would do nothing.
                            target.value = '';
                        }}
                    />
                </Label>
            )}
            <FormError>
                {error === 'type' || error === 'size'
                    ? t(`${slot}.${error}`)
                    : error && message(error)}
            </FormError>
        </div>
    );
}
