import { Check, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Right, nearly or wrong, in a shape and words and not only in a colour. Read out when it appears. */
export function Verdict({
    right,
    near = false,
    children,
}: {
    /** Undefined before the answer. */
    right?: boolean;
    /** Right, but for a slip. */
    near?: boolean;
    children: ReactNode;
}) {
    const Icon = near ? TriangleAlert : right ? Check : X;
    // Always there, so a screen reader hears the text when it comes.
    return (
        <div role="status" className="empty:hidden">
            {right !== undefined && (
                <div
                    className={cn(
                        'animate-in fade-in flex gap-3 rounded-2xl px-4 py-3 duration-200 motion-reduce:animate-none',
                        near
                            ? 'bg-warning-soft'
                            : right
                              ? 'bg-success-soft'
                              : 'bg-destructive-soft',
                    )}
                >
                    <Icon
                        aria-hidden
                        className={cn(
                            'mt-0.5 size-5 shrink-0',
                            near
                                ? 'text-warning'
                                : right
                                  ? 'text-success'
                                  : 'text-destructive',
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
