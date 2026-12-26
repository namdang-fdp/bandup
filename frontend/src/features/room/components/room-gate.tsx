import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useRoomFeatures } from '@/lib/rooms/use-room-features';

/** While rooms are switched off, their pages do not exist. */
export function RoomGate({
    wait,
    children,
}: {
    /** What a page of its own shows until it is known. */
    wait?: ReactNode;
    children: ReactNode;
}) {
    const { rooms, pending } = useRoomFeatures();
    if (pending)
        return (
            wait ?? (
                <div aria-busy className="p-8">
                    <Skeleton className="h-64 rounded-3xl" />
                </div>
            )
        );
    if (!rooms) notFound();
    return children;
}
