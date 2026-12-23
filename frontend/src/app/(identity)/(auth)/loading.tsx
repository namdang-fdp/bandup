import { Skeleton } from '@/components/ui/skeleton';

/** Waits 250ms before it shows, so a quick page does not flash. */
export default function Loading() {
    return (
        <div aria-busy className="enter grid gap-6 [--i:5]">
            <Skeleton className="mx-auto h-11 w-52 rounded-full" />
            <Skeleton className="h-12 rounded-full" />
            <Skeleton className="h-12 rounded-2xl" />
            <Skeleton className="h-12 rounded-2xl" />
            <Skeleton className="h-13 rounded-full" />
        </div>
    );
}
