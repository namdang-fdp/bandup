import {
    Mic,
    MicOff,
    ScreenShare,
    ScreenShareOff,
    Video,
    VideoOff,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { CallSource } from '../api/call';
import { useDeviceSwitch } from '../hooks/use-call';
import { useCall } from '../stores/call';

const icons = {
    MIC: [Mic, MicOff],
    CAMERA: [Video, VideoOff],
    SCREEN: [ScreenShareOff, ScreenShare],
} as const;

/** Turns one device on or off. Its look says whether others get anything. */
export function DeviceButton({
    source,
    disabled,
    small,
}: {
    source: CallSource;
    disabled?: boolean;
    small?: boolean;
}) {
    const t = useTranslations('room.call');
    const one = useCall((call) => call.own[source]);
    const { toggle } = useDeviceSwitch();
    const on = Boolean(one && !one.muted);
    const Icon = icons[source][on ? 0 : 1];
    const label = t(`${on ? 'turnOff' : 'turnOn'}.${source}`);
    return (
        <Button
            size="icon"
            variant={on && source !== 'SCREEN' ? 'default' : 'secondary'}
            aria-busy={Boolean(one && !one.media)}
            disabled={disabled && !on}
            aria-label={label}
            title={label}
            className={cn(
                small ? 'mx-1 size-9 shadow-none' : 'size-12',
                one && !one.media && 'animate-pulse',
            )}
            onClick={() => toggle(source)}
        >
            <Icon aria-hidden />
        </Button>
    );
}
