import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useOpenAccount } from '@/lib/auth/use-account';
import { rememberPlace } from '@/lib/auth/return-to';
import type { Reaction } from '../api/feedback';
import { useChangeForMe, usePostForMe } from './use-feedback';
import { useToast } from './use-toast';

/** Sends a visitor to sign in, and back to this page afterwards. */
export function useSignInFirst() {
    const router = useRouter();
    return (hash?: string) => {
        rememberPlace(hash);
        router.push('/auth/login');
    };
}

/** What the reader did with an article, and doing it. */
export function usePostActions(postId: string) {
    const toast = useToast();
    const account = useOpenAccount();
    const signIn = useSignInFirst();
    const me = usePostForMe(postId).data;
    const change = useChangeForMe(postId);
    // The page counted with the reaction the reader had when it was made.
    const [first, keep] = useState<Reaction | null>();
    if (me && first === undefined) keep(me.reaction);
    return {
        me,
        account,
        /** The number of the page with what the reader did since. */
        countOf: (type: Reaction, count: number) =>
            me
                ? count - Number(first === type) + Number(me.reaction === type)
                : count,
        act(input: Parameters<typeof change.mutate>[0]) {
            if (account === null) return signIn();
            if (me) change.mutate(input, { onError: toast.error });
        },
    };
}
