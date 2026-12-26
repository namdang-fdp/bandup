import { FileAudio, ImagePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import {
    useEffect,
    useEffectEvent,
    useId,
    useState,
    type DragEvent,
} from 'react';
import { useFormContext, type FieldPathByValue } from 'react-hook-form';
import { TestCover } from '@/components/covers/test-cover';
import { MediaPlayer } from '@/components/exam/media-player';
import { useRenewedMedia } from '@/components/exam/use-renewed-media';
import { FormError } from '@/components/form-error';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import { createUpload, getTest, type MediaKind } from '../api/tests';
import { useEditor, useValue } from '../hooks/use-editor';
import { useUpload } from '../hooks/use-upload';
import { freshUrl, type MediaForm, type TestForm } from '../utils/test-form';

const accept = {
    AUDIO: '.mp3,.m4a',
    IMAGE: '.png,.jpg,.jpeg,.webp',
};

/** The audio or the picture at one place of the test. */
export function MediaField({
    name,
    kind,
    label,
}: {
    name: FieldPathByValue<TestForm, MediaForm[]>;
    kind: MediaKind;
    label: string;
}) {
    const t = useTranslations('content.media');
    const message = useErrorMessage();
    const id = useId();
    const { test, error: saveError, hold } = useEditor();
    const { getValues } = useFormContext<TestForm>();
    const [list, change] = useValue(name);
    const { upload, progress, cancel, error } = useUpload([kind], createUpload);
    const file = kind === 'AUDIO' ? kind : 'IMAGE';
    const [over, setOver] = useState(false);
    const files = list.filter((media) => media.kind === kind);
    const busy = progress !== null;
    const tooLarge =
        saveError instanceof ApiError &&
        ['TEST_TOO_LARGE', 'DRAFTS_TOO_LARGE'].includes(saveError.code);

    const keep = useEffectEvent(hold);
    useEffect(() => {
        if (busy) return keep();
    }, [busy]);

    // Runs when the file has arrived. Until then this question may have moved to another place.
    const attach = useEffectEvent((uploadKey: string, file: File) =>
        change([
            ...getValues(name).filter((media) => media.kind !== kind),
            {
                localId: crypto.randomUUID(),
                kind,
                uploadKey,
                url: URL.createObjectURL(file),
            },
        ]),
    );
    const [arrived, arrive] = useState<{ key: string; file: File }>();
    useEffect(() => {
        if (arrived) attach(arrived.key, arrived.file);
    }, [arrived]);

    async function send(file: File | undefined) {
        if (!file || busy) return;
        const key = await upload(file);
        if (key) arrive({ key, file });
    }

    async function renew(url: string) {
        const latest = await getTest('my', test.id).catch(() => null);
        const next = latest && freshUrl(latest, url);
        if (next)
            change(
                getValues(name).map((media) =>
                    media.url === url ? { ...media, url: next } : media,
                ),
            );
    }

    const input = (
        <Input
            id={id}
            type="file"
            accept={accept[file]}
            className="sr-only"
            onChange={({ target }) => {
                void send(target.files?.[0]);
                // Or choosing the same file again would do nothing.
                target.value = '';
            }}
        />
    );
    const drop = {
        onDragOver(event: DragEvent) {
            event.preventDefault();
            setOver(true);
        },
        onDragLeave: () => setOver(false),
        onDrop(event: DragEvent) {
            event.preventDefault();
            setOver(false);
            void send(event.dataTransfer.files[0]);
        },
    };
    const remove = () => change(list.filter((media) => media.kind !== kind));
    const sending = busy && (
        <div className="flex items-center gap-4">
            <div className="grid flex-1 gap-1.5">
                <span className="text-muted-foreground text-sm font-semibold tabular-nums">
                    {t('sending', { percent: Math.round(progress) })}
                </span>
                <Progress value={progress} aria-label={label} />
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={cancel}>
                {t('cancel')}
            </Button>
        </div>
    );
    const refusal = (
        <FormError>
            {error === 'type' || error === 'size'
                ? t(`${file}.${error}`)
                : error && message(error)}
        </FormError>
    );
    if (kind === 'COVER')
        return (
            <div
                {...drop}
                className={cn(
                    'grid items-center gap-4 rounded-2xl transition-colors sm:grid-cols-[15rem_minmax(0,1fr)] sm:gap-6',
                    over && 'bg-accent',
                )}
            >
                <div className="relative aspect-video overflow-hidden rounded-2xl">
                    <TestCover
                        test={{
                            id: test.id,
                            skills: [
                                ...new Set(test.sections.map((s) => s.skill)),
                            ],
                        }}
                    />
                    {files.map(({ localId, url }) => (
                        <Uploaded
                            key={localId}
                            url={url}
                            renew={() => void renew(url)}
                        />
                    ))}
                </div>
                <div className="grid min-w-0 gap-3">
                    <div className="grid gap-1">
                        <h3 className="text-lg font-extrabold">{label}</h3>
                        <p className="text-muted-foreground text-pretty">
                            {t(files.length ? 'coverOwn' : 'coverDrawn')}
                            {test.kind !== 'PART' && ` ${t('coverFirst')}`}
                        </p>
                    </div>
                    {sending || (
                        <div className="flex flex-wrap items-center gap-2">
                            <Label
                                className={cn(
                                    buttonVariants({
                                        variant: 'outline',
                                        size: 'sm',
                                    }),
                                    'focus-within:ring-ring/50 cursor-pointer focus-within:ring-[3px]',
                                )}
                            >
                                <ImagePlus aria-hidden />
                                {t(
                                    files.length
                                        ? 'IMAGE.replace'
                                        : 'coverChoose',
                                )}
                                {input}
                            </Label>
                            {files.length > 0 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-muted-foreground"
                                    onClick={remove}
                                >
                                    {t('coverRemove')}
                                </Button>
                            )}
                        </div>
                    )}
                    <p className="text-muted-foreground text-sm font-semibold">
                        {t('IMAGE.limit')}
                    </p>
                    {tooLarge && files.some((media) => media.uploadKey) && (
                        <FormError>{message(saveError)}</FormError>
                    )}
                    {refusal}
                </div>
            </div>
        );
    const Icon = kind === 'AUDIO' ? FileAudio : ImagePlus;
    return (
        <div className="grid min-w-0 gap-2">
            <p className="text-sm font-bold">{label}</p>
            {files.map((media) => (
                <div key={media.localId} className="grid gap-2">
                    <MediaPlayer
                        kind={file}
                        url={media.url}
                        label={label}
                        renew={() => void renew(media.url)}
                    />
                    {tooLarge && media.uploadKey && (
                        <FormError>{message(saveError)}</FormError>
                    )}
                </div>
            ))}
            {busy ? (
                sending
            ) : files.length ? (
                <div className="flex flex-wrap gap-2">
                    <Label
                        className={cn(
                            buttonVariants({ variant: 'ghost', size: 'sm' }),
                            'text-brand-text focus-within:ring-ring/50 cursor-pointer focus-within:ring-[3px]',
                        )}
                    >
                        {t(`${file}.replace`)}
                        {input}
                    </Label>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={remove}
                    >
                        {t(`${file}.remove`)}
                    </Button>
                </div>
            ) : (
                <Label
                    {...drop}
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
                            {t(`${file}.choose`)}
                        </span>
                        <span className="text-muted-foreground text-sm font-semibold">
                            {t(`${file}.limit`)}
                        </span>
                    </span>
                    {input}
                </Label>
            )}
            {refusal}
        </div>
    );
}

/** On top of the drawing, which stays in sight while a link that ran out is renewed. */
function Uploaded({ url, renew }: { url: string; renew: () => void }) {
    const t = useTranslations('content.media');
    const { onError } = useRenewedMedia(url, renew);
    return (
        <Image
            unoptimized
            fill
            src={url}
            alt={t('cover')}
            onError={onError}
            className="object-cover"
        />
    );
}
