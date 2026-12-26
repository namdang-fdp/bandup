import { Headphones, PhoneOff, Settings2, Users, Video } from 'lucide-react';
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
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { Call } from '../api/call';
import type { Room, RoomPerson } from '../api/rooms';
import { canShareScreen } from '../call/devices';
import { callSession } from '../call/session';
import { useCallAction, useRoomCall } from '../hooks/use-call';
import { useFocusBack } from '../hooks/use-focus-back';
import { usePeople } from '../hooks/use-rooms';
import { useCall, useCallPreferences } from '../stores/call';
import { DeviceButton } from './call-buttons';
import { CallDevices } from './call-devices';
import { CallPicture } from './call-picture';
import { CallTile } from './call-tile';
import { ReportDialog } from './report-dialog';

/** The call of a room. Being in the room never means being in the call. */
export function CallCard({ room }: { room: Room }) {
    const t = useTranslations('room.call');
    const { data: call } = useRoomCall(room.id);
    const { data: people, refetch } = usePeople(room.id);
    const { status, ended, roomId } = useCall();
    const [preparing, prepare] = useState(false);
    const focusBack = useFocusBack();
    if (!call || !people) return null;
    const inside = status !== 'out' && roomId === room.id;
    const others = call.people.filter(({ me }) => !me).length;
    if (inside)
        return (
            <Inside room={room} call={call} people={people} refetch={refetch} />
        );
    const stopped = call.mode === 'OFF';
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-xl">{t('title')}</h2>
                </CardTitle>
                <CardDescription>
                    {stopped
                        ? t('paused')
                        : others
                          ? t('inside', { count: others })
                          : t('empty')}
                </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
                {ended && (
                    <p
                        role="status"
                        className="bg-warning-soft text-warning rounded-2xl px-4 py-3 text-sm font-semibold"
                    >
                        {t(`ended.${ended}`)}
                    </p>
                )}
                {!stopped && (
                    <Button
                        className="justify-self-start"
                        onClick={() => prepare(true)}
                    >
                        <Video aria-hidden />
                        {t(ended === 'MOVED' ? 'moveHere' : 'join')}
                    </Button>
                )}
            </CardContent>
            <Dialog
                open={preparing}
                onOpenChange={(open) => {
                    prepare(open);
                    // Nobody expects a camera to stay on behind a closed window.
                    if (!open && useCall.getState().status === 'out') {
                        void callSession.turnOff('MIC');
                        void callSession.turnOff('CAMERA');
                    }
                }}
            >
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    <Preview
                        call={call}
                        onEnter={() => {
                            void callSession.enter(room.id);
                            prepare(false);
                        }}
                    />
                </DialogContent>
            </Dialog>
        </Card>
    );
}

/** Seeing and hearing oneself before anybody else does. */
function Preview({ call, onEnter }: { call: Call; onEnter: () => void }) {
    const t = useTranslations('room.call');
    const camera = useCall((state) => state.own.CAMERA);
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t('prepare')}</DialogTitle>
                <DialogDescription>{t('prepareText')}</DialogDescription>
            </DialogHeader>
            {/* One row of the dialog: it may scroll, but not squeeze the picture. */}
            <div className="grid gap-5">
                <div className="bg-secondary relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl">
                    {camera?.media ? (
                        <CallPicture
                            media={camera.media}
                            label={t('cameraOf', { name: t('me') })}
                            mirrored
                        />
                    ) : (
                        <p className="text-muted-foreground px-6 pb-12 text-center text-sm">
                            {t('noCamera')}
                        </p>
                    )}
                    <div className="absolute bottom-3 flex gap-3">
                        <DeviceButton source="MIC" />
                        <DeviceButton
                            source="CAMERA"
                            disabled={call.mode !== 'FULL' || !call.minutesLeft}
                        />
                    </div>
                </div>
                <CallDevices />
                <AudioOnly />
            </div>
            <DialogFooter>
                <Button onClick={onEnter}>{t('enter')}</Button>
            </DialogFooter>
        </>
    );
}

function AudioOnly() {
    const t = useTranslations('room.call');
    const { audioOnly, set } = useCallPreferences();
    return (
        <div className="flex items-start justify-between gap-4">
            <div className="grid gap-1">
                <Label htmlFor="audio-only">{t('audioOnly')}</Label>
                <p className="text-muted-foreground text-sm">
                    {t('audioOnlyHint')}
                </p>
            </div>
            <Switch
                id="audio-only"
                checked={audioOnly}
                onCheckedChange={(next) => set({ audioOnly: next })}
            />
        </div>
    );
}

/** Somebody to report or to block, and the menu this came from. */
type Asked = { type: 'block' | 'report'; person: RoomPerson; menuId: string };

function Inside({
    room,
    call,
    people,
    refetch,
}: {
    room: Room;
    call: Call;
    people: RoomPerson[];
    refetch: () => Promise<{ data?: RoomPerson[] }>;
}) {
    const t = useTranslations('room.call');
    const act = useCallAction(room.id);
    const { status, own } = useCall();
    const [settings, openSettings] = useState(false);
    const focusBack = useFocusBack();
    const card = useRef<HTMLDivElement>(null);
    const [asked, ask] = useState<Asked | null>(null);
    // The button to join is gone, so the focus goes to what took its place.
    useEffect(() => {
        if (useCall.getState().status === 'entering') card.current?.focus();
    }, []);
    const cards = new Map(people.map((person) => [person.userId, person]));
    // Somebody may be in the call before the list of members says so.
    const seated = call.people
        .flatMap((person) => {
            const card = cards.get(person.userId);
            return card ? [{ person, card }] : [];
        })
        .sort((a, b) => Number(b.person.me) - Number(a.person.me));
    const cameras = seated.flatMap(({ person }) =>
        person.tracks.filter(({ source }) => source === 'CAMERA'),
    ).length;
    const screen = seated.flatMap(({ person, card }) =>
        person.tracks
            .filter(({ source }) => source === 'SCREEN')
            .map((track) => ({ person, card, track })),
    )[0];
    const pictures = call.mode === 'FULL' && call.minutesLeft > 0;
    const tile = { host: room.host, roomId: room.id, refetch };
    return (
        <Card ref={card} tabIndex={-1} className="enter outline-none">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle>
                    <h2 className="text-xl">{t('title')}</h2>
                </CardTitle>
                <span className="text-muted-foreground flex items-center gap-1.5 text-sm font-semibold">
                    <Users aria-hidden className="size-4" />
                    {t('count', {
                        count: call.people.length,
                        most: call.maxPeople,
                    })}
                </span>
            </CardHeader>
            <CardContent className="grid gap-4">
                <Notice call={call} />
                <div
                    className={cn(
                        'grid gap-3',
                        seated.length > 1 && 'grid-cols-2',
                        seated.length > 4 && 'sm:grid-cols-3',
                    )}
                >
                    {screen && (
                        <CallTile
                            {...tile}
                            key={screen.track.id}
                            person={screen.person}
                            card={screen.card}
                            screen={screen.track}
                            onAsk={(type, menuId) =>
                                ask({ type, menuId, person: screen.card })
                            }
                        />
                    )}
                    {seated.map(({ person, card }) => (
                        <CallTile
                            {...tile}
                            key={person.userId}
                            person={person}
                            card={card}
                            onAsk={(type, menuId) =>
                                ask({ type, menuId, person: card })
                            }
                        />
                    ))}
                </div>
                <div
                    role="group"
                    aria-label={t('controls')}
                    className="flex flex-wrap items-center justify-center gap-3"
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
                                !pictures || Boolean(screen && !own.SCREEN)
                            }
                        />
                    )}
                    <Button
                        size="icon"
                        variant="secondary"
                        className="size-12"
                        aria-label={t('settings')}
                        title={t('settings')}
                        onClick={() => openSettings(true)}
                    >
                        <Settings2 aria-hidden />
                    </Button>
                    <Button
                        variant="destructive"
                        className="h-12"
                        disabled={status === 'entering'}
                        onClick={() => callSession.leave()}
                    >
                        <PhoneOff aria-hidden />
                        {t('leave')}
                    </Button>
                </div>
            </CardContent>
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
                                card.current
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
        </Card>
    );
}

/** The one thing that matters most right now, if anything does. */
function Notice({ call }: { call: Call }) {
    const t = useTranslations('room.call');
    const { status, weakness, stalled } = useCall();
    const { audioOnly, set } = useCallPreferences();
    const say = (text: string, action?: ReactNode) => (
        <div
            role="status"
            className="bg-secondary text-secondary-foreground flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold"
        >
            <Headphones aria-hidden className="size-5 shrink-0" />
            <p className="min-w-0 flex-1">{text}</p>
            {action}
        </div>
    );
    if (status === 'entering') return say(t('entering'));
    if (status === 'reconnecting' || stalled) return say(t('reconnecting'));
    if (call.mode === 'AUDIO_ONLY') return say(t('monthUsed'));
    if (!call.minutesLeft) return say(t('dayUsed'));
    if (audioOnly)
        return say(
            t('audioOnlyOn'),
            <Button
                size="sm"
                variant="outline"
                onClick={() => set({ audioOnly: false })}
            >
                {t('showPictures')}
            </Button>,
        );
    if (weakness === 2) return say(t('weakest'));
    if (weakness === 1) return say(t('weak'));
    if (call.minutesLeft <= 15)
        return say(t('minutesLeft', { count: call.minutesLeft }));
    return null;
}
