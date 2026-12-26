'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { ErrorScreen } from '@/components/error-screen';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useStudy } from '../hooks/use-timer';
import { useRoomSession } from '../stores/room-session';
import { RoomGate } from './room-gate';
import { spaceTool, StudyScreen, StudyWait, tasksTool } from './study-screen';

/** The same clock, tasks and sounds without a room. */
export const AlonePage = () => (
    <RoomGate wait={<StudyWait />}>
        <Alone />
    </RoomGate>
);

function Alone() {
    const t = useTranslations('room');
    const message = useErrorMessage();
    const { data: study, error } = useStudy();
    const setAlone = useRoomSession((session) => session.setAlone);
    const running = study && study.timer.status !== 'IDLE';
    // Started on another device or before a reload.
    useEffect(() => {
        if (running !== undefined) setAlone(running);
    }, [running, setAlone]);
    if (error && !study)
        return <ErrorScreen text={message(error)} home="/rooms" />;
    return (
        <StudyScreen
            title={t('alone.title')}
            back={t('alone.back')}
            roomId={null}
            timer={study?.timer}
            tools={[
                spaceTool(t('space.title')),
                tasksTool(t('tasks.title'), null),
            ]}
        />
    );
}
