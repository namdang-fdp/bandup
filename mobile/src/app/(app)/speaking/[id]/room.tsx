import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Load } from '~/components/load';
import type { Session } from '~/features/speaking/api';
import { isOpen, useSpeakingSession } from '~/features/speaking/hooks';
import { usePlace } from '~/features/speaking/queue';
import { OpenRoom } from '~/features/speaking/room';
import { WaitingRoom } from '~/features/speaking/waiting-room';

export default function RoomPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const session = useSpeakingSession(id, false);
    return (
        <Load query={session}>
            {(data) => <Place key={id} session={data} />}
        </Load>
    );
}

/** The queue comes first, unless there is a place. */
function Place({ session: latest }: { session: Session }) {
    // What it was when the page opened: the room itself says what happens afterwards.
    const [session] = useState(latest);
    const place = usePlace(session);
    const [visit, setVisit] = useState(0);
    const over = !isOpen(session);
    useEffect(() => {
        if (over)
            router.replace({
                pathname: '/speaking/[id]',
                params: { id: session.id },
            });
    }, [over, session.id]);
    if (over) return null;
    return place.inside ? (
        <OpenRoom
            key={visit}
            session={session}
            onTurnedAway={place.turnAway}
            onComeBack={() => setVisit(visit + 1)}
        />
    ) : (
        <WaitingRoom session={session} place={place} />
    );
}
