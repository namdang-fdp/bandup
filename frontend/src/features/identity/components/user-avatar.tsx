import { LearnerAvatar, type Face } from '@/components/learner-avatar';
import { useAccount } from '@/lib/auth/use-account';
import { useReadProfile } from '../hooks/use-identity';

/** The learner's own picture, or the drawn face without one. */
export function UserAvatar(face: Face) {
    const { session, profile } = useAccount();
    const read = useReadProfile();
    return (
        <LearnerAvatar
            id={session.id}
            url={profile.avatarUrl}
            read={() => read().then((next) => next.avatarUrl)}
            {...face}
        />
    );
}
