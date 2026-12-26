import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAccount } from '@/lib/auth/use-account';
import { removePerson } from '../api/rooms';
import { useRoomSession } from '../stores/room-session';
import { roomKeys } from './keys';
import { useToast } from './use-toast';

/** Gives up the seat. Looking at another page does not: the learner stays in the room. */
export function useLeaveRoom(id: string) {
    const queries = useQueryClient();
    const router = useRouter();
    const toast = useToast();
    const { session } = useAccount();
    return useMutation({
        mutationFn: () => removePerson(id, session.id),
        onSuccess: () => {
            // Before the page asks for a room it is no longer in.
            useRoomSession.getState().leave();
            router.push('/rooms');
            queries.removeQueries({ queryKey: roomKeys.room(id) });
            void queries.invalidateQueries({ queryKey: roomKeys.lists });
        },
        onError: toast.error,
    });
}
