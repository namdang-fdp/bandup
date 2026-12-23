'use client';

import { MotionConfig } from 'motion/react';
import { ThemeProvider } from 'next-themes';
import { GooeyToaster } from '@/components/ui/goey-toaster';
import { QueryProvider } from './query-provider';

export function AppProviders({ children }: { children: React.ReactNode }) {
    return (
        <ThemeProvider
            attribute="class"
            defaultTheme="light"
            enableSystem
            disableTransitionOnChange
        >
            <QueryProvider>
                <MotionConfig reducedMotion="user">{children}</MotionConfig>
                <GooeyToaster />
            </QueryProvider>
        </ThemeProvider>
    );
}
