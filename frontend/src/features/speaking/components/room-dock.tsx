import {
    Captions,
    Lightbulb,
    MessagesSquare,
    Mic,
    MicOff,
    Repeat2,
    Settings2,
    SkipForward,
    Video,
    VideoOff,
    type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { RoomControls } from '../hooks/use-room';
import { clockText, useSeconds } from '../hooks/use-seconds';
import { usePreferences } from '../utils/preferences';
import { Meter } from './meter';
import { MicSelect } from './mic-select';
import { glass } from './room-panels';

function Tool({
    icon: Icon,
    text,
    shortcut,
    on,
    className,
    ...props
}: {
    icon: LucideIcon;
    text: string;
    shortcut?: string;
    /** For a tool that stays on. */
    on?: boolean;
} & ComponentProps<'button'>) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    aria-label={text}
                    aria-pressed={on}
                    aria-keyshortcuts={shortcut}
                    className={cn(
                        'focus-visible:ring-ring/60 grid size-11 shrink-0 place-items-center rounded-full text-white transition-colors outline-none hover:bg-white/15 focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-35 md:size-12',
                        on && 'bg-white text-[#2a1622] hover:bg-white/90',
                        className,
                    )}
                    {...props}
                >
                    <Icon aria-hidden className="size-5" />
                </button>
            </TooltipTrigger>
            <TooltipContent
                side="top"
                sideOffset={10}
                className="flex items-center gap-2 text-sm font-bold"
            >
                {text}
                {shortcut && (
                    <kbd className="rounded bg-white/20 px-1.5 font-sans text-xs">
                        {shortcut}
                    </kbd>
                )}
            </TooltipContent>
        </Tooltip>
    );
}

/** Everything a learner can do while the session runs. */
export function Dock({
    room,
    drawn,
    talking,
    onTalking,
    camera,
    onCamera,
}: {
    room: RoomControls;
    /** The examiner is drawn, so there is a view to choose. */
    drawn: boolean;
    talking: boolean;
    onTalking: (on: boolean) => void;
    camera: boolean;
    onCamera: (on: boolean) => void;
}) {
    const t = useTranslations('speaking.room');
    const { state, muted, mute, repeat, explain, skip, begin, done } = room;
    const { phase, mode, heard } = state!;
    const practice = mode === 'PRACTICE';
    const listening = phase === 'LISTENING';
    const preparing = phase === 'PREPARING';
    return (
        <div
            role="toolbar"
            aria-label={t('tools')}
            className={cn(
                glass,
                'mx-auto flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-1 gap-y-2 rounded-[2rem] p-2 md:flex-nowrap md:gap-x-1.5 md:rounded-full',
            )}
        >
            <Tool
                icon={muted ? MicOff : Mic}
                text={t(muted ? 'unmute' : practice ? 'mutePractice' : 'mute')}
                shortcut="M"
                className={cn(
                    muted &&
                        'bg-destructive hover:bg-destructive/90 text-white',
                )}
                onClick={() => mute(!muted)}
            />
            <Tool
                icon={camera ? Video : VideoOff}
                text={t(camera ? 'cameraOff' : 'cameraOn')}
                on={camera}
                onClick={() => onCamera(!camera)}
            />
            {practice && (
                <Tool
                    icon={MessagesSquare}
                    text={t('talk')}
                    on={talking}
                    onClick={() => onTalking(!talking)}
                />
            )}
            <Settings room={room} drawn={drawn} />
            <span aria-hidden className="mx-1 h-7 w-px bg-white/20" />
            <Tool
                icon={Repeat2}
                text={t('repeat')}
                shortcut="R"
                disabled={!listening}
                onClick={repeat}
            />
            {practice && (
                <Tool
                    icon={Lightbulb}
                    text={t('explain')}
                    disabled={!listening}
                    onClick={explain}
                />
            )}
            <Status room={room} />
            {(listening || preparing) && (
                <Button
                    size="lg"
                    onClick={preparing ? begin : done}
                    className="max-md:h-12 max-md:flex-1 max-md:px-5"
                >
                    {t(
                        preparing
                            ? 'begin'
                            : practice && !heard
                              ? 'pass'
                              : 'done',
                    )}
                    <kbd className="rounded-md bg-white/20 px-1.5 py-0.5 font-sans text-xs max-md:hidden">
                        {t('space')}
                    </kbd>
                </Button>
            )}
            {phase === 'SAYING' && (
                <Button
                    size="lg"
                    variant="ghost"
                    onClick={skip}
                    className="text-white hover:bg-white/15 hover:text-white max-md:h-12"
                >
                    <SkipForward aria-hidden />
                    {t('skip')}
                </Button>
            )}
        </div>
    );
}

/** Whose turn it is, and how long. */
function Status({ room }: { room: RoomControls }) {
    const t = useTranslations('speaking.room');
    const { state, muted, level } = room;
    const { phase, ends, held } = state!;
    const left = useSeconds(ends.phase);
    const silence = useSeconds(ends.silence);
    const listening = phase === 'LISTENING';
    return (
        <div className="flex min-w-0 flex-1 items-center gap-3 px-2 max-md:order-first max-md:basis-full max-md:justify-center md:px-3">
            {listening && !muted && (
                <Meter level={level} className="h-6 shrink-0 gap-[3px] *:w-1" />
            )}
            <p role="status" className="min-w-0 leading-tight font-extrabold">
                {held
                    ? t('held')
                    : listening && muted
                      ? t('muted')
                      : t(`phase.${phase}`)}
                {/* Read out once and not every second. */}
                <span
                    aria-hidden
                    className={cn(
                        'block text-sm font-semibold text-white/70 tabular-nums empty:hidden',
                        silence !== null && 'text-sun',
                    )}
                >
                    {silence !== null
                        ? t('silence', { seconds: silence })
                        : left !== null && clockText(left)}
                </span>
            </p>
        </div>
    );
}

function Settings({ room, drawn }: { room: RoomControls; drawn: boolean }) {
    const t = useTranslations('speaking.room');
    const mic = useTranslations('speaking.mic');
    const { captions, close, prefer } = usePreferences();
    return (
        <Popover>
            <PopoverTrigger asChild>
                {/* A tooltip over a popover would cover what it opens. */}
                <button
                    type="button"
                    aria-label={t('settings')}
                    title={t('settings')}
                    className="focus-visible:ring-ring/60 grid size-11 shrink-0 place-items-center rounded-full text-white transition-colors outline-none hover:bg-white/15 focus-visible:ring-[3px] data-[state=open]:bg-white data-[state=open]:text-[#2a1622] md:size-12"
                >
                    <Settings2 aria-hidden className="size-5" />
                </button>
            </PopoverTrigger>
            <PopoverContent
                side="top"
                sideOffset={16}
                collisionPadding={12}
                className="grid w-80 gap-5 rounded-3xl p-5"
            >
                <MicSelect
                    title={mic('device')}
                    onChange={() => void room.retryMic()}
                />
                <Label className="cursor-pointer justify-between gap-4 text-base font-bold select-auto">
                    <span className="flex items-center gap-2.5">
                        <Captions aria-hidden className="size-5" />
                        {t('captions')}
                    </span>
                    <Switch
                        checked={captions}
                        onCheckedChange={(on) => prefer({ captions: on })}
                    />
                </Label>
                {drawn && (
                    <div className="grid gap-2">
                        <p className="text-sm font-extrabold">{t('view')}</p>
                        <Segments
                            label={t('view')}
                            value={close ? 'close' : 'far'}
                            items={[
                                { value: 'far', text: t('viewFar') },
                                { value: 'close', text: t('viewClose') },
                            ]}
                            onChange={(next) =>
                                prefer({ close: next === 'close' })
                            }
                        />
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
