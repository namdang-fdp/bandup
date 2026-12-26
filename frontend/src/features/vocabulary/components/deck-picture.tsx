import { ImagePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const types = ['image/png', 'image/jpeg', 'image/webp'];

/** The picture of a deck. Nothing is sent before the dialog is saved. */
export function DeckPicture({
    saved,
    picture,
    onChange,
}: {
    saved: string | null;
    /** Undefined: the saved one stays. */
    picture: File | null | undefined;
    onChange: (picture: File | null) => void;
}) {
    const t = useTranslations('vocabulary.deckForm');
    const media = useTranslations('content.media');
    const [refusal, refuse] = useState<'type' | 'size' | null>(null);
    const [preview, show] = useState<string>();
    useEffect(() => {
        if (preview) return () => URL.revokeObjectURL(preview);
    }, [preview]);
    const url = picture ? preview : picture === undefined && saved;
    const input = (
        <Input
            type="file"
            accept={types.join()}
            className="sr-only"
            onChange={({ target }) => {
                const file = target.files?.[0];
                // Or choosing the same file again would do nothing.
                target.value = '';
                if (!file) return;
                if (!types.includes(file.type) || !file.size)
                    return refuse('type');
                if (file.size > 5 * 2 ** 20) return refuse('size');
                refuse(null);
                show(URL.createObjectURL(file));
                onChange(file);
            }}
        />
    );
    return (
        <div className="grid gap-2">
            <p className="text-sm font-bold">{t('picture')}</p>
            {url ? (
                <>
                    <Image
                        unoptimized
                        src={url}
                        alt={t('picture')}
                        width={0}
                        height={0}
                        className="h-32 w-full rounded-2xl object-cover"
                    />
                    <div className="flex flex-wrap gap-2">
                        <Label
                            className={cn(
                                buttonVariants({
                                    variant: 'ghost',
                                    size: 'sm',
                                }),
                                'text-brand-text focus-within:ring-ring/50 cursor-pointer focus-within:ring-[3px]',
                            )}
                        >
                            {media('IMAGE.replace')}
                            {input}
                        </Label>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground"
                            onClick={() => onChange(null)}
                        >
                            {media('IMAGE.remove')}
                        </Button>
                    </div>
                </>
            ) : (
                <Label className="focus-within:border-ring focus-within:ring-ring/50 hover:border-ring hover:bg-accent border-input flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-3 transition-colors focus-within:ring-[3px]">
                    <ImagePlus
                        aria-hidden
                        className="text-brand-text size-6 shrink-0"
                    />
                    <span className="grid gap-0.5">
                        <span className="font-extrabold">
                            {t('choosePicture')}
                        </span>
                        <span className="text-muted-foreground text-sm font-semibold">
                            {media('IMAGE.limit')}
                        </span>
                    </span>
                    {input}
                </Label>
            )}
            <FormError>{refusal && media(`IMAGE.${refusal}`)}</FormError>
        </div>
    );
}
