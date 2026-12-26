import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccount } from '@/lib/auth/use-account';
import * as pictures from '../live/own-pictures';
import { firstScene } from '../scene-collection';
import { useRoomPreferences, type Scene } from '../stores/room-preferences';
import { useToast } from './use-toast';

export const mostPictures = 12;

const local = { networkMode: 'always' } as const;

/** Pictures the learner put here from their own device. */
export function useOwnPictures() {
    const { session } = useAccount();
    const queries = useQueryClient();
    const toast = useToast();
    const queryKey = ['study-room-pictures', session.id];
    const { data } = useQuery({
        ...local,
        queryKey,
        queryFn: () => pictures.listPictures(session.id),
        staleTime: Infinity,
        gcTime: Infinity,
        retry: false,
    });
    const reload = () => queries.invalidateQueries({ queryKey });
    const add = useMutation({
        ...local,
        mutationFn: (file: File) => pictures.addPicture(session.id, file),
        onSuccess: async ({ id }) => {
            await reload();
            useRoomPreferences.getState().set({ scene: `own:${id}` });
        },
        onError: () => toast.tell('noPicture'),
    });
    const remove = useMutation({
        ...local,
        mutationFn: pictures.removePicture,
        onMutate: (id) => {
            const own: Scene = `own:${id}`;
            const { scene, set } = useRoomPreferences.getState();
            if (scene === own) set({ scene: firstScene });
        },
        onSettled: reload,
    });
    return { own: data, add, remove };
}
