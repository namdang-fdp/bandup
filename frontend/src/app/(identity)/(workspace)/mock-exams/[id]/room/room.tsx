'use client';

import { RoomDoor } from '@/features/practice/components/mock-exam/room-door';
import { Room } from '@/features/speaking/components/room';

/** The speaking room of a mock exam. Afterwards the exam goes on, not the page of the session. */
export function ExamRoom({ id }: { id: string }) {
    return (
        <RoomDoor id={id}>
            {(sessionId, next) => <Room id={sessionId} next={next} />}
        </RoomDoor>
    );
}
