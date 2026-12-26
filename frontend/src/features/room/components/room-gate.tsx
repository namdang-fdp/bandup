import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useRoomFeatures } from '@/lib/rooms/use-room-features';

/** While rooms are switched off, their pages do not exist. */
export function RoomGate({ children }: { children: ReactNode }) {
    const { rooms, pending } = useRoomFeatures();
    if (pending)
        return (
            <div aria-busy className="p-8">
                <Skeleton className="h-64 rounded-3xl" />
            </div>
        );
    if (!rooms) notFound();
    return children;
}
