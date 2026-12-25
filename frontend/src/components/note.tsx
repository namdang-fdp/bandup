import { CircleAlert, Info, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

const tones = {
    info: { icon: Info, className: 'bg-info-soft [&>svg]:text-info' },
    warning: {
        icon: CircleAlert,
        className: 'bg-warning-soft [&>svg]:text-warning',
    },
    offline: {
        icon: WifiOff,
        className: 'bg-warning-soft [&>svg]:text-warning',
    },
    quiet: { icon: Info, className: 'bg-muted' },
};

export function Note({
    tone = 'info',
    title,
    children,
}: {
    tone?: keyof typeof tones;
    title: string;
    children: ReactNode;
}) {
    const { icon: Icon, className } = tones[tone];
    return (
        <Alert
            // What just changed is for a status region of the page to say.
            role="note"
            className={cn('border-transparent [&>svg]:size-5', className)}
        >
            <Icon aria-hidden="true" />
            <AlertTitle className="line-clamp-none pl-1 font-extrabold tracking-normal">
                {title}
            </AlertTitle>
            <AlertDescription className="text-foreground pl-1">
                {children}
            </AlertDescription>
        </Alert>
    );
}
