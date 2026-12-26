import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import type { Picture, PostDraft } from '../api/posts';
import { useTags } from '../hooks/use-posts';

const maxTags = 5;

/** Tags, the cover, and who may read the article. */
export function PostSettings({
    draft,
    pictures,
    onChange,
    onCover,
}: {
    draft: PostDraft;
    pictures: Picture[];
    onChange: (
        patch: Partial<
            Pick<PostDraft, 'tagIds' | 'coverImageId' | 'visibility'>
        >,
    ) => void;
    onCover: (file: File) => Promise<void>;
}) {
    const t = useTranslations('blog.editor');
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const [busy, work] = useState(false);
    const tags = useTags().data ?? [];
    // A tag that was deleted meanwhile takes no place.
    const chosen = draft.tagIds.filter((one) =>
        tags.some((tag) => tag.id === one),
    );
    const cover = pictures.find((one) => one.id === draft.coverImageId);
    return (
        <Card className="gap-7 px-5 md:px-6">
            <fieldset className="grid gap-3">
                <legend className="mb-3 font-extrabold">{t('tags')}</legend>
                <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => {
                        const on = chosen.includes(tag.id);
                        return (
                            <Button
                                key={tag.id}
                                type="button"
                                size="sm"
                                variant={on ? 'secondary' : 'outline'}
                                aria-pressed={on}
                                disabled={!on && chosen.length >= maxTags}
                                className={cn(
                                    'border-2',
                                    on && 'border-primary',
                                )}
                                onClick={() =>
                                    onChange({
                                        tagIds: on
                                            ? chosen.filter(
                                                  (one) => one !== tag.id,
                                              )
                                            : [...chosen, tag.id],
                                    })
                                }
                            >
                                {tag.name}
                            </Button>
                        );
                    })}
                </div>
            </fieldset>
            <div className="grid justify-items-start gap-3">
                <p id={`${id}-cover`} className="font-extrabold">
                    {t('cover')}
                </p>
                {cover && (
                    // eslint-disable-next-line @next/next/no-img-element -- a signed link
                    <img
                        src={cover.url}
                        width={cover.width}
                        height={cover.height}
                        alt={t('coverNow')}
                        className="aspect-[1.91] h-auto w-full max-w-sm rounded-2xl object-cover"
                    />
                )}
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        aria-describedby={`${id}-cover`}
                        disabled={busy}
                        onClick={() => input.current?.click()}
                    >
                        {busy ? (
                            <LoaderCircle className="animate-spin" />
                        ) : (
                            <ImagePlus />
                        )}
                        {t(cover ? 'coverChange' : 'coverAdd')}
                    </Button>
                    {cover && (
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => onChange({ coverImageId: null })}
                        >
                            <Trash2 />
                            {t('coverRemove')}
                        </Button>
                    )}
                </div>
                <input
                    ref={input}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async ({ target }) => {
                        const file = target.files?.[0];
                        // The same file may be chosen again.
                        target.value = '';
                        if (!file) return;
                        work(true);
                        await onCover(file);
                        work(false);
                    }}
                />
            </div>
            <div className="grid gap-3">
                <p id={`${id}-who`} className="font-extrabold">
                    {t('visibility')}
                </p>
                <RadioGroup
                    aria-labelledby={`${id}-who`}
                    value={draft.visibility}
                    onValueChange={(next) =>
                        onChange({
                            visibility: next as PostDraft['visibility'],
                        })
                    }
                    className="grid gap-2"
                >
                    {(['EVERYONE', 'ONLY_ME'] as const).map((one) => (
                        <div key={one} className="flex items-start gap-3">
                            <RadioGroupItem
                                value={one}
                                id={`${id}-${one}`}
                                className="mt-1"
                            />
                            <Label
                                htmlFor={`${id}-${one}`}
                                className="grid flex-1 gap-0.5 text-base"
                            >
                                {t(`who.${one}`)}
                                <span className="text-muted-foreground text-sm font-semibold">
                                    {t(`whoText.${one}`)}
                                </span>
                            </Label>
                        </div>
                    ))}
                </RadioGroup>
            </div>
        </Card>
    );
}
