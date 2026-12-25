import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    changeFriend,
    getFriend,
    getFriends,
    searchLearners,
} from '../api/friends';

const friendsKey = ['friends'];

export const useFriends = () =>
    useQuery({ queryKey: [...friendsKey, 'list'], queryFn: getFriends });

/** Asks nothing until there are three characters, the least Spring accepts. */
export const useLearnerSearch = (text: string) =>
    useQuery({
        queryKey: [...friendsKey, 'search', text],
        queryFn: () => searchLearners(text),
        enabled: text.length >= 3,
        placeholderData: keepPreviousData,
    });

export const useFriend = (id: string) =>
    useQuery({
        queryKey: [...friendsKey, 'one', id],
        queryFn: () => getFriend(id),
    });

/** Busy until the screen shows the new relation. */
export function useChangeFriend() {
    const t = useTranslations('community');
    const message = useErrorMessage();
    const queries = useQueryClient();
    return useMutation({
        mutationFn: changeFriend,
        onError: (error) =>
            gooeyToast.error(
                t('failed'),
                error instanceof ApiError && error.status === 404
                    ? t('gone')
                    : message(error),
            ),
        // After a failure too: the other learner may just have changed something.
        onSettled: () => queries.invalidateQueries({ queryKey: friendsKey }),
    });
}
