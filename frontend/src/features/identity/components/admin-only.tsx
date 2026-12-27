'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { isAdmin, useAccount } from '@/lib/auth/use-account';
import { Loading } from './session-gate';

/** Pages an administrator still opens: writing and checking content, and their own account. */
const kept = [
    '/admin',
    '/account',
    '/my',
    '/decks/shared',
    '/placement',
    '/speaking/examiners',
    '/u',
];

export const forAdmins = (path: string) =>
    kept.some((page) => path === page || path.startsWith(`${page}/`));

/** Sends an administrator from the learner pages to the pages for managing. */
export function AdminOnly({ children }: { children: ReactNode }) {
    const { session } = useAccount();
    const path = usePathname();
    const router = useRouter();
    const leave = isAdmin(session) && !forAdmins(path);
    useEffect(() => {
        if (leave) router.replace('/admin');
    }, [leave, router]);
    return leave ? <Loading /> : children;
}
