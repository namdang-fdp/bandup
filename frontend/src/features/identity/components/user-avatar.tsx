import { Peek } from '@doan-labs/peek';
import { useState, type ComponentProps } from 'react';
import { useAccount } from '@/lib/auth/use-account';
import { cn } from '@/lib/utils';
import { useReadProfile } from '../hooks/use-identity';

const file = (url: string | null) => url?.split('?')[0];

/** The learner's own picture, or the drawn face without one. */
export function UserAvatar({
    size,
    className,
    ...face
}: { size: number } & Omit<ComponentProps<typeof Peek>, 'name'>) {
    const { session, profile } = useAccount();
    const read = useReadProfile();
    const latest = profile.avatarUrl;
    // Every read of the profile signs a new link to the same file. Following each would load it again.
    const [url, setUrl] = useState(latest);
    const [failed, setFailed] = useState<string | null>(null);
    if (file(url) !== file(latest)) {
        setUrl(latest);
        setFailed(null);
    }

    async function renew() {
        setFailed(url);
        // Links work for an hour. When a new one fails as well, the file cannot be reached.
        if (failed) return;
        const next = await read().catch(() => null);
        if (next) setUrl(next.avatarUrl);
    }

    if (url && url !== failed)
        return (
            // eslint-disable-next-line @next/next/no-img-element -- a private link that changes, which the optimizer could not cache
            <img
                src={url}
                width={size}
                height={size}
                alt=""
                className={cn('rounded-full object-cover', className)}
                onError={() => void renew()}
            />
        );
    return (
        <Peek
            // Not the display name: the face should survive a rename.
            name={session.id}
            size={size}
            square={false}
            title={false}
            className={className}
            {...face}
        />
    );
}
