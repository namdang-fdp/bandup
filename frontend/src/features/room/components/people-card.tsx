import { Crown, MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { LearnerAvatar } from '@/components/learner-avatar';
import { ListState } from '@/components/list-state';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { Room, RoomPerson } from '../api/rooms';
import { usePeople, useRoomAction } from '../hooks/use-rooms';
import { useRoomPreferences } from '../stores/room-preferences';
import { ReportDialog } from './report-dialog';

const activities = [
    'AUTO',
    'STUDYING',
    'VOCABULARY',
    'LISTENING',
    'READING',
    'WRITING',
    'SPEAKING',
    'MOCK_TEST',
    'RESTING',
    'HIDDEN',
] as const;

type Asking = { type: 'handOver' | 'remove' | 'ban'; person: RoomPerson };

const menuId = ({ userId }: RoomPerson) => `person-${userId}`;

/** Who is a member, who is here right now, and what they are doing. */
export function PeopleCard({ room }: { room: Room }) {
    const t = useTranslations('room.people');
    const people = usePeople(room.id);
    const act = useRoomAction(room.id);
    const [asking, ask] = useState<Asking | null>(null);
    const [reporting, report] = useState<RoomPerson | null>(null);
    const present = people.data?.filter(({ present }) => present).length;
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-xl">
                        {t('title', { count: present ?? 0 })}
                    </h2>
                </CardTitle>
            </CardHeader>
            <CardContent>
                <ListState query={people} rows={1}>
                    {(list) => (
                        <ul className="grid gap-3">
                            {list.map((person) => (
                                <Person
                                    key={person.userId}
                                    person={person}
                                    room={room}
                                    refetch={people.refetch}
                                    onAsk={(type) => ask({ type, person })}
                                    onReport={() => report(person)}
                                />
                            ))}
                        </ul>
                    )}
                </ListState>
            </CardContent>
            {reporting && (
                <ReportDialog
                    roomId={room.id}
                    target={{
                        name: reporting.displayName,
                        userId: reporting.userId,
                    }}
                    returnTo={menuId(reporting)}
                    onClose={() => report(null)}
                />
            )}
            {asking && (
                <AlertDialog open onOpenChange={() => ask(null)}>
                    <AlertDialogContent
                        onCloseAutoFocus={() =>
                            document
                                .getElementById(menuId(asking.person))
                                ?.focus()
                        }
                    >
                        <AlertDialogHeader>
                            <AlertDialogTitle className="break-words">
                                {t(`${asking.type}.title`, {
                                    name: asking.person.displayName,
                                })}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t(`${asking.type}.text`)}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    act.mutate({
                                        type: asking.type,
                                        userId: asking.person.userId,
                                    })
                                }
                            >
                                {t(`${asking.type}.yes`)}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </Card>
    );
}

function Person({
    person,
    room,
    refetch,
    onAsk,
    onReport,
}: {
    person: RoomPerson;
    room: Room;
    refetch: () => Promise<{ data?: RoomPerson[] }>;
    onAsk: (type: Asking['type']) => void;
    onReport: () => void;
}) {
    const t = useTranslations('room.people');
    const { userId, displayName: name, present, activity } = person;
    return (
        <li className={cn('flex items-center gap-3', !present && 'opacity-60')}>
            <span className="relative shrink-0">
                <LearnerAvatar
                    id={userId}
                    url={person.avatarUrl}
                    read={() =>
                        refetch().then(
                            ({ data }) =>
                                data?.find((one) => one.userId === userId)
                                    ?.avatarUrl ?? null,
                        )
                    }
                    size={40}
                />
                {present && (
                    <span
                        aria-hidden
                        className="bg-success border-card absolute right-0 bottom-0 size-3 rounded-full border-2"
                    />
                )}
            </span>
            <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-bold">
                    <span className="truncate">
                        {person.me ? t('me', { name }) : name}
                    </span>
                    {person.role === 'HOST' && (
                        <Crown
                            role="img"
                            aria-label={t('host')}
                            className="text-warning size-4 shrink-0"
                        />
                    )}
                </p>
                {person.me ? (
                    <MyActivity />
                ) : (
                    <p className="text-muted-foreground truncate text-sm">
                        {!present
                            ? t('away')
                            : activity
                              ? t(`activity.${activity}`)
                              : t('here')}
                    </p>
                )}
            </div>
            {!person.me && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            id={menuId(person)}
                            size="icon"
                            variant="ghost"
                            aria-label={t('actions', { name })}
                        >
                            <MoreHorizontal aria-hidden />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="end"
                        aria-labelledby={menuId(person)}
                    >
                        {person.handle && (
                            <DropdownMenuItem asChild>
                                <Link href={`/u/${person.handle}`}>
                                    {t('profile')}
                                </Link>
                            </DropdownMenuItem>
                        )}
                        {room.host &&
                            (['handOver', 'remove', 'ban'] as const).map(
                                (type) => (
                                    <DropdownMenuItem
                                        key={type}
                                        onSelect={() => onAsk(type)}
                                    >
                                        {t(`${type}.action`)}
                                    </DropdownMenuItem>
                                ),
                            )}
                        <DropdownMenuItem onSelect={onReport}>
                            {t('report')}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </li>
    );
}

function MyActivity() {
    const t = useTranslations('room.people');
    const { activity, set } = useRoomPreferences();
    return (
        <Select
            value={activity}
            onValueChange={(next) => set({ activity: next as typeof activity })}
        >
            <SelectTrigger
                size="sm"
                aria-label={t('myActivity')}
                className="text-muted-foreground -ml-1 h-7 max-w-full border-0 bg-transparent px-1 text-sm shadow-none"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {activities.map((one) => (
                    <SelectItem key={one} value={one}>
                        {t(`activity.${one}`)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
