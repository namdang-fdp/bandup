import { useTranslations } from 'next-intl';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useModeration, type Moderation } from '../hooks/use-admin-rooms';

/** Asks first. */
export function Confirmed({
    title,
    text,
    action,
    children,
}: {
    title: string;
    text: string;
    action: Moderation;
    /** What the button says, here and in the question. */
    children: string;
}) {
    const t = useTranslations('room.admin');
    const act = useModeration();
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${children}: ${title}`}
                    disabled={act.isPending}
                >
                    {children}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="break-words">
                        {title}
                    </AlertDialogTitle>
                    <AlertDialogDescription>{text}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                    <AlertDialogAction onClick={() => act.mutate(action)}>
                        {children}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
