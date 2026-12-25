'use client';

import { Camera, ImageUp, LoaderCircle, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAccount } from '@/lib/auth/use-account';
import { useDeleteAvatar, useSaveAvatar } from '../hooks/use-identity';
import { useToast } from '../hooks/use-toast';
import { toSquare } from '../utils/square';

/** Sits on the picture and changes it. */
export function AvatarButton({ className }: { className?: string }) {
    const t = useTranslations('identity.avatar');
    const toast = useToast();
    const { profile } = useAccount();
    const input = useRef<HTMLInputElement>(null);
    const save = useSaveAvatar();
    const remove = useDeleteAvatar();
    const busy = save.isPending || remove.isPending;
    const options = {
        onSuccess: () => toast.success('profileSaved'),
        onError: toast.error,
    };

    async function send(file: File | undefined) {
        if (!file) return;
        const picture = await toSquare(file).catch(() => null);
        if (picture) save.mutate(picture, options);
        else toast.refuse('notAPicture');
    }

    return (
        <>
            <input
                ref={input}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                aria-label={t('choose')}
                onChange={({ target }) => {
                    void send(target.files?.[0]);
                    // Or choosing the same file again would do nothing.
                    target.value = '';
                }}
            />
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    {/* Not disabled while it works: that would drop the keyboard's place. */}
                    <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className={className}
                        aria-label={t(busy ? 'saving' : 'change')}
                        aria-busy={busy}
                    >
                        {busy ? (
                            <LoaderCircle className="animate-spin" />
                        ) : (
                            <Camera />
                        )}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                    <DropdownMenuItem
                        disabled={busy}
                        onSelect={() => input.current?.click()}
                    >
                        <ImageUp />
                        {t('choose')}
                    </DropdownMenuItem>
                    {profile.avatarUrl && (
                        <DropdownMenuItem
                            disabled={busy}
                            onSelect={() => remove.mutate(undefined, options)}
                        >
                            <Trash2 />
                            {t('remove')}
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    );
}
