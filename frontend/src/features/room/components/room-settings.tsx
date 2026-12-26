import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { Room } from '../api/rooms';
import { useBans, useRoomAction } from '../hooks/use-rooms';
import { useToast } from '../hooks/use-toast';
import { useRoomSession } from '../stores/room-session';
import { RoomForm } from './room-form';

/** What only the host may do to the room itself. */
export function RoomSettings({
    room,
    onDone,
}: {
    room: Room;
    onDone: () => void;
}) {
    const t = useTranslations('room.settings');
    const router = useRouter();
    const toast = useToast();
    const act = useRoomAction(room.id);
    const { data: bans } = useBans(room.id, true);
    const [closing, close] = useState(false);
    return (
        <>
            <RoomForm
                room={room}
                onDone={() => {
                    toast.success('saved');
                    onDone();
                }}
            />
            <section className="grid gap-2 border-t pt-4">
                <h3 className="font-bold">{t('code')}</h3>
                <p className="text-muted-foreground text-sm">{t('codeText')}</p>
                <Button
                    variant="outline"
                    className="justify-self-start"
                    disabled={act.isPending}
                    onClick={() =>
                        act.mutate(
                            { type: 'renewCode' },
                            { onSuccess: () => toast.success('newCode') },
                        )
                    }
                >
                    {t('renewCode')}
                </Button>
            </section>
            {bans && bans.length > 0 && (
                <section className="grid gap-2 border-t pt-4">
                    <h3 className="font-bold">{t('bans')}</h3>
                    <ul className="grid gap-2">
                        {bans.map(({ userId, displayName: name }) => (
                            <li
                                key={userId}
                                className="flex items-center gap-3"
                            >
                                <span className="min-w-0 flex-1 truncate">
                                    {name}
                                </span>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    aria-label={t('liftFor', { name })}
                                    disabled={act.isPending}
                                    onClick={() =>
                                        act.mutate({ type: 'liftBan', userId })
                                    }
                                >
                                    {t('lift')}
                                </Button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            <section className="grid gap-2 border-t pt-4">
                <h3 className="font-bold">{t('close')}</h3>
                <p className="text-muted-foreground text-sm">
                    {t('closeText')}
                </p>
                <AlertDialog open={closing} onOpenChange={close}>
                    <AlertDialogTrigger asChild>
                        <Button
                            variant="destructive"
                            className="justify-self-start"
                        >
                            {t('close')}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="break-words">
                                {t('closeTitle', { name: room.name })}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t('closeText')}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    act.mutate(
                                        { type: 'close' },
                                        {
                                            onSuccess: () => {
                                                useRoomSession
                                                    .getState()
                                                    .leave();
                                                router.push('/rooms');
                                            },
                                        },
                                    )
                                }
                            >
                                {t('close')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </section>
        </>
    );
}
