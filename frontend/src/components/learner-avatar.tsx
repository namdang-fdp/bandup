import { Peek } from '@doan-labs/peek';
import type { ComponentProps } from 'react';
import { usePicture } from '@/lib/hooks/use-picture';
import { cn } from '@/lib/utils';

export type Face = { size: number } & Omit<ComponentProps<typeof Peek>, 'name'>;

/** Anybody's picture. */
export function LearnerAvatar({
    id,
    url,
    read,
    size,
    className,
    ...face
}: Face & {
    /** Not the display name: the face should survive a rename. */
    id: string;
    url: string | null;
    /** Gets a new link when this one expired. */
    read: () => Promise<string | null>;
}) {
    const { src, onError } = usePicture(url, read);
    if (src)
        return (
            // eslint-disable-next-line @next/next/no-img-element -- a private link that changes, which the optimizer could not cache
            <img
                src={src}
                width={size}
                height={size}
                alt=""
                className={cn('rounded-full object-cover', className)}
                onError={onError}
            />
        );
    return (
        <Peek
            name={id}
            size={size}
            square={false}
            title={false}
            className={className}
            {...face}
        />
    );
}
