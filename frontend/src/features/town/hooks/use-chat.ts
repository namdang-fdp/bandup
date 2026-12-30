import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { Message } from '@/features/room/api/chat';
import { roomKeys } from '@/features/room/hooks/keys';
import {
    useMessageActions,
    useMessages,
    useSendMessage,
} from '@/features/room/hooks/use-chat';
import { withMessage, type MessagePages } from '@/features/room/utils/messages';
import { live } from '@/lib/live/live';

/** What the alley says to each other: the chat of a room, listened to on the alley's topic. */
export function useChat(alleyId: string) {
    const queries = useQueryClient();
    useEffect(() => {
        const queryKey = roomKeys.messages(alleyId);
        return live.listen(({ type, topic, data }) => {
            if (topic !== `alley:${alleyId}`) return;
            // Whatever was said while the line was down.
            if (type === 'joined') void queries.invalidateQueries({ queryKey });
            if (type === 'message')
                queries.setQueryData<MessagePages>(queryKey, (pages) =>
                    withMessage(pages, data as Message),
                );
        });
    }, [alleyId, queries]);
    const query = useMessages(alleyId);
    const sending = useSendMessage(alleyId);
    const { remove } = useMessageActions(alleyId);
    const messages = (query.data?.pages.flat() ?? [])
        .filter(({ content }) => content)
        .reverse();
    return {
        messages,
        sending,
        remove: remove.mutate,
        older: query.hasNextPage ? () => void query.fetchNextPage() : undefined,
    };
}

export type ChatView = ReturnType<typeof useChat>;
