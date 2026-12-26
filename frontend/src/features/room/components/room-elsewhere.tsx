'use client';

import dynamic from 'next/dynamic';
import { useRoomFeatures } from '@/lib/rooms/use-room-features';

// Most readers have no room, and what draws one is large.
const RoomLive = dynamic(() =>
    import('./room-live').then((module) => module.RoomLive),
);
const RoomDock = dynamic(() =>
    import('./room-dock').then((module) => module.RoomDock),
);

/**
 * The learner's room on pages outside the workspace, such as the blog: its connection, its call and
 * its dock go on there. Needs the account around it.
 */
export function RoomElsewhere() {
    const { rooms } = useRoomFeatures();
    if (!rooms) return null;
    return (
        <>
            <RoomLive>{null}</RoomLive>
            <RoomDock />
        </>
    );
}
