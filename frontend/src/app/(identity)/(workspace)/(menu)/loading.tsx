import { Skeleton } from '@/components/ui/skeleton';

/** Lets the address, and the sidebar with it, change on click instead of after the server answers. */
export default function Loading() {
    return (
        <div
            aria-busy
            className="mx-auto grid w-full max-w-5xl content-start gap-6 px-4 py-6 md:px-8 md:py-8"
        >
            <Skeleton className="h-11 w-48 rounded-full" />
            <Skeleton className="h-36 rounded-3xl" />
            <Skeleton className="h-64 rounded-3xl" />
        </div>
    );
}
