import { Video } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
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
import type { Call } from '../api/call';
import { callSession } from '../call/session';
import { useFocusBack } from '../hooks/use-focus-back';
import { useCall, useCallPreferences } from '../stores/call';
import { DeviceButton } from './call-buttons';
import { CallDevices } from './call-devices';
import { CallPicture } from './call-picture';
import { SceneButton } from './scene-button';

export const doorId = 'call-door';

/** The way into the call of a room. Being in the room never means being in the call. */
export function CallDoor({
    roomId,
    call,
    open,
    onOpen,
}: {
    roomId: string;
    call: Call;
    open: boolean;
    onOpen: (open: boolean) => void;
}) {
    const t = useTranslations('room.call');
    const focusBack = useFocusBack();
    const others = call.people.filter(({ me }) => !me).length;
    const label = others
        ? `${t('join')}. ${t('inside', { count: others })}`
        : t('join');
    return (
        <>
            <SceneButton
                id={doorId}
                size="icon"
                className="relative"
                aria-label={label}
                title={label}
                onClick={() => onOpen(true)}
            >
                <Video aria-hidden className="size-5" />
                {others > 0 && (
                    <span
                        aria-hidden
                        className="bg-success absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs tabular-nums"
                    >
                        {others}
                    </span>
                )}
            </SceneButton>
            <Dialog
                open={open}
                onOpenChange={(open) => {
                    onOpen(open);
                    // Nobody expects a camera to stay on behind a closed window.
                    if (!open && useCall.getState().status === 'out') {
                        void callSession.turnOff('MIC');
                        void callSession.turnOff('CAMERA');
                    }
                }}
            >
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    {call.mode === 'OFF' ? (
                        <DialogHeader>
                            <DialogTitle>{t('title')}</DialogTitle>
                            <DialogDescription>{t('paused')}</DialogDescription>
                        </DialogHeader>
                    ) : (
                        <Preview
                            call={call}
                            onEnter={() => {
                                void callSession.enter(roomId);
                                onOpen(false);
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </>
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

export function AudioOnly() {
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
