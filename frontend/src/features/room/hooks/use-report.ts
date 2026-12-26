import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendReport, type Report } from '../api/reports';
import { withoutMessage, type MessagePages } from '../utils/messages';
import { roomKeys } from './keys';
import { useToast } from './use-toast';

/** Sends a report. What it is about disappears for the reporter at once. */
export function useReport(roomId: string) {
    const queries = useQueryClient();
    const toast = useToast();
    return useMutation({
        mutationFn: (report: Report) => sendReport(roomId, report),
        onSuccess: (_, { messageId }) => {
            toast.success('reported');
            if (messageId) {
                const queryKey = roomKeys.messages(roomId);
                queries.setQueryData<MessagePages>(queryKey, (pages) =>
                    withoutMessage(pages, messageId),
                );
                // A shorter page would look like the beginning of the chat.
                void queries.invalidateQueries({ queryKey });
            }
            void queries.invalidateQueries({
                queryKey: roomKeys.call(roomId),
            });
            void queries.invalidateQueries({ queryKey: roomKeys.lists });
        },
    });
}
