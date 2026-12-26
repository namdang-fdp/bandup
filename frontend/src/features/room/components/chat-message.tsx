import {
    Clock,
    CornerUpLeft,
    MoreHorizontal,
    RotateCw,
    SmilePlus,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { useAccount } from '@/lib/auth/use-account';
import { cn } from '@/lib/utils';
import type { Message, Reaction } from '../api/chat';
import { useMessageActions, type Outgoing } from '../hooks/use-chat';
import { usePeople } from '../hooks/use-rooms';
import { withLinks } from '../utils/messages';

const faces: Record<Reaction, string> = {
    LIKE: '👍',
    LOVE: '❤️',
    LAUGH: '😂',
    WOW: '😮',
    SAD: '😢',
    CHEER: '🎉',
};
const editable = 15 * 60_000;

/** Whatever somebody wrote is only ever text. */
const Text = ({ children }: { children: string }) =>
    withLinks(children).map(({ text, link }, i) =>
        link ? (
            <a
                key={i}
                href={text}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                className="text-brand-text break-all underline underline-offset-2"
            >
                {text}
            </a>
        ) : (
            text
        ),
    );

export function ChatMessage({
    roomId,
    message,
    follows,
    host,
    onReply,
    onReport,
}: {
    roomId: string;
    message: Message;
    /** Right after another one of the same person, so the name is not needed again. */
    follows: boolean;
    host: boolean;
    onReply: () => void;
    onReport: () => void;
}) {
    const t = useTranslations('room.chat');
    const locale = useLocale();
    const { session } = useAccount();
    const { edit, remove, react } = useMessageActions(roomId);
    const [editing, setEditing] = useState(false);
    const [choosing, choose] = useState(false);
    const [late, setLate] = useState(false);
    const { id, content, replyTo, reactions, deleted } = message;
    const mine = message.userId === session.id;
    const name = message.displayName ?? t('nobody');
    const time = new Date(message.createdAt);
    const myReaction = reactions.find(({ userIds }) =>
        userIds.includes(session.id),
    )?.kind;
    const pick = (kind: Reaction) => {
        choose(false);
        react.mutate({ id, kind: kind === myReaction ? null : kind });
    };
    return (
        <li
            className={cn(
                'group/message hover:bg-accent/60 has-focus-visible:bg-accent/60 relative -mx-2 rounded-xl px-2 py-1',
                !follows && 'mt-2',
            )}
        >
            {!follows && (
                <p className="flex items-baseline gap-2">
                    <b className="truncate">{name}</b>
                    <time
                        dateTime={message.createdAt}
                        className="text-muted-foreground shrink-0 text-xs"
                    >
                        {time.toLocaleTimeString(locale, {
                            hour: '2-digit',
                            minute: '2-digit',
                        })}
                    </time>
                </p>
            )}
            {replyTo && (
                <p className="text-muted-foreground border-l-2 pl-2 text-sm">
                    <span className="line-clamp-2 break-words">
                        <b>{replyTo.displayName ?? t('nobody')}</b>{' '}
                        {replyTo.content ?? t('deleted')}
                    </span>
                </p>
            )}
            {editing ? (
                <form
                    className="grid gap-2 py-1"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const text = new FormData(event.currentTarget)
                            .get('content')!
                            .toString()
                            .trim();
                        if (text && text !== content)
                            edit.mutate({ id, content: text });
                        setEditing(false);
                    }}
                >
                    <Textarea
                        autoFocus
                        name="content"
                        defaultValue={content ?? ''}
                        maxLength={1000}
                        aria-label={t('editLabel')}
                        className="field-sizing-content min-h-11"
                        onKeyDown={(event) => {
                            if (event.key !== 'Escape') return;
                            // Only the input closes, not the panel around it.
                            event.preventDefault();
                            setEditing(false);
                        }}
                    />
                    <div className="flex gap-2">
                        <Button type="submit" size="sm">
                            {t('save')}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditing(false)}
                        >
                            {t('cancel')}
                        </Button>
                    </div>
                </form>
            ) : (
                <p
                    className={cn(
                        'pr-20 break-words whitespace-pre-wrap',
                        deleted && 'text-muted-foreground italic',
                        edit.isPending && 'opacity-60',
                    )}
                >
                    {deleted ? t('deleted') : <Text>{content ?? ''}</Text>}
                    {message.editedAt && !deleted && (
                        <span className="text-muted-foreground text-xs">
                            {' '}
                            {t('edited')}
                        </span>
                    )}
                </p>
            )}
            {reactions.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                    {reactions.map(({ kind, userIds }) => (
                        <ReactionChip
                            key={kind}
                            roomId={roomId}
                            kind={kind}
                            userIds={userIds}
                            mine={kind === myReaction}
                            onPick={() => pick(kind)}
                        />
                    ))}
                </div>
            )}
            {!deleted && !editing && (
                <div className="bg-card absolute top-0 right-1 flex rounded-full border opacity-0 shadow-xs group-hover/message:opacity-100 group-has-focus-visible/message:opacity-100 has-data-[state=open]:opacity-100 pointer-coarse:opacity-100">
                    <Popover open={choosing} onOpenChange={choose}>
                        <PopoverTrigger asChild>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
                                aria-label={t('reactTo', { name })}
                            >
                                <SmilePlus aria-hidden />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent
                            align="end"
                            className="flex w-auto gap-1 rounded-full p-1"
                        >
                            {(Object.keys(faces) as Reaction[]).map((kind) => (
                                <Button
                                    key={kind}
                                    size="icon"
                                    variant="ghost"
                                    aria-label={t(`reaction.${kind}`)}
                                    aria-pressed={kind === myReaction}
                                    className="aria-pressed:bg-accent size-10 text-xl"
                                    onClick={() => pick(kind)}
                                >
                                    {faces[kind]}
                                </Button>
                            ))}
                        </PopoverContent>
                    </Popover>
                    <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={t('replyTo', { name })}
                        onClick={onReply}
                    >
                        <CornerUpLeft aria-hidden />
                    </Button>
                    <DropdownMenu
                        onOpenChange={() =>
                            setLate(Date.now() - time.getTime() > editable)
                        }
                    >
                        <DropdownMenuTrigger asChild>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
                                aria-label={t('more')}
                            >
                                <MoreHorizontal aria-hidden />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {mine && (
                                <DropdownMenuItem
                                    disabled={late}
                                    onSelect={() => setEditing(true)}
                                >
                                    {t('edit')}
                                </DropdownMenuItem>
                            )}
                            {(mine || host) && (
                                <DropdownMenuItem
                                    onSelect={() => remove.mutate(message)}
                                >
                                    {t('delete')}
                                </DropdownMenuItem>
                            )}
                            {!mine && (
                                <DropdownMenuItem onSelect={onReport}>
                                    {t('report')}
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )}
        </li>
    );
}

function ReactionChip({
    roomId,
    kind,
    userIds,
    mine,
    onPick,
}: {
    roomId: string;
    kind: Reaction;
    userIds: string[];
    mine: boolean;
    onPick: () => void;
}) {
    const t = useTranslations('room.chat');
    const { data: people } = usePeople(roomId);
    const names = userIds
        .map((id) => people?.find(({ userId }) => userId === id)?.displayName)
        .filter(Boolean)
        .join(', ');
    return (
        <button
            type="button"
            aria-pressed={mine}
            aria-label={t('reacted', {
                kind: t(`reaction.${kind}`),
                count: userIds.length,
            })}
            title={names}
            className="bg-muted aria-pressed:border-primary aria-pressed:bg-accent focus-visible:ring-ring/50 inline-flex h-7 items-center gap-1 rounded-full border border-transparent px-2 text-sm font-bold tabular-nums outline-none focus-visible:ring-[3px]"
            onClick={onPick}
        >
            <span aria-hidden>{faces[kind]}</span>
            {userIds.length}
        </button>
    );
}

/** Written here but not yet known to Spring. */
export function OutgoingMessage({
    message: { content, failed },
    onAgain,
    onDrop,
}: {
    message: Outgoing;
    onAgain: () => void;
    onDrop: () => void;
}) {
    const t = useTranslations('room.chat');
    return (
        <li className="mt-2">
            <p className="break-words whitespace-pre-wrap opacity-60">
                {content}
            </p>
            {failed ? (
                <div className="flex flex-wrap items-center gap-2">
                    <span
                        role="alert"
                        className="text-destructive text-sm font-semibold"
                    >
                        {t('failed')}
                    </span>
                    <Button size="sm" variant="outline" onClick={onAgain}>
                        <RotateCw aria-hidden />
                        {t('again')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={onDrop}>
                        {t('drop')}
                    </Button>
                </div>
            ) : (
                <p className="text-muted-foreground flex items-center gap-1 text-xs">
                    <Clock aria-hidden className="size-3" />
                    {t('sending')}
                </p>
            )}
        </li>
    );
}
