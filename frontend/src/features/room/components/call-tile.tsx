import { EyeOff, MicOff, MoreHorizontal, ScreenShare } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { LearnerAvatar } from '@/components/learner-avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { CallPerson, CallSource, CallTrack } from '../api/call';
import type { RoomPerson } from '../api/rooms';
import { useCallAction } from '../hooks/use-call';
import { useCall } from '../stores/call';
import { CallPicture, useShown } from './call-picture';

const off = {
    MIC: 'micOff',
    CAMERA: 'cameraOff',
    SCREEN: 'screenOff',
} as const;

/** One person in the call, or the screen they share. */
export function CallTile({
    person,
    card,
    screen,
    host,
    roomId,
    refetch,
    onAsk,
}: {
    person: CallPerson;
    card: RoomPerson;
    /** Shows this instead of their face. */
    screen?: CallTrack;
    host: boolean;
    roomId: string;
    refetch: () => Promise<{ data?: RoomPerson[] }>;
    /** The dialog gives the focus back to the menu with this id. */
    onAsk: (type: 'block' | 'report', menuId: string) => void;
}) {
    const t = useTranslations('room.call');
    const act = useCallAction(roomId);
    const menuId = useId();
    const { me, hidden, tracks, userId } = person;
    const of = (source: CallSource) =>
        tracks.find((track) => track.source === source);
    const mic = of('MIC');
    const shown = screen ?? of('CAMERA');
    const tile = useShown(me ? undefined : shown?.id);
    const theirs = useCall((call) => shown && call.media[shown.id]);
    const own = useCall((call) => call.own[screen ? 'SCREEN' : 'CAMERA']);
    const ownMic = useCall((call) => call.own.MIC);
    const speaking = useCall(
        (call) => Boolean(mic) && call.speaking.includes(mic!.id),
    );
    const media = me ? own?.media : theirs;
    const quiet = me ? !ownMic || ownMic.muted : !mic || mic.muted;
    const name = me ? t('me') : card.displayName;
    return (
        <div
            ref={tile}
            data-speaking={(speaking && !screen) || undefined}
            className={cn(
                'bg-secondary relative isolate flex aspect-video items-center justify-center overflow-hidden rounded-2xl',
                // Above the picture, which would cover a border of the tile.
                'after:border-success after:pointer-events-none after:absolute after:inset-0 after:rounded-2xl after:border-4 after:opacity-0 after:transition-opacity data-speaking:after:opacity-100',
                screen && 'bg-foreground col-span-full',
            )}
        >
            {/* Stays below the picture, which shows nothing until something arrives. */}
            {!screen && (
                <LearnerAvatar
                    id={userId}
                    url={card.avatarUrl}
                    read={() =>
                        refetch().then(
                            ({ data }) =>
                                data?.find((one) => one.userId === userId)
                                    ?.avatarUrl ?? null,
                        )
                    }
                    size={56}
                    className={cn(hidden && 'opacity-40')}
                />
            )}
            {media && (
                <CallPicture
                    media={media}
                    label={t(screen ? 'screenOf' : 'cameraOf', { name })}
                    mirrored={me && !screen}
                    whole={Boolean(screen)}
                />
            )}
            {/* Over the picture, so it reads on any background. */}
            <span className="bg-foreground/70 text-background absolute bottom-2 left-2 z-10 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold">
                {screen ? (
                    <ScreenShare aria-hidden className="size-3.5 shrink-0" />
                ) : hidden ? (
                    <EyeOff aria-hidden className="size-3.5 shrink-0" />
                ) : (
                    quiet && (
                        <MicOff
                            role="img"
                            aria-label={t('quiet')}
                            className="size-3.5 shrink-0"
                        />
                    )
                )}
                <span className="truncate">
                    {screen
                        ? t('screenOf', { name })
                        : hidden
                          ? t('hiddenName', { name })
                          : name}
                </span>
            </span>
            {!me && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            id={menuId}
                            size="icon"
                            variant="secondary"
                            aria-label={t('actions', { name })}
                            className="absolute top-2 right-2 z-10 size-9"
                        >
                            <MoreHorizontal aria-hidden />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" aria-labelledby={menuId}>
                        {host &&
                            tracks.map(({ id, source }) => (
                                <DropdownMenuItem
                                    key={id}
                                    onSelect={() =>
                                        act.mutate({
                                            type: 'silence',
                                            userId,
                                            source,
                                        })
                                    }
                                >
                                    {t(off[source])}
                                </DropdownMenuItem>
                            ))}
                        {host && tracks.length > 0 && <DropdownMenuSeparator />}
                        <DropdownMenuItem
                            onSelect={() =>
                                act.mutate({
                                    type: hidden ? 'show' : 'hide',
                                    userId,
                                })
                            }
                        >
                            {t(hidden ? 'show' : 'hide')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => onAsk('block', menuId)}
                        >
                            {t('block')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => onAsk('report', menuId)}
                        >
                            {t('report')}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </div>
    );
}
