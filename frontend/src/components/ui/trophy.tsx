'use client';

import type { Transition, Variants } from 'motion/react';
import { motion, useAnimation } from 'motion/react';
import type { HTMLAttributes } from 'react';
import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';

import { cn } from '@/lib/utils';

export interface TrophyIconHandle {
    startAnimation: () => void;
    stopAnimation: () => void;
}

interface TrophyIconProps extends HTMLAttributes<HTMLDivElement> {
    size?: number;
}

const DEFAULT_TRANSITION: Transition = {
    duration: 0.6,
    opacity: { duration: 0.2 },
};

const PATH_VARIANTS: Variants = {
    normal: {
        pathLength: 1,
        opacity: 1,
    },
    animate: {
        opacity: [0, 1],
        pathLength: [0, 1],
    },
};

const TrophyIcon = forwardRef<TrophyIconHandle, TrophyIconProps>(
    ({ onMouseEnter, onMouseLeave, className, size = 28, ...props }, ref) => {
        const controls = useAnimation();
        const isControlledRef = useRef(false);

        useImperativeHandle(ref, () => {
            isControlledRef.current = true;

            return {
                startAnimation: () => controls.start('animate'),
                stopAnimation: () => controls.start('normal'),
            };
        });

        const handleMouseEnter = useCallback(
            (e: React.MouseEvent<HTMLDivElement>) => {
                if (isControlledRef.current) {
                    onMouseEnter?.(e);
                } else {
                    controls.start('animate');
                }
            },
            [controls, onMouseEnter],
        );

        const handleMouseLeave = useCallback(
            (e: React.MouseEvent<HTMLDivElement>) => {
                if (isControlledRef.current) {
                    onMouseLeave?.(e);
                } else {
                    controls.start('normal');
                }
            },
            [controls, onMouseLeave],
        );
        return (
            <div
                className={cn(className)}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                {...props}
            >
                <svg
                    fill="none"
                    height={size}
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    width={size}
                    xmlns="http://www.w3.org/2000/svg"
                >
                    <path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1zM10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978M4 22h16" />
                    <motion.path
                        animate={controls}
                        d="M6 9H4.5a1 1 0 0 1 0-5H6M18 9h1.5a1 1 0 0 0 0-5H18"
                        transition={DEFAULT_TRANSITION}
                        variants={PATH_VARIANTS}
                    />
                </svg>
            </div>
        );
    },
);

TrophyIcon.displayName = 'TrophyIcon';

export { TrophyIcon };
