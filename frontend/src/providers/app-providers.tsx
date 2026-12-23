'use client';

import { MotionConfig } from 'motion/react';
import { GooeyToaster } from '@/components/ui/goey-toaster';
import { QueryProvider } from './query-provider';

export function AppProviders({ children }: { children: React.ReactNode }) {
    return (
        <QueryProvider>
            <MotionConfig reducedMotion="user">{children}</MotionConfig>
            <GooeyToaster />
        </QueryProvider>
    );
}
