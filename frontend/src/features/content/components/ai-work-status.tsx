import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Progress } from '@/components/ui/progress';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';

/** How something AI does in the background is going, and what to do once it has ended. */
export function AiWorkStatus({
    label,
    state,
    headline,
    title,
    text,
    percent,
    progress,
    error,
    className,
    children,
}: {
    label: string;
    state: 'RUNNING' | 'COMPLETED' | 'FAILED';
    headline: string;
    title: string;
    /** Once it has ended. */
    text: string;
    percent: number;
    progress: string;
    /** Of the buttons. */
    error: unknown;
    className?: string;
    /** Buttons for one that has ended. */
    children: ReactNode;
}) {
    const message = useErrorMessage();
    const running = state === 'RUNNING';
    return (
        <section
            aria-label={label}
            className={cn(
                'bg-muted grid min-w-0 gap-3 rounded-2xl p-4 md:p-5',
                state === 'FAILED' && 'bg-warning-soft',
                state === 'COMPLETED' && 'bg-success-soft',
                className,
            )}
        >
            <div role="status" className="grid min-w-0 gap-1">
                <p className="flex items-center gap-2 font-extrabold">
                    {running && (
                        <LoaderCircle
                            aria-hidden
                            className="text-brand-text size-5 shrink-0 animate-spin motion-reduce:animate-none"
                        />
                    )}
                    {headline}
                </p>
                <p className="break-words">{title}</p>
                {!running && <p className="break-words">{text}</p>}
            </div>
            {running ? (
                <div className="grid gap-1.5">
                    <Progress aria-label={label} value={percent} />
                    <p className="text-muted-foreground text-sm font-semibold">
                        {progress}
                    </p>
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">{children}</div>
            )}
            {!!error && <FormError>{message(error)}</FormError>}
        </section>
    );
}
