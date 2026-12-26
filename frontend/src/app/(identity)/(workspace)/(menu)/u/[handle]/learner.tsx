'use client';

import { PostsOf } from '@/features/blog/components/posts-of';
import { FriendButtons } from '@/features/community/components/friend-buttons';
import { PublicPage } from '@/features/identity/components/public-page';

/** A learner's page with what the reader can do about knowing them. */
export function Learner({ handle }: { handle: string }) {
    return (
        <PublicPage
            handle={handle}
            friend={({ id }) => <FriendButtons id={id} />}
        >
            {({ id }) => <PostsOf authorId={id} />}
        </PublicPage>
    );
}
