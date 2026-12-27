'use client';

import type { LucideIcon } from 'lucide-react';
import { motion, useAnimation } from 'motion/react';
import { forwardRef, useImperativeHandle } from 'react';
import { cn } from '@/lib/utils';
import type { UserIcon } from './user';

/** A plain Lucide icon with the interface of the animated ones: it nods when somebody points at it. */
export function lively(Icon: LucideIcon) {
    const Lively: typeof UserIcon = forwardRef(function Lively(
        { size = 28, className, ...props },
        ref,
    ) {
        const controls = useAnimation();
        useImperativeHandle(ref, () => ({
            startAnimation: () =>
                void controls.start({
                    rotate: [0, -12, 9, 0],
                    transition: { duration: 0.5 },
                }),
            stopAnimation: () => void controls.start({ rotate: 0 }),
        }));
        return (
            <div className={cn(className)} {...props}>
                <motion.div animate={controls}>
                    <Icon size={size} />
                </motion.div>
            </div>
        );
    });
    return Lively;
}
