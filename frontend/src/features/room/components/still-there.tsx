import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { studyKeys } from '../hooks/keys';
import { useStudy } from '../hooks/use-timer';
import { useLive } from '../stores/room-session';

const warning = 5 * 60_000;

/** Asks before a session without any sign of the learner ends. */
export function StillThere() {
    const t = useTranslations('room.stillThere');
    const queries = useQueryClient();
    const { data: study } = useStudy();
    const [asking, ask] = useState(false);
    const idleAt = study?.session?.focusing ? study.session.idleAt : null;
    useEffect(() => {
        if (!idleAt) return;
        const { offset } = useLive.getState();
        const wait = Date.parse(idleAt) - warning - (Date.now() + offset);
        const timer = setTimeout(
            async () => {
                // Every touch moves the end, and only the server knows it.
                await queries.refetchQueries({ queryKey: studyKeys.now });
                const now = queries.getQueryData<typeof study>(studyKeys.now);
                const end = now?.session?.idleAt;
                if (end && Date.parse(end) - Date.parse(now.now) <= warning)
                    ask(true);
            },
            Math.max(0, wait),
        );
        return () => clearTimeout(timer);
    }, [idleAt, queries]);
    return (
        <AlertDialog open={asking} onOpenChange={ask}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('title')}</AlertDialogTitle>
                    <AlertDialogDescription>{t('text')}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogAction
                        onClick={() => {
                            useLive
                                .getState()
                                .send({ type: 'beat', active: true });
                            // The next warning counts from here.
                            setTimeout(
                                () =>
                                    void queries.invalidateQueries({
                                        queryKey: studyKeys.now,
                                    }),
                                1_000,
                            );
                        }}
                    >
                        {t('yes')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
