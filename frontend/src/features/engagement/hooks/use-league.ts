import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { getLeague, joinLeague, leaveLeague } from '../api/league';

const leagueKey = ['engagement', 'league'];

/** Read again on every visit: others study too. */
export const useLeague = () =>
    useQuery({ queryKey: leagueKey, queryFn: getLeague, staleTime: 0 });

export function useMembership() {
    const t = useTranslations('league');
    const message = useErrorMessage();
    const queries = useQueryClient();
    return useMutation({
        mutationFn: (join: boolean) => (join ? joinLeague() : leaveLeague()),
        onSuccess: async (league) => {
            // A read that started before this write would bring the old state back.
            await queries.cancelQueries({ queryKey: leagueKey });
            queries.setQueryData(leagueKey, league);
        },
        onError: (error) => gooeyToast.error(t('failed'), message(error)),
    });
}
