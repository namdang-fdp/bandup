import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useToast } from '@/features/room/hooks/use-toast';
import { live } from '@/lib/live/live';
import { chooseNameOnly, getPeople } from '../live/api';

const key = (alleyId: string) => ['alley', alleyId, 'people'];

/** Who is in the alley, for the signs over their heads. */
export function usePeople(alleyId: string) {
    const queries = useQueryClient();
    useEffect(
        () =>
            live.listen(({ topic, type, part }) => {
                if (topic !== `alley:${alleyId}`) return;
                if (
                    type === 'joined' ||
                    (type === 'changed' && part === 'PEOPLE')
                )
                    void queries.invalidateQueries({ queryKey: key(alleyId) });
            }),
        [alleyId, queries],
    );
    return useQuery({
        queryKey: key(alleyId),
        queryFn: () => getPeople(alleyId),
    });
}

export function useNameOnly(alleyId: string) {
    const queries = useQueryClient();
    const toast = useToast();
    return useMutation({
        mutationFn: chooseNameOnly,
        onError: toast.error,
        onSettled: () => queries.invalidateQueries({ queryKey: key(alleyId) }),
    });
}

/** Asks again after something changed between you and one of them. */
export function useRefreshPeople(alleyId: string) {
    const queries = useQueryClient();
    return () => queries.invalidateQueries({ queryKey: key(alleyId) });
}
