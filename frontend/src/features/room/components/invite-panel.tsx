import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LearnerAvatar } from '@/components/learner-avatar';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { Room } from '../api/rooms';
import {
    useInvites,
    useMyFriends,
    usePeople,
    useRoomAction,
} from '../hooks/use-rooms';
import { useToast } from '../hooks/use-toast';

/** The link, the code, and friends to ask. */
export function InvitePanel({ room }: { room: Room }) {
    const t = useTranslations('room.invite');
    const friends = useMyFriends();
    const invited = useInvites(room.id);
    const { data: people } = usePeople(room.id);
    const act = useRoomAction(room.id);
    const inside = new Set(people?.map(({ userId }) => userId));
    const asked = new Set(invited.data?.map(({ userId }) => userId));
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t('title')}</DialogTitle>
                <DialogDescription>
                    {t(`text.${room.privacy}`)}
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
                <CopyLine
                    label={t('code')}
                    text={`${room.code.slice(0, 4)}-${room.code.slice(4)}`}
                    className="font-mono text-xl tracking-widest"
                />
                <CopyLine
                    label={t('link')}
                    text={`${location.origin}/rooms/join/${room.code}`}
                    className="text-sm"
                />
            </div>
            <h3 className="font-heading pt-2 text-lg font-extrabold">
                {t('friends')}
            </h3>
            <ListState query={friends} rows={1}>
                {(all) => {
                    const list = all.filter(
                        ({ relation, id }) =>
                            relation === 'FRIENDS' && !inside.has(id),
                    );
                    if (!list.length)
                        return (
                            <p className="text-muted-foreground">{t('none')}</p>
                        );
                    return (
                        <ul className="grid gap-3">
                            {list.map((friend) => (
                                <li
                                    key={friend.id}
                                    className="flex items-center gap-3"
                                >
                                    <LearnerAvatar
                                        id={friend.id}
                                        url={friend.avatarUrl}
                                        read={() =>
                                            friends
                                                .refetch()
                                                .then(
                                                    ({ data }) =>
                                                        data?.find(
                                                            ({ id }) =>
                                                                id ===
                                                                friend.id,
                                                        )?.avatarUrl ?? null,
                                                )
                                        }
                                        size={36}
                                        className="shrink-0"
                                    />
                                    <span className="min-w-0 flex-1 truncate font-bold">
                                        {friend.displayName}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant={
                                            asked.has(friend.id)
                                                ? 'ghost'
                                                : 'outline'
                                        }
                                        aria-label={t(
                                            asked.has(friend.id)
                                                ? 'takeBackFrom'
                                                : 'askFriend',
                                            { name: friend.displayName },
                                        )}
                                        disabled={
                                            act.isPending || !invited.data
                                        }
                                        onClick={() =>
                                            act.mutate({
                                                type: asked.has(friend.id)
                                                    ? 'dropInvite'
                                                    : 'invite',
                                                userId: friend.id,
                                            })
                                        }
                                    >
                                        {t(
                                            asked.has(friend.id)
                                                ? 'takeBack'
                                                : 'ask',
                                        )}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    );
                }}
            </ListState>
        </>
    );
}

function CopyLine({
    label,
    text,
    className,
}: {
    label: string;
    text: string;
    className: string;
}) {
    const t = useTranslations('room.invite');
    const toast = useToast();
    const [copied, setCopied] = useState(false);
    return (
        <div className="bg-muted flex items-center gap-2 rounded-2xl py-1 pr-1 pl-4">
            <div className="min-w-0 flex-1 py-1">
                <p className="text-muted-foreground text-xs font-bold">
                    {label}
                </p>
                <p className={`truncate select-all ${className}`}>{text}</p>
            </div>
            <Button
                size="icon"
                variant="ghost"
                aria-label={t('copy', { label })}
                onClick={() =>
                    navigator.clipboard
                        .writeText(text)
                        .then(() => {
                            setCopied(true);
                            toast.success('copied');
                            setTimeout(() => setCopied(false), 2_000);
                        })
                        .catch(toast.error)
                }
            >
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            </Button>
        </div>
    );
}
