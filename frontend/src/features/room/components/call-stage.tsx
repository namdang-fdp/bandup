import {
    Headphones,
    Maximize2,
    Minimize2,
    PhoneOff,
    Settings2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Call } from '../api/call';
import type { Room, RoomPerson } from '../api/rooms';
import { canShareScreen } from '../call/devices';
import { callSession } from '../call/session';
import { useCallAction } from '../hooks/use-call';
import { useFocusBack } from '../hooks/use-focus-back';
import { usePeople } from '../hooks/use-rooms';
import { useCall, useCallPreferences } from '../stores/call';
import { DeviceButton } from './call-buttons';
import { CallDevices } from './call-devices';
import { AudioOnly, doorId } from './call-door';
import { CallTile } from './call-tile';
import { ReportDialog } from './report-dialog';
import { SceneButton } from './scene-button';

const controlsId = 'call-controls';

const screenOf = (call: Call) =>
    call.people.flatMap((person) =>
        person.tracks
            .filter(({ source }) => source === 'SCREEN')
            .map((track) => ({ person, track })),
    )[0];

/** Somebody to report or to block, and the menu this came from. */
type Asked = { type: 'block' | 'report'; person: RoomPerson; menuId: string };

/** The people in the call: a small row above the clock, or the whole page in its place. */
export function CallStage({
    room,
    call,
    big,
}: {
    room: Room;
    call: Call;
    big: boolean;
}) {
    const t = useTranslations('room.call');
    const act = useCallAction(room.id);
    const { data: people = [], refetch } = usePeople(room.id);
    const [asked, ask] = useState<Asked | null>(null);
    const cards = new Map(people.map((person) => [person.userId, person]));
    // Somebody may be in the call before the list of members says so.
    const seated = call.people
        .flatMap((person) => {
            const card = cards.get(person.userId);
            return card ? [{ person, card }] : [];
        })
        .sort((a, b) => Number(b.person.me) - Number(a.person.me));
    const screen = screenOf(call);
    const screenCard = screen && cards.get(screen.person.userId);
    const tile = { host: room.host, roomId: room.id, refetch };
    // As large as fits without scrolling: rows share the height that the bars leave.
    const columns = seated.length > 4 ? 3 : seated.length > 1 ? 2 : 1;
    const rows = Math.ceil(seated.length / columns);
    const alone = big && !screen;
    const small =
        'max-w-44 min-w-28 flex-1 [@media(max-height:26rem)]:max-w-28';
    return (
        <div
            role="group"
            aria-label={t('title')}
            className={cn(
                'flex w-full gap-2 px-4 py-1',
                big
                    ? 'min-h-0 flex-1 flex-col'
                    : 'shrink-0 justify-center-safe overflow-x-auto',
            )}
        >
            {screen && screenCard && (
                <CallTile
                    {...tile}
                    key={screen.track.id}
                    person={screen.person}
                    card={screenCard}
                    screen={screen.track}
                    className={big ? 'aspect-auto min-h-0 flex-1' : small}
                    onAsk={(type, menuId) =>
                        ask({ type, menuId, person: screenCard })
                    }
                />
            )}
            <div
                className={cn(
                    !big && 'contents',
                    big &&
                        screen &&
                        'flex shrink-0 justify-center-safe gap-2 overflow-x-auto',
                    alone &&
                        'm-auto grid w-full grid-cols-1 gap-3 has-[>:nth-child(3)]:grid-cols-2 sm:grid-cols-[repeat(var(--columns),minmax(0,1fr))]!',
                )}
                style={
                    alone
                        ? {
                              ['--columns' as string]: columns,
                              maxWidth: `calc((100svh - 17rem) * ${((columns / rows) * 16) / 9})`,
                          }
                        : undefined
                }
            >
                {seated.map(({ person, card }) => (
                    <CallTile
                        {...tile}
                        key={person.userId}
                        person={person}
                        card={card}
                        className={alone ? undefined : small}
                        onAsk={(type, menuId) =>
                            ask({ type, menuId, person: card })
                        }
                    />
                ))}
            </div>
            {asked?.type === 'report' && (
                <ReportDialog
                    roomId={room.id}
                    target={{
                        name: asked.person.displayName,
                        userId: asked.person.userId,
                    }}
                    returnTo={asked.menuId}
                    onClose={() => ask(null)}
                />
            )}
            {asked?.type === 'block' && (
                <AlertDialog open onOpenChange={() => ask(null)}>
                    <AlertDialogContent
                        onCloseAutoFocus={() =>
                            (
                                document.getElementById(asked.menuId) ??
                                document.getElementById(controlsId)
                            )?.focus()
                        }
                    >
                        <AlertDialogHeader>
                            <AlertDialogTitle className="break-words">
                                {t('blockTitle', {
                                    name: asked.person.displayName,
                                })}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t('blockText')}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    act.mutate({
                                        type: 'block',
                                        userId: asked.person.userId,
                                    })
                                }
                            >
                                {t('block')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </div>
    );
}

/** Never fades: nobody should have to look for the button that turns their microphone off. */
export function CallControls({
    call,
    big,
    onBig,
}: {
    call: Call;
    big: boolean;
    onBig: (big: boolean) => void;
}) {
    const t = useTranslations('room.call');
    const { status, own } = useCall();
    const [settings, openSettings] = useState(false);
    const focusBack = useFocusBack();
    const group = useRef<HTMLDivElement>(null);
    // The button to join is gone, so the focus goes to what took its place, and back.
    useEffect(() => {
        const controls = group.current;
        if (useCall.getState().status === 'entering') controls?.focus();
        return () => {
            if (controls?.contains(document.activeElement))
                requestAnimationFrame(() =>
                    document.getElementById(doorId)?.focus(),
                );
        };
    }, []);
    const cameras = call.people.filter(({ tracks }) =>
        tracks.some(({ source }) => source === 'CAMERA'),
    ).length;
    const pictures = call.mode === 'FULL' && call.minutesLeft > 0;
    const Size = big ? Minimize2 : Maximize2;
    return (
        <div
            ref={group}
            id={controlsId}
            tabIndex={-1}
            role="group"
            aria-label={t('controls')}
            className="flex items-center justify-center gap-2 outline-none"
        >
            <DeviceButton source="MIC" />
            <DeviceButton
                source="CAMERA"
                disabled={!pictures || cameras >= call.maxCameras}
            />
            {canShareScreen() && (
                <DeviceButton
                    source="SCREEN"
                    disabled={
                        !pictures || Boolean(screenOf(call) && !own.SCREEN)
                    }
                />
            )}
            <SceneButton
                size="icon"
                className="size-12"
                aria-label={t(big ? 'shrink' : 'enlarge')}
                title={t(big ? 'shrink' : 'enlarge')}
                onClick={() => onBig(!big)}
            >
                <Size aria-hidden />
            </SceneButton>
            <SceneButton
                size="icon"
                className="size-12"
                aria-label={t('settings')}
                title={t('settings')}
                onClick={() => openSettings(true)}
            >
                <Settings2 aria-hidden />
            </SceneButton>
            <Button
                size="icon"
                variant="destructive"
                className="size-12"
                aria-label={t('leave')}
                title={t('leave')}
                disabled={status === 'entering'}
                onClick={() => callSession.leave()}
            >
                <PhoneOff aria-hidden />
            </Button>
            <Dialog open={settings} onOpenChange={openSettings}>
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    <DialogHeader>
                        <DialogTitle>{t('settings')}</DialogTitle>
                        <DialogDescription>
                            {t('settingsText')}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-5">
                        <CallDevices />
                        <AudioOnly />
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

/** The one thing about the call that matters most right now, if anything does. */
export function CallNotice({
    call,
    inside,
    onDoor,
}: {
    call: Call;
    inside: boolean;
    onDoor: () => void;
}) {
    const t = useTranslations('room.call');
    const { status, weakness, stalled, ended } = useCall();
    const { audioOnly, set } = useCallPreferences();
    const say = (text: string, action?: [text: string, act: () => void]) => (
        <StageNotice icon={<Headphones aria-hidden />}>
            <p className="min-w-0 flex-1">{text}</p>
            {action && (
                <SceneButton
                    look="solid"
                    size="sm"
                    className="-my-1"
                    onClick={action[1]}
                >
                    {action[0]}
                </SceneButton>
            )}
        </StageNotice>
    );
    if (!inside)
        return (
            ended &&
            say(
                t(`ended.${ended}`),
                ended === 'MOVED' ? [t('moveHere'), onDoor] : undefined,
            )
        );
    if (status === 'entering') return say(t('entering'));
    if (status === 'reconnecting' || stalled) return say(t('reconnecting'));
    if (call.mode === 'AUDIO_ONLY') return say(t('monthUsed'));
    if (!call.minutesLeft) return say(t('dayUsed'));
    if (audioOnly)
        return say(t('audioOnlyOn'), [
            t('showPictures'),
            () => set({ audioOnly: false }),
        ]);
    if (weakness === 2) return say(t('weakest'));
    if (weakness === 1) return say(t('weak'));
    if (call.minutesLeft <= 15)
        return say(t('minutesLeft', { count: call.minutesLeft }));
    return null;
}

/** One line over the scene. */
export const StageNotice = ({
    icon,
    children,
}: {
    icon: ReactNode;
    children: ReactNode;
}) => (
    <div
        role="status"
        className="bg-foreground/75 animate-in fade-in mx-auto flex max-w-[calc(100%-2rem)] items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold backdrop-blur-sm [&>svg]:size-5 [&>svg]:shrink-0"
    >
        {icon}
        {children}
    </div>
);
