import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Right or wrong, in a shape and words and not only in a colour. Read out when it appears. */
export function Verdict({
    right,
    children,
}: {
    /** Undefined before the answer. */
    right?: boolean;
    children: ReactNode;
}) {
    const Icon = right ? Check : X;
    // Always there, so a screen reader hears the text when it comes.
    return (
        <div role="status" className="empty:hidden">
            {right !== undefined && (
                <div
                    className={cn(
                        'animate-in fade-in flex gap-3 rounded-2xl px-4 py-3 duration-200 motion-reduce:animate-none',
                        right ? 'bg-success-soft' : 'bg-destructive-soft',
                    )}
                >
                    <Icon
                        aria-hidden
                        className={cn(
                            'mt-0.5 size-5 shrink-0',
                            right ? 'text-success' : 'text-destructive',
                        )}
                    />
                    <div className="grid min-w-0 gap-1 break-words">
                        {children}
                    </div>
                </div>
            )}
        </div>
    );
}
