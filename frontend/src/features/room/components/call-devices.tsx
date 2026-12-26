import { useTranslations } from 'next-intl';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { canChooseSpeaker } from '../call/devices';
import { useDevices, useDeviceSwitch, useOwnLevel } from '../hooks/use-call';
import { useCall, useCallPreferences } from '../stores/call';

/** Which microphone, camera and speaker, with a bar that moves when the learner speaks. */
export function CallDevices() {
    const t = useTranslations('room.call');
    const { mic, camera, speaker, set } = useCallPreferences();
    const { change } = useDeviceSwitch();
    const { own } = useCall();
    const mics = useDevices('audioinput');
    const cameras = useDevices('videoinput');
    const speakers = useDevices('audiooutput');
    return (
        <div className="grid gap-4">
            <Choice
                label={t('mic')}
                devices={mics}
                value={mic}
                onChange={(next) => {
                    set({ mic: next });
                    change('MIC');
                }}
            />
            {own.MIC && <Level on={Boolean(own.MIC.media) && !own.MIC.muted} />}
            <Choice
                label={t('camera')}
                devices={cameras}
                value={camera}
                onChange={(next) => {
                    set({ camera: next });
                    change('CAMERA');
                }}
            />
            {canChooseSpeaker() && (
                <Choice
                    label={t('speaker')}
                    devices={speakers}
                    value={speaker}
                    onChange={(next) => set({ speaker: next })}
                />
            )}
        </div>
    );
}

function Choice({
    label,
    devices,
    value,
    onChange,
}: {
    label: string;
    devices: MediaDeviceInfo[];
    value: string | null;
    onChange: (id: string) => void;
}) {
    const t = useTranslations('room.call');
    const known = devices.some(({ deviceId }) => deviceId === value);
    return (
        <div className="grid gap-2">
            <Label>{label}</Label>
            <Select
                value={known ? value! : (devices[0]?.deviceId ?? '')}
                disabled={!devices.length}
                onValueChange={onChange}
            >
                <SelectTrigger aria-label={label} className="w-full">
                    <SelectValue placeholder={t('turnOnFirst')} />
                </SelectTrigger>
                <SelectContent>
                    {devices.map(({ deviceId, label: name }) => (
                        <SelectItem key={deviceId} value={deviceId}>
                            {name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

const bars = 16;

function Level({ on }: { on: boolean }) {
    const t = useTranslations('room.call');
    // Voices are far below the loudest a microphone can hear.
    const lit = Math.min(bars, Math.round(useOwnLevel(on) * 5 * bars));
    return (
        <div
            role="meter"
            aria-label={t('level')}
            aria-valuemin={0}
            aria-valuemax={bars}
            aria-valuenow={lit}
            className="grid gap-1.5"
        >
            <span className="flex gap-1">
                {Array.from({ length: bars }, (_, i) => (
                    <span
                        key={i}
                        className={
                            i < lit
                                ? 'bg-success h-2 flex-1 rounded-full'
                                : 'bg-muted h-2 flex-1 rounded-full'
                        }
                    />
                ))}
            </span>
            <span className="text-muted-foreground text-sm">
                {t(on ? 'levelHint' : 'levelMuted')}
            </span>
        </div>
    );
}
