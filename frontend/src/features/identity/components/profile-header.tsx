import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { usePicture } from '@/lib/hooks/use-picture';

/** Cover, picture, name and introduction, on the own page and on the one others see. */
export function ProfileHeader({
    name,
    joined,
    bio,
    cover,
    drawing,
    avatar,
    onCover,
    actions,
}: {
    name: string;
    joined: Date;
    bio: string | null;
    cover: { url: string | null; read: () => Promise<string | null> };
    /** Shown without a cover. */
    drawing: string;
    avatar: ReactNode;
    /** Sits on the cover. */
    onCover?: ReactNode;
    actions: ReactNode;
}) {
    const t = useTranslations('identity');
    const locale = useLocale();
    const { src, onError } = usePicture(cover.url, cover.read);
    return (
        <Card className="enter gap-0 overflow-hidden py-0">
            <div className="relative h-36 md:h-52">
                {src ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a private link that changes, which the optimizer could not cache
                    <img
                        src={src}
                        alt=""
                        className="size-full object-cover"
                        onError={onError}
                    />
                ) : (
                    <Image
                        src={drawing}
                        alt=""
                        fill
                        preload
                        sizes="(min-width: 64rem) 60rem, 100vw"
                        className="object-cover object-[50%_62%]"
                    />
                )}
                {onCover}
            </div>
            <div className="flex flex-wrap items-end gap-x-5 gap-y-3 px-6 pb-6">
                <div className="border-card bg-card relative -mt-14 shrink-0 rounded-full border-4">
                    {avatar}
                </div>
                <div className="min-w-0 flex-1 basis-48 pt-3">
                    <h2 className="text-3xl break-words">{name}</h2>
                    <p className="text-muted-foreground font-semibold">
                        {t('joined', {
                            month: joined.toLocaleDateString(locale, {
                                month: 'long',
                                year: 'numeric',
                            }),
                        })}
                    </p>
                </div>
                {bio && (
                    <p className="basis-full text-lg break-words md:order-last">
                        {bio}
                    </p>
                )}
                <div className="flex flex-wrap gap-3">{actions}</div>
            </div>
        </Card>
    );
}
