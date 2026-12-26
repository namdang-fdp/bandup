'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { useRoomByCode } from '../hooks/use-rooms';
import { toCode } from '../utils/messages';
import { RoomGate } from './room-gate';
import { JoinButton, RoomTile } from './rooms-page';

/** Where a shared link leads: the room from outside, and its door. */
export const JoinPage = ({ code }: { code: string }) => (
    <RoomGate>
        <Door code={toCode(code)} />
    </RoomGate>
);

function Door({ code }: { code: string }) {
    const t = useTranslations('room.list');
    const { data: room, error } = useRoomByCode(code);
    if (error)
        return (
            <StatusScreen
                embedded
                mood="wow"
                title={t('wrongCode')}
                text={t('wrongCodeText')}
            >
                <Button asChild>
                    <Link href="/rooms">{t('title')}</Link>
                </Button>
            </StatusScreen>
        );
    return (
        <Workspace
            title={t('doorTitle')}
            description={t('doorText')}
            back={{ href: '/rooms', text: t('title') }}
        >
            {room ? (
                <ul className="grid max-w-md">
                    <RoomTile room={room}>
                        <JoinButton room={room} code={code} />
                    </RoomTile>
                </ul>
            ) : (
                <Skeleton aria-busy className="h-48 max-w-md rounded-3xl" />
            )}
        </Workspace>
    );
}
