import { useFrame } from '@react-three/fiber';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useChangeFriend } from '@/features/community/hooks/use-friends';
import { ReportDialog } from '@/features/room/components/report-dialog';
import { useCallAction } from '@/features/room/hooks/use-call';
import { planNames } from '@/lib/billing/plan-names';
import type { TownState } from '../engine/town';
import { usePeople, useRefreshPeople } from '../hooks/use-people';
import type { AlleyPerson } from '../live/api';
import type { Crowd } from '../live/crowd';
import { ME, placePins, type Pins } from '../live/pins';
import type { Saying, Sayings } from '../live/sayings';
import { Bubble } from './bubble';
import { plate } from './plate';
import { Wave } from './voice';

type TagPinsProps = { town: TownState; crowd: Crowd; pins: Pins };

/** Stands in the canvas, after the camera has moved, and moves the signs that are outside it. */
export function TagPins({ town, crowd, pins }: TagPinsProps) {
    useFrame(({ camera, size }) => placePins(pins, crowd, town, camera, size));
    return null;
}

/** Each plan has its border, and its name on the sign. */
const borders: Record<string, string> = {
    PRO_LITE: 'border-[#3f8f95]',
    PRO: 'border-[#ba4374]',
    PRO_MAX: 'border-[#c98a12]',
    PRO_LIFETIME: 'border-[#4f7fc4]',
};

const menuId = (userId: string) => `sign-${userId}`;

type TagsProps = {
    alleyId: string;
    /** Whose words show over your own head. */
    me?: string;
    ids: readonly string[];
    pins: Pins;
    sayings: Sayings;
    /** Who talks right now. */
    speaking?: readonly string[];
};

/** A sign over everybody's head. Pressing it says what you can do about them. */
export function Tags({
    alleyId,
    me,
    ids,
    pins,
    sayings,
    speaking = [],
}: TagsProps) {
    const said = useSyncExternalStore(
        sayings.subscribe,
        sayings.all,
        sayings.all,
    );
    const mine = me && said.get(me);
    const { data = [] } = usePeople(alleyId);
    const [asking, ask] = useState<{
        type: 'block' | 'report';
        person: AlleyPerson;
    }>();
    const close = () => ask(undefined);
    return (
        <div className="pointer-events-none absolute inset-0 isolate overflow-hidden">
            {data
                .filter(({ me, userId }) => !me && ids.includes(userId))
                .map((person) => (
                    <Pin
                        key={person.userId}
                        id={person.userId}
                        pins={pins}
                        said={said.get(person.userId)}
                    >
                        <Tag
                            alleyId={alleyId}
                            person={person}
                            speaks={speaking.includes(person.userId)}
                            onAsk={(type) => ask({ type, person })}
                        />
                    </Pin>
                ))}
            {mine && <Pin id={ME} pins={pins} said={mine} />}
            {asking?.type === 'report' && (
                <ReportDialog
                    roomId={alleyId}
                    target={{
                        name: asking.person.displayName,
                        userId: asking.person.userId,
                    }}
                    returnTo={menuId(asking.person.userId)}
                    onClose={close}
                />
            )}
            {asking?.type === 'block' && (
                <BlockDialog
                    alleyId={alleyId}
                    person={asking.person}
                    onClose={close}
                />
            )}
        </div>
    );
}

type PinProps = {
    id: string;
    pins: Pins;
    said?: Saying;
    children?: ReactNode;
};

/** Something over a head, words above it. */
const Pin = ({ id, pins, said, children }: PinProps) => (
    <div
        ref={(element) => {
            if (!element) return;
            pins.set(id, element);
            return () => void pins.delete(id);
        }}
        className="group absolute top-0 left-0 flex flex-col items-center gap-1.5 will-change-transform"
        // Out of sight until the first frame puts it somewhere.
        style={{ visibility: 'hidden' }}
    >
        {said && <Bubble said={said} />}
        {children}
    </div>
);

type TagProps = {
    alleyId: string;
    person: AlleyPerson;
    onAsk: (type: 'block' | 'report') => void;
};

function Tag({
    alleyId,
    person,
    speaks,
    onAsk,
}: TagProps & { speaks: boolean }) {
    const t = useTranslations('town.sign');
    const { displayName: name, streak, division, planCode } = person;
    const plan = planCode && planNames[planCode];
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                id={menuId(person.userId)}
                aria-label={t('actions', { name })}
                className={`${plate} pointer-events-auto flex max-w-60 cursor-pointer items-baseline gap-2 bg-[#fff4e6] px-2.5 pt-1.5 pb-1 text-[15px] outline-offset-2 outline-[#ba4374] focus-visible:outline-3 ${plan ? `border-3 ${borders[planCode]}` : ''}`}
            >
                {speaks && <Wave label={t('speaks')} />}
                <span className="truncate leading-normal">{name}</span>
                <span className="flex shrink-0 gap-2 text-[13px] font-semibold group-data-far:hidden">
                    {!!streak && (
                        <span title={t('streak', { count: streak })}>
                            🔥{streak}
                        </span>
                    )}
                    {division && (
                        <span>{t(`division.${division as 'BRONZE'}`)}</span>
                    )}
                    {plan && <span>{plan}</span>}
                </span>
            </DropdownMenuTrigger>
            <PersonMenu alleyId={alleyId} person={person} onAsk={onAsk} />
        </DropdownMenu>
    );
}

/** What you can do about somebody in the alley. */
export function PersonMenu({ alleyId, person, onAsk }: TagProps) {
    const t = useTranslations('town.sign');
    const { userId, handle, friend, nameOnly, muted } = person;
    const befriend = useChangeFriend();
    const act = useCallAction(alleyId);
    const refresh = useRefreshPeople(alleyId);
    return (
        <DropdownMenuContent aria-labelledby={menuId(userId)}>
            {handle && (
                <DropdownMenuItem asChild>
                    {/* Another tab, or looking would mean leaving. */}
                    <Link href={`/u/${handle}`} target="_blank">
                        {t('page')}
                    </Link>
                </DropdownMenuItem>
            )}
            {!friend && !nameOnly && (
                <DropdownMenuItem
                    onSelect={() =>
                        befriend.mutate({ id: userId, action: 'request' })
                    }
                >
                    {t('befriend')}
                </DropdownMenuItem>
            )}
            <DropdownMenuItem
                onSelect={() =>
                    act.mutate(
                        { type: muted ? 'show' : 'hide', userId },
                        { onSettled: refresh },
                    )
                }
            >
                {t(muted ? 'unmute' : 'mute')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAsk('block')}>
                {t('block.action')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAsk('report')}>
                {t('report')}
            </DropdownMenuItem>
        </DropdownMenuContent>
    );
}

type BlockDialogProps = {
    alleyId: string;
    person: AlleyPerson;
    onClose: () => void;
};

export function BlockDialog({ alleyId, person, onClose }: BlockDialogProps) {
    const t = useTranslations('town.sign.block');
    const act = useCallAction(alleyId);
    const refresh = useRefreshPeople(alleyId);
    return (
        <AlertDialog open onOpenChange={onClose}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="break-words">
                        {t('title', { name: person.displayName })}
                    </AlertDialogTitle>
                    <AlertDialogDescription>{t('text')}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={() =>
                            act.mutate(
                                { type: 'block', userId: person.userId },
                                { onSettled: refresh },
                            )
                        }
                    >
                        {t('action')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
