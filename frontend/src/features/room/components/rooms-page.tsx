'use client';

import {
    ArrowRight,
    ChartColumn,
    Flag,
    Plus,
    Search,
    UserRound,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import type { RoomCard } from '../api/rooms';
import {
    useDiscover,
    useJoinRoom,
    useRoomAction,
    useRoomList,
} from '../hooks/use-rooms';
import { useFocusBack } from '../hooks/use-focus-back';
import { useToast } from '../hooks/use-toast';
import { findCode } from '../utils/messages';
import { ReportDialog } from './report-dialog';
import { RoomForm } from './room-form';
import { RoomGate } from './room-gate';
import { RoomRow, RoomRows } from './room-row';

export const RoomsPage = () => (
    <RoomGate>
        <Rooms />
    </RoomGate>
);

/** One field for a name or a code, and below it nothing but rooms. */
function Rooms() {
    const t = useTranslations('room.list');
    const router = useRouter();
    const [creating, create] = useState(false);
    const focusBack = useFocusBack();
    const [typed, type] = useState('');
    const [text, search] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => search(typed.trim()), 300);
        return () => clearTimeout(timer);
    }, [typed]);
    const found = findCode(typed);
    const linked = found?.linked ?? false;
    return (
        <Workspace
            title={t('title')}
            intro="ROOMS"
            actions={
                <>
                    <Button variant="ghost" className="max-sm:px-3" asChild>
                        <Link href="/rooms/stats">
                            <ChartColumn aria-hidden />
                            <span className="max-sm:sr-only">{t('stats')}</span>
                        </Link>
                    </Button>
                    <Button variant="outline" asChild>
                        <Link href="/rooms/alone">
                            <UserRound aria-hidden className="max-sm:hidden" />
                            {t('alone')}
                        </Link>
                    </Button>
                    <Button onClick={() => create(true)}>
                        <Plus aria-hidden />
                        {t('create')}
                    </Button>
                </>
            }
        >
            <form
                role="search"
                className="grid gap-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    // A name may look like a code, so only a link opens by itself.
                    if (found?.linked) router.push(`/rooms/join/${found.code}`);
                }}
            >
                <div className="focus-within:ring-ring/50 border-input bg-card flex h-14 items-center rounded-full border-2 pl-5 focus-within:ring-[3px]">
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        value={typed}
                        maxLength={200}
                        aria-label={t('search')}
                        placeholder={t('search')}
                        autoComplete="off"
                        spellCheck={false}
                        className="h-full rounded-full border-0 bg-transparent px-3 text-base shadow-none focus-visible:ring-0 md:text-base"
                        onChange={({ target }) => type(target.value)}
                    />
                </div>
                {found && (
                    <Button
                        variant="secondary"
                        className="animate-in fade-in justify-self-start"
                        asChild
                    >
                        <Link href={`/rooms/join/${found.code}`}>
                            {t('byCode', { code: found.code })}
                            <ArrowRight aria-hidden />
                        </Link>
                    </Button>
                )}
            </form>
            {!linked && (
                <>
                    <Invited />
                    <Found
                        text={text.slice(0, 60)}
                        onCreate={() => create(true)}
                    />
                </>
            )}
            <Dialog open={creating} onOpenChange={create}>
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    <RoomForm
                        onDone={(room) => router.push(`/rooms/${room.id}`)}
                    />
                </DialogContent>
            </Dialog>
        </Workspace>
    );
}

const Section = ({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) => (
    <section className="grid gap-3">
        <h2 className="text-xl">{title}</h2>
        {children}
    </section>
);

function Invited() {
    const t = useTranslations('room.list');
    const { data: rooms = [] } = useRoomList('INVITED');
    if (!rooms.length) return null;
    return (
        <Section title={t('invited', { count: rooms.length })}>
            <RoomRows>
                {rooms.map((room) => (
                    <InvitedRoom key={room.id} room={room} />
                ))}
            </RoomRows>
        </Section>
    );
}

const has = (text: string) => {
    const wanted = text.toLowerCase();
    return ({ name, description }: RoomCard) =>
        `${name}\n${description ?? ''}`.toLowerCase().includes(wanted);
};

const firstOwn = 4;

/** The learner's own rooms first, then every other one they may enter. */
function Found({ text, onCreate }: { text: string; onCreate: () => void }) {
    const t = useTranslations('room.list');
    const mine = useRoomList('MINE');
    const others = useDiscover(text);
    const [all, showAll] = useState(false);
    const own = mine.data?.filter(has(text)) ?? [];
    // Somebody with many rooms should still meet the others.
    const few = !all && !text && own.length > firstOwn + 1;
    return (
        <>
            {mine.error && (
                <ListState query={mine} rows={1}>
                    {() => null}
                </ListState>
            )}
            {own.length > 0 && (
                <Section title={t('mine')}>
                    <RoomRows>
                        {(few ? own.slice(0, firstOwn) : own).map((room) => (
                            <RoomRow key={room.id} room={room}>
                                <OpenButton room={room} />
                            </RoomRow>
                        ))}
                    </RoomRows>
                    {few && (
                        <Button
                            variant="outline"
                            className="justify-self-center"
                            onClick={() => showAll(true)}
                        >
                            {t('allMine', { count: own.length })}
                        </Button>
                    )}
                </Section>
            )}
            <Section title={t('discover')}>
                <ListState query={others}>
                    {({ pages }) => {
                        const rooms = pages.flatMap((page) => page.rooms);
                        if (!rooms.length)
                            return text ? (
                                <p className="text-muted-foreground font-semibold">
                                    {t(own.length ? 'noOther' : 'noMatch')}
                                </p>
                            ) : (
                                <div className="grid justify-items-start gap-4 rounded-3xl border-2 border-dashed p-6">
                                    <p className="text-muted-foreground max-w-prose font-semibold text-pretty">
                                        {t(
                                            mine.data?.length
                                                ? 'onlyMine'
                                                : 'nobody',
                                        )}
                                    </p>
                                    {!mine.data?.length && (
                                        <Button onClick={onCreate}>
                                            <Plus aria-hidden />
                                            {t('createFirst')}
                                        </Button>
                                    )}
                                </div>
                            );
                        return (
                            <>
                                <RoomRows>
                                    {rooms.map((room) => (
                                        <RoomRow key={room.id} room={room}>
                                            {!room.joined && (
                                                <ReportButton room={room} />
                                            )}
                                            <JoinButton room={room} />
                                        </RoomRow>
                                    ))}
                                </RoomRows>
                                {others.hasNextPage && (
                                    <Button
                                        variant="outline"
                                        className="justify-self-center"
                                        disabled={others.isFetchingNextPage}
                                        onClick={() =>
                                            void others.fetchNextPage()
                                        }
                                    >
                                        {t('more')}
                                    </Button>
                                )}
                            </>
                        );
                    }}
                </ListState>
            </Section>
        </>
    );
}

/** The whole row leads into a room the learner is a member of. */
const OpenButton = ({ room }: { room: RoomCard }) => {
    const t = useTranslations('room.list');
    return (
        <Button size="sm" variant="secondary" asChild>
            <Link
                href={`/rooms/${room.id}`}
                aria-label={t('openRoom', { name: room.name })}
                className="after:absolute after:inset-0"
            >
                {t('open')}
            </Link>
        </Button>
    );
};

/** For rooms the learner has not entered. */
function ReportButton({ room }: { room: RoomCard }) {
    const t = useTranslations('room.list');
    const [open, setOpen] = useState(false);
    const id = `report-${room.id}`;
    return (
        <>
            <Button
                id={id}
                size="icon"
                variant="ghost"
                className="text-muted-foreground size-9"
                title={t('report', { name: room.name })}
                aria-label={t('report', { name: room.name })}
                onClick={() => setOpen(true)}
            >
                <Flag aria-hidden />
            </Button>
            {open && (
                <ReportDialog
                    roomId={room.id}
                    target={{ name: room.name }}
                    returnTo={id}
                    onClose={() => setOpen(false)}
                />
            )}
        </>
    );
}

/** Goes in and opens the room. */
export function JoinButton({ room, code }: { room: RoomCard; code?: string }) {
    const t = useTranslations('room.list');
    const router = useRouter();
    const toast = useToast();
    const join = useJoinRoom();
    if (room.joined) return <OpenButton room={room} />;
    return (
        <MorphButton
            size="sm"
            aria-label={t('joinRoom', { name: room.name })}
            phase={join.isPending || join.isSuccess ? 'busy' : 'idle'}
            busyLabel={t('joining')}
            onClick={() =>
                join.mutate(
                    { id: room.id, code },
                    {
                        onSuccess: () => router.push(`/rooms/${room.id}`),
                        onError: toast.error,
                    },
                )
            }
        >
            {t('join')}
        </MorphButton>
    );
}

function InvitedRoom({ room }: { room: RoomCard }) {
    const t = useTranslations('room.list');
    const { session } = useAccount();
    const act = useRoomAction(room.id);
    return (
        <RoomRow room={room}>
            <ReportButton room={room} />
            <Button
                size="sm"
                variant="ghost"
                aria-label={t('declineRoom', { name: room.name })}
                disabled={act.isPending}
                onClick={() =>
                    act.mutate({ type: 'dropInvite', userId: session.id })
                }
            >
                {t('decline')}
            </Button>
            <JoinButton room={room} />
        </RoomRow>
    );
}
