'use client';

// Adapted from Amicro (MIT), https://github.com/Subhan-code/Amicro--Micro-transitions-
import { LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { Button } from './button';

export type MorphPhase = 'idle' | 'busy' | 'done';

/** A button whose label and icon swap in place while its action runs. */
export function MorphButton({
    phase = 'idle',
    children,
    busyLabel,
    onClick,
    ...props
}: Omit<React.ComponentProps<typeof Button>, 'asChild'> & {
    phase?: MorphPhase;
    children: ReactNode;
    busyLabel: ReactNode;
}) {
    const still = useReducedMotion();
    const busy = phase === 'busy';
    return (
        <Button
            aria-busy={busy}
            onClick={busy ? (e) => e.preventDefault() : onClick}
            {...props}
        >
            <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                    key={String(busy)}
                    className="inline-flex items-center gap-2"
                    initial={still ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                        still
                            ? { opacity: 0, transition: { duration: 0 } }
                            : { opacity: 0, y: -12 }
                    }
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                >
                    {busy && (
                        <LoaderCircle
                            aria-hidden
                            className="size-5 animate-spin"
                        />
                    )}
                    {busy ? busyLabel : children}
                </motion.span>
            </AnimatePresence>
        </Button>
    );
}
