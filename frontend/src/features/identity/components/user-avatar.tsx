import { Peek } from '@doan-labs/peek';
import type { ComponentProps } from 'react';
import { useAccount } from '@/lib/auth/use-account';
import { cn } from '@/lib/utils';
import { useReadProfile } from '../hooks/use-identity';
import { usePicture } from '../hooks/use-picture';

type Face = { size: number } & Omit<ComponentProps<typeof Peek>, 'name'>;

/** The learner's own picture, or the drawn face without one. */
export function UserAvatar(face: Face) {
    const { session, profile } = useAccount();
    const read = useReadProfile();
    return (
        <LearnerAvatar
            id={session.id}
            url={profile.avatarUrl}
            read={() => read().then((next) => next.avatarUrl)}
            {...face}
        />
    );
}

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
