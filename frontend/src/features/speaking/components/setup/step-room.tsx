import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { HelpTip } from '@/components/help-tip';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { usePreferences } from '../../utils/preferences';
import { folderOf, rooms, type RoomCode } from '../../utils/rooms';
import { MicCheck } from '../mic-check';
import { Tick } from './step-topic';

/** Where to sit, and whether the computer hears the learner. */
export function StepRoom() {
    const t = useTranslations('speaking.setup');
    const names = useTranslations('speaking.rooms');
    const { room, prefer } = usePreferences();
    return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-stretch">
            <div className="grid gap-3">
                <div className="relative aspect-video overflow-hidden rounded-[2rem] shadow-lg">
                    <Image
                        key={room}
                        src={`${folderOf(room)}/still.webp`}
                        alt=""
                        fill
                        priority
                        sizes="(min-width: 1024px) 42rem, 100vw"
                        className="animate-in fade-in object-cover duration-300"
                    />
                </div>
                <RadioGroup
                    value={room}
                    onValueChange={(next) => prefer({ room: next as RoomCode })}
                    aria-label={t('room')}
                    className="grid grid-cols-3 gap-3"
                >
                    {rooms.map(({ code, folder }) => (
                        <label
                            key={code}
                            className={cn(
                                'bg-card has-focus-visible:ring-ring/50 relative block cursor-pointer overflow-hidden rounded-2xl border-[3px] border-transparent shadow-sm transition-colors has-focus-visible:ring-[3px]',
                                room === code && 'border-skill-speaking',
                            )}
                        >
                            <span className="relative block aspect-video">
                                <Image
                                    src={`${folder}/still.webp`}
                                    alt=""
                                    fill
                                    sizes="14rem"
                                    className="object-cover"
                                />
                            </span>
                            <span className="block truncate px-2 py-2 text-center text-sm font-extrabold">
                                {names(code)}
                            </span>
                            <RadioGroupItem
                                value={code}
                                aria-label={names(code)}
                                className="sr-only"
                            />
                            <Tick on={room === code} />
                        </label>
                    ))}
                </RadioGroup>
            </div>
            <div className="bg-card grid content-center justify-items-center gap-5 rounded-[2rem] border px-6 py-8 text-center shadow-sm">
                <MicCheck />
                <p className="text-muted-foreground flex items-center gap-1.5 text-sm font-semibold">
                    {t('recorded')}
                    <HelpTip about={t('recorded')}>
                        {t.rich('privacy', {
                            link: (chunks) => (
                                <Link
                                    href="/privacy"
                                    target="_blank"
                                    className="text-brand-text font-bold underline"
                                >
                                    {chunks}
                                </Link>
                            ),
                        })}
                    </HelpTip>
                </p>
            </div>
        </div>
    );
}
