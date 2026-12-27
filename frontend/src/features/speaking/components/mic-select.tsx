import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { microphones } from '../room/microphone';
import { usePreferences } from '../utils/preferences';

const SYSTEM = 'default';

/** Which microphone to use. Nothing where there is no choice. Browsers name them after the permission. */
export function MicSelect({
    onChange,
    title,
    className,
}: {
    /** The preference is already the new one. */
    onChange: () => void;
    /** Written above it, where nothing else says what it is. */
    title?: string;
    className?: string;
}) {
    const t = useTranslations('speaking.mic');
    const { micId, prefer } = usePreferences();
    const [all, setAll] = useState<MediaDeviceInfo[]>([]);
    useEffect(() => {
        let here = true;
        const read = () =>
            void microphones().then(
                (found) => here && setAll(found),
                () => {},
            );
        read();
        navigator.mediaDevices?.addEventListener?.('devicechange', read);
        return () => {
            here = false;
            navigator.mediaDevices?.removeEventListener?.('devicechange', read);
        };
    }, []);
    const named = all.filter(({ deviceId }) => deviceId !== SYSTEM);
    if (named.length < 2) return null;
    return (
        <div className="grid w-full gap-2">
            {title && <p className="text-sm font-extrabold">{title}</p>}
            <Select
                value={
                    named.some(({ deviceId }) => deviceId === micId)
                        ? micId!
                        : SYSTEM
                }
                onValueChange={(next) => {
                    prefer({ micId: next === SYSTEM ? null : next });
                    onChange();
                }}
            >
                <SelectTrigger
                    aria-label={t('device')}
                    className={cn('h-11! w-full min-w-0', className)}
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={SYSTEM}>{t('system')}</SelectItem>
                    {named.map(({ deviceId, label }) => (
                        <SelectItem key={deviceId} value={deviceId}>
                            {label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
