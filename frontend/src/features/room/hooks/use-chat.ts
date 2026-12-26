import {
    useInfiniteQuery,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import * as api from '../api/chat';
import { withMessage, type MessagePages } from '../utils/messages';
import { roomKeys } from './keys';
import { useToast } from './use-toast';

export const useMessages = (roomId: string) =>
    useInfiniteQuery({
        queryKey: roomKeys.messages(roomId),
        queryFn: ({ pageParam }) => api.getMessages(roomId, pageParam),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (page) =>
            page.length < api.pageSize ? undefined : page.at(-1)!.id,
    });

export type Outgoing = api.MessageDraft & {
    failed: boolean;
    replyTo: api.Message | null;
};

/** Messages count as sent when Spring has them; until then they wait here. */
export function useSendMessage(roomId: string) {
    const queries = useQueryClient();
    const [outgoing, setOutgoing] = useState<Outgoing[]>([]);
    const drop = (clientId: string) =>
        setOutgoing((all) => all.filter((one) => one.clientId !== clientId));
    const mark = (clientId: string, failed: boolean) =>
        setOutgoing((all) =>
            all.map((one) =>
                one.clientId === clientId ? { ...one, failed } : one,
            ),
        );
    const toast = useToast();
    const { mutate } = useMutation({
        mutationFn: ({ clientId, content, replyToId }: Outgoing) =>
            api.sendMessage(roomId, { clientId, content, replyToId }),
        // Messages go out in the order they were written.
        scope: { id: `chat-${roomId}` },
        networkMode: 'always',
        onSuccess: (message, { clientId }) => {
            queries.setQueryData<MessagePages>(
                roomKeys.messages(roomId),
                (pages) => withMessage(pages, message),
            );
            drop(clientId);
        },
        onError: (error, { clientId }) => {
            mark(clientId, true);
            toast.error(error);
        },
    });
    return {
        outgoing,
        drop,
        send: (content: string, replyTo: api.Message | null) => {
            const message: Outgoing = {
                clientId: crypto.randomUUID(),
                content,
                replyToId: replyTo?.id ?? null,
                replyTo,
                failed: false,
            };
            setOutgoing((all) => [...all, message]);
            mutate(message);
        },
        // The same clientId: if the first one did arrive, Spring answers with it.
        again: (message: Outgoing) => {
            mark(message.clientId, false);
            mutate(message);
        },
    };
}

export function useMessageActions(roomId: string) {
    const queries = useQueryClient();
    const toast = useToast();
    const show = (message: api.Message) =>
        queries.setQueryData<MessagePages>(roomKeys.messages(roomId), (pages) =>
            withMessage(pages, message),
        );
    return {
        edit: useMutation({
            mutationFn: ({ id, content }: { id: string; content: string }) =>
                api.editMessage(roomId, id, content),
            onSuccess: show,
            onError: toast.error,
        }),
        remove: useMutation({
            mutationFn: (message: api.Message) =>
                api.deleteMessage(roomId, message.id),
            onSuccess: (_, message) =>
                show({
                    ...message,
                    content: null,
                    deleted: true,
                    reactions: [],
                }),
            onError: toast.error,
        }),
        react: useMutation({
            mutationFn: ({
                id,
                kind,
            }: {
                id: string;
                kind: api.Reaction | null;
            }) => api.react(roomId, id, kind),
            onSuccess: show,
            onError: toast.error,
        }),
    };
}
