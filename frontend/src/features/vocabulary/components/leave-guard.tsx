import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

/**
 * Asks before a link, or closing the tab, throws away what was not saved.
 * shortcut: the Back button of the browser is not stopped, Next.js has no way to. Use one if it gets it.
 */
export function LeaveGuard({
    when,
    title,
    text,
    leave,
    stay,
}: {
    when: boolean;
    title: string;
    text: string;
    leave: string;
    stay: string;
}) {
    const router = useRouter();
    const [target, setTarget] = useState<string | null>(null);
    useEffect(() => {
        if (!when) return;
        const onClose = (event: BeforeUnloadEvent) => event.preventDefault();
        const onClick = (event: MouseEvent) => {
            const link = (event.target as Element).closest?.('a[href]');
            if (
                !(link instanceof HTMLAnchorElement) ||
                link.target ||
                link.origin !== location.origin ||
                event.button ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey
            )
                return;
            event.preventDefault();
            // Before React, or the link would already be opening.
            event.stopPropagation();
            setTarget(link.pathname + link.search);
        };
        window.addEventListener('beforeunload', onClose);
        document.addEventListener('click', onClick, true);
        return () => {
            window.removeEventListener('beforeunload', onClose);
            document.removeEventListener('click', onClick, true);
        };
    }, [when]);
    return (
        <AlertDialog
            open={target !== null}
            onOpenChange={() => setTarget(null)}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{text}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{stay}</AlertDialogCancel>
                    <Button
                        variant="destructive"
                        onClick={() => target && router.push(target)}
                    >
                        {leave}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
