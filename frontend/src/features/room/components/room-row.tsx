import { CalendarClock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { RoomCard } from '../api/rooms';
import { useMinute } from '../hooks/use-minute';
import { privacyIcons } from './room-form';

/** Rooms on one sheet, so the eye runs down their names. */
export const RoomRows = ({ children }: { children: ReactNode }) => (
    <ul className="enter bg-card grid divide-y overflow-hidden rounded-3xl border shadow-sm">
        {children}
    </ul>
);

/** A room from outside: what it is about, what it is doing and how many are there. */
export function RoomRow({
    room,
    children,
}: {
    room: RoomCard;
    children: ReactNode;
}) {
    const t = useTranslations('room.list');
    const names = useTranslations('room.form.privacies');
    const now = useMinute();
    const Icon = privacyIcons[room.privacy];
    const left = room.phaseEndsAt
        ? Math.ceil((Date.parse(room.phaseEndsAt) - now) / 60_000)
        : null;
    // A phase that is over says nothing about the one that runs now.
    const phase = left !== null && left <= 0 ? null : room.phase;
    const resting = phase !== null && phase !== 'FOCUS';
    return (
        <li className="hover:bg-accent/50 relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-4 transition-colors sm:px-5 lg:grid-cols-[auto_minmax(0,1.5fr)_minmax(0,1fr)_10rem_minmax(8rem,auto)]">
            <RoomSky
                phase={phase}
                share={
                    left === null
                        ? null
                        : 1 -
                          left /
                              (resting ? room.breakMinutes : room.focusMinutes)
                }
            />
            <div className="min-w-0">
                <h3 className="flex items-center gap-2 text-lg leading-snug font-extrabold">
                    <span className="line-clamp-2 min-w-0 break-words">
                        {room.name}
                    </span>
                    {room.privacy !== 'PUBLIC' && (
                        <Icon
                            role="img"
                            aria-label={names(`${room.privacy}.name`)}
                            className="text-muted-foreground size-4 shrink-0"
                        />
                    )}
                    {room.unread > 0 && (
                        <Badge className="shrink-0">
                            {t('unread', { count: room.unread })}
                        </Badge>
                    )}
                </h3>
                <p className="text-muted-foreground line-clamp-2 text-sm break-words">
                    {room.description ??
                        (room.hostName && t('host', { name: room.hostName }))}
                </p>
            </div>
            <div className="col-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 lg:contents">
                <div className="grid min-w-0 gap-0.5 text-sm font-semibold max-lg:w-full">
                    <p
                        className={cn(
                            phase === null && 'text-muted-foreground',
                            phase === 'FOCUS' && 'text-brand-text',
                            resting && 'text-success',
                        )}
                    >
                        {phase === null
                            ? t('clock', {
                                  focus: room.focusMinutes,
                                  rest: room.breakMinutes,
                              })
                            : left === null
                              ? t('focusing')
                              : t(resting ? 'restLeft' : 'focusLeft', {
                                    count: left,
                                })}
                    </p>
                    {room.nextPlanAt && (
                        <NextPlan at={room.nextPlanAt} now={now} />
                    )}
                </div>
                <div className="text-muted-foreground flex gap-x-3 text-sm font-semibold lg:grid">
                    <p className={cn(room.present > 0 && 'text-foreground')}>
                        {room.present
                            ? t('present', { count: room.present })
                            : t('empty')}
                    </p>
                    <p>
                        {t('seats', {
                            members: room.members,
                            max: room.maxMembers,
                        })}
                    </p>
                </div>
                <div className="ml-auto flex items-center gap-1">
                    {children}
                </div>
            </div>
        </li>
    );
}

/** The sky over a room: the sun of a focus, the moon of a break, or nothing yet. */
function RoomSky({
    phase,
    share,
}: {
    phase: RoomCard['phase'];
    /** How far the phase has got, or null when it has no end. */
    share: number | null;
}) {
    const at = Math.PI * Math.min(1, Math.max(0, share ?? 0.5));
    const x = 28 - 17 * Math.cos(at);
    const y = 37 - 20 * Math.sin(at);
    const focusing = phase === 'FOCUS';
    return (
        <svg
            aria-hidden
            viewBox="0 0 56 56"
            className="size-12 shrink-0 self-start rounded-2xl sm:size-14 lg:self-center"
        >
            <rect
                width="56"
                height="56"
                fill={
                    phase === null
                        ? '#ece3ea'
                        : focusing
                          ? '#f3a083'
                          : '#2c2659'
                }
            />
            {phase !== null && (
                <>
                    <path
                        d="M11 37A17 20 0 0 1 45 37"
                        fill="none"
                        stroke="#fff"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeDasharray="0.5 3.5"
                        opacity="0.8"
                    />
                    {focusing ? (
                        <circle cx={x} cy={y} r="6" fill="#ffe08a" />
                    ) : (
                        <path
                            transform={`translate(${x} ${y})`}
                            d="M1.5 -6a6 6 0 1 0 4.5 7.5A5 5 0 0 1 1.5 -6z"
                            fill="#eef0ff"
                        />
                    )}
                </>
            )}
            <path
                d="M0 40Q14 33 28 38T56 36V56H0z"
                fill={
                    phase === null
                        ? '#d8c9d4'
                        : focusing
                          ? '#8d416f'
                          : '#1b173c'
                }
            />
        </svg>
    );
}

function NextPlan({ at, now }: { at: string; now: number }) {
    const t = useTranslations('room.list');
    const locale = useLocale();
    const date = new Date(at);
    return (
        <p className="text-muted-foreground flex items-center gap-1.5">
            <CalendarClock aria-hidden className="size-4 shrink-0" />
            {date.getTime() <= now
                ? t('now')
                : t('next', {
                      time: date.toLocaleString(locale, {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                      }),
                  })}
        </p>
    );
}
