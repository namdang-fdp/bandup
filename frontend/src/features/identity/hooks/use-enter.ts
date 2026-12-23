import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

/** Goes to a page that needs the session that was just created. */
export function useEnter() {
    const queries = useQueryClient();
    const router = useRouter();
    return (path: string) => {
        queries.clear(); // It may still say "guest".
        router.replace(path);
        router.refresh();
    };
}
