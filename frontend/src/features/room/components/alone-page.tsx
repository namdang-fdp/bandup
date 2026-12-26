'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { ListState } from '@/components/list-state';
import { Workspace } from '@/components/workspace';
import { useStudy } from '../hooks/use-timer';
import { useRoomSession } from '../stores/room-session';
import { ClockCard } from './clock-card';
import { RoomGate } from './room-gate';
import { SpaceCard } from './space-card';
import { TasksCard } from './tasks-card';

/** The same clock, tasks and sounds without a room. */
export const AlonePage = () => (
    <RoomGate>
        <Alone />
    </RoomGate>
);

function Alone() {
    const t = useTranslations('room.alone');
    const study = useStudy();
    const setAlone = useRoomSession((session) => session.setAlone);
    const running = study.data && study.data.timer.status !== 'IDLE';
    // Started on another device or before a reload.
    useEffect(() => {
        if (running !== undefined) setAlone(running);
    }, [running, setAlone]);
    return (
        <Workspace
            wide
            title={t('title')}
            description={t('text')}
            back={{ href: '/rooms', text: t('back') }}
        >
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(20rem,1fr)]">
                <ListState query={study} rows={1}>
                    {({ timer }) => <ClockCard roomId={null} timer={timer} />}
                </ListState>
                <div className="grid min-w-0 gap-6">
                    <TasksCard roomId={null} />
                    <SpaceCard />
                </div>
            </div>
        </Workspace>
    );
}
