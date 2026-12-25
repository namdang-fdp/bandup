'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useAccount } from '@/lib/auth/use-account';
import { useFriend } from '../hooks/use-friends';
import { FriendActions } from './friend-actions';

/** For a learner's public page. Nothing until the relation is known, or when it cannot be. */
export function FriendButtons({ id }: { id: string }) {
    const t = useTranslations('community');
    const { profile } = useAccount();
    const { data: friend, error } = useFriend(id);
    if (!friend || error) return null;
    return (
        <>
            {!profile.visible &&
                ['NONE', 'RECEIVED'].includes(friend.relation) && (
                    <Button asChild>
                        <Link href="/account/settings">
                            {t('hidden.short')}
                        </Link>
                    </Button>
                )}
            <FriendActions friend={friend} withBlock />
        </>
    );
}
