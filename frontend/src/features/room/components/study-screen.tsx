import {
    ArrowLeft,
    Image as Picture,
    ListTodo,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Timer } from '../api/study';
import { useStill } from '../hooks/use-still';
import { useClock, useStudy } from '../hooks/use-timer';
import { useRoomPreferences } from '../stores/room-preferences';
import { clockText, toSpan } from '../utils/clock';
import { ClockButtons } from './clock-buttons';
import { NowTask } from './now-task';
import { SceneButton } from './scene-button';
import { SceneView } from './scenes';
import { SkyClock } from './sky-clock';
import { SpacePanel } from './space-panel';
import { TasksPanel } from './tasks-panel';

/** Something that opens beside the clock when it is needed, one at a time. */
export type Tool = {
    name: string;
    side: 'top' | 'left' | 'right';
    /** What the button and the open panel are called. */
    title: string;
    icon: LucideIcon;
    /** In the place of the icon. */
    face?: ReactNode;
    /** News to come and see. */
    count?: number;
    /** Says the count too, for whoever does not see it. */
    label?: string;
    /** Scrolls by itself and reaches the edges. */
    fills?: boolean;
    content: (open: boolean) => ReactNode;
};

export const spaceTool = (title: string): Tool => ({
    name: 'space',
    side: 'left',
    title,
    icon: Picture,
    content: () => <SpacePanel />,
});

export const tasksTool = (title: string, roomId: string | null): Tool => ({
    name: 'tasks',
    side: 'left',
    title,
    icon: ListTodo,
    content: () => <TasksPanel roomId={roomId} />,
});

/** The scene alone, so nothing jumps when the clock arrives. */
export function StudyWait() {
    const { scene, dim } = useRoomPreferences();
    return (
        <main
            aria-busy
            className="bg-foreground relative isolate h-dvh overflow-hidden"
        >
            <SceneView scene={scene} dim={dim} />
        </main>
    );
}

/** Leaves the page while the learner focuses, and comes back with the first move or key. */
const fades =
    'transition-opacity duration-700 motion-reduce:transition-none group-data-quiet/study:pointer-events-none group-data-quiet/study:opacity-0 has-focus-visible:pointer-events-auto! has-focus-visible:opacity-100!';

const panelId = 'study-panel';
const toolId = (name: string) => `study-tool-${name}`;

/** A whole page for one clock. Everything else waits at the edges. */
export function StudyScreen({
    title,
    back,
    roomId,
    timer,
    tools,
    menu,
    notice,
    call,
    children,
}: {
    title: string;
    back: string;
    roomId: string | null;
    /** Undefined until it is known. */
    timer: Timer | undefined;
    tools: Tool[];
    menu?: ReactNode;
    notice?: ReactNode;
    call?: {
        stage: ReactNode;
        /** The people take the place of the clock. */
        big: boolean;
        controls: ReactNode;
        door: ReactNode;
    };
    /** Its dialogs. */
    children?: ReactNode;
}) {
    const t = useTranslations('room.page');
    const { scene, dim } = useRoomPreferences();
    const [open, setOpen] = useState<string | null>(null);
    // A panel that was open once keeps its half-written text.
    const [seen, see] = useState<string[]>([]);
    const panel = useRef<HTMLElement>(null);
    const focusing = timer?.status === 'RUNNING' && timer.phase === 'FOCUS';
    const quiet = useStill(focusing && !open);
    const shown = tools.find(({ name }) => name === open);

    const close = () => {
        if (open) document.getElementById(toolId(open))?.focus();
        setOpen(null);
    };
    useEffect(() => {
        if (open) panel.current?.focus();
    }, [open]);
    const escape = useEffectEvent((event: KeyboardEvent) => {
        // A menu, a dialog or an input inside takes the first one for itself.
        if (event.key === 'Escape' && !event.defaultPrevented) close();
    });
    useEffect(() => {
        if (!open) return;
        // On the window: what had the focus may be gone, like a picture just removed.
        const listen = (event: KeyboardEvent) => escape(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, [open]);

    const button = ({
        name,
        title,
        label = title,
        icon: Icon,
        face,
        count = 0,
    }: Tool) => (
        <SceneButton
            key={name}
            id={toolId(name)}
            size="icon"
            className={cn('relative', face && 'w-auto px-1.5')}
            aria-label={label}
            title={title}
            aria-expanded={open === name}
            aria-controls={panelId}
            onClick={() => {
                setOpen(open === name ? null : name);
                if (!seen.includes(name)) see([...seen, name]);
            }}
        >
            {face ?? <Icon aria-hidden className="size-5" />}
            {count > 0 && (
                <span
                    aria-hidden
                    className="bg-primary absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs text-white tabular-nums"
                >
                    {count > 99 ? '99+' : count}
                </span>
            )}
        </SceneButton>
    );
    const on = (side: Tool['side']) =>
        tools.filter((tool) => tool.side === side).map(button);

    return (
        <main
            data-quiet={quiet || undefined}
            className="group/study bg-foreground relative isolate flex h-dvh overflow-hidden text-white data-quiet:cursor-none"
        >
            <div className="absolute inset-0 -z-10">
                <SceneView scene={scene} dim={dim} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2 [text-shadow:0_1px_10px_rgb(30_15_30/0.45)]">
                <header
                    className={cn(
                        'flex shrink-0 items-center gap-2 px-3 pt-3 md:px-5 md:pt-4',
                        fades,
                    )}
                >
                    <SceneButton look="bare" size="icon" asChild>
                        <Link href="/rooms" aria-label={back} title={back}>
                            <ArrowLeft aria-hidden className="size-5" />
                        </Link>
                    </SceneButton>
                    <h1 className="min-w-0 flex-1 truncate text-xl">{title}</h1>
                    <Today />
                    {on('top')}
                    {menu}
                </header>
                {notice}
                {call?.stage}
                {timer &&
                    (call?.big ? (
                        <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
                            <SkyClock timer={timer} small />
                            <div className={fades}>
                                <ClockButtons
                                    roomId={roomId}
                                    timer={timer}
                                    small
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="[container-type:size] flex min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto">
                            <div className="m-auto grid w-full justify-items-center gap-[clamp(0.5rem,3.5cqh,2rem)] px-4 pb-2 [@container(min-width:38rem)_and_(max-height:20rem)]:grid-cols-2 [@container(min-width:38rem)_and_(max-height:20rem)]:items-center">
                                <SkyClock timer={timer} />
                                <div className="grid w-full justify-items-center gap-[inherit]">
                                    <NowTask />
                                    <div
                                        className={cn(
                                            'grid justify-items-center gap-3',
                                            fades,
                                        )}
                                    >
                                        <ClockButtons
                                            roomId={roomId}
                                            timer={timer}
                                        />
                                        {timer.status === 'IDLE' && (
                                            <Lengths timer={timer} />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                {!timer && <div aria-busy className="flex-1" />}
                <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 pb-3 md:px-5 md:pb-4">
                    <div className={cn('flex gap-2 sm:flex-1', fades)}>
                        {on('left')}
                    </div>
                    {call?.controls && (
                        <div className="max-sm:order-first max-sm:w-full">
                            {call.controls}
                        </div>
                    )}
                    <div
                        className={cn(
                            'flex justify-end gap-2 sm:flex-1',
                            fades,
                        )}
                    >
                        {call?.door}
                        {on('right')}
                    </div>
                </footer>
            </div>
            {open && (
                <div
                    aria-hidden
                    className="fixed inset-0 z-10 lg:hidden"
                    onClick={close}
                />
            )}
            <aside
                ref={panel}
                id={panelId}
                tabIndex={-1}
                hidden={!open}
                aria-label={shown?.title}
                className={cn(
                    'bg-card text-card-foreground flex flex-col overflow-hidden shadow-lg outline-none [&[hidden]]:hidden',
                    'max-lg:slide-in-from-bottom-8 lg:slide-in-from-right-8 animate-in fade-in duration-200 motion-reduce:animate-none',
                    'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:h-[76dvh] max-lg:rounded-t-3xl',
                    'lg:my-4 lg:mr-4 lg:w-96 lg:shrink-0 lg:rounded-3xl',
                )}
            >
                <header className="flex items-center gap-3 border-b py-3 pr-3 pl-5">
                    <h2 className="min-w-0 flex-1 truncate text-xl">
                        {shown?.title}
                    </h2>
                    {timer && open && <SheetTime timer={timer} />}
                    <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('close')}
                        onClick={close}
                    >
                        <X aria-hidden className="size-5" />
                    </Button>
                </header>
                {tools.map(
                    ({ name, fills, content }) =>
                        seen.includes(name) && (
                            <div
                                key={name}
                                hidden={open !== name}
                                className={cn(
                                    'min-h-0 flex-1 [&[hidden]]:hidden',
                                    fills
                                        ? 'flex flex-col'
                                        : 'overflow-y-auto overscroll-contain p-5',
                                )}
                            >
                                {content(open === name)}
                            </div>
                        ),
                )}
            </aside>
            {children}
        </main>
    );
}

/** On a phone the panel covers the clock. */
function SheetTime({ timer }: { timer: Timer }) {
    const { seconds } = useClock(timer);
    return (
        <span
            aria-hidden
            className="font-heading text-brand-text text-lg font-extrabold tabular-nums lg:hidden"
        >
            {clockText(seconds)}
        </span>
    );
}

function Lengths({ timer }: { timer: Timer }) {
    const t = useTranslations('room.clock');
    return (
        <p className="text-center text-sm font-semibold text-balance">
            {timer.mode === 'FREE'
                ? t('free')
                : t('lengths', {
                      focus: timer.focusMinutes,
                      rest: timer.shortBreakMinutes,
                      long: timer.longBreakMinutes,
                      rounds: timer.rounds,
                  })}
        </p>
    );
}

/** Focus of the learner's own day, in every room and alone. */
function Today() {
    const t = useTranslations('room.clock');
    const { data: study } = useStudy();
    if (!study) return null;
    const { session, todaySeconds, now } = study;
    // Only whole minutes show, so this answer is good until the next one.
    const { hours, minutes } = toSpan(todaySeconds);
    const label = t(hours ? 'todayHours' : 'today', { hours, minutes });
    return (
        <SceneButton
            look="bare"
            size="sm"
            className="px-3 max-sm:hidden"
            asChild
        >
            <Link
                key={now}
                href="/rooms/stats"
                title={label}
                aria-label={
                    session?.focusing ? `${label}, ${t('counting')}` : label
                }
            >
                {t(hours ? 'todayHoursShort' : 'todayShort', {
                    hours,
                    minutes,
                })}
            </Link>
        </SceneButton>
    );
}
