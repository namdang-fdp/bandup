'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { Bu } from '@/components/bu';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

const count = 5;
/** The id of the question, for a group of answers below it. */
export const welcomeTitle = 'welcome-title';

/** One question of the first visit. No menu, nothing else to look at. */
export function WelcomeScreen({
    step,
    line,
    title,
    onBack,
    onSkip,
    children,
}: {
    /** From 1 to 5. */
    step: number;
    /** What Bu says above the question. */
    line: string;
    title: string;
    onBack?: () => void;
    onSkip?: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('welcome');
    const heading = useRef<HTMLHeadingElement>(null);
    // The button that led here is gone, and a screen reader has to hear the next question.
    useEffect(() => {
        window.scrollTo(0, 0);
        heading.current?.focus();
    }, [step]);
    return (
        <main className="mx-auto flex min-h-svh w-full max-w-xl flex-col gap-6 px-5 pt-4 pb-8 sm:pt-8">
            <div className="flex h-11 items-center gap-3">
                {onBack && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="text-brand-text -ml-2"
                        aria-label={t('back')}
                        onClick={onBack}
                    >
                        <ArrowLeft className="size-5" />
                    </Button>
                )}
                <Progress
                    value={(step / count) * 100}
                    aria-label={t('progress', { step, count })}
                    className="bg-brand h-2.5 flex-1"
                />
                {onSkip && (
                    <Button variant="ghost" className="-mr-3" onClick={onSkip}>
                        {t('skip')}
                    </Button>
                )}
            </div>
            <div
                key={step}
                className="flex flex-1 flex-col gap-6 sm:justify-center sm:pb-16"
            >
                <div className="enter flex items-end gap-3">
                    <Bu className="size-20 shrink-0 sm:size-28" />
                    <p className="bg-card mb-6 rounded-2xl rounded-bl-sm border-2 px-4 py-2 font-semibold text-pretty">
                        {line}
                    </p>
                </div>
                <h1
                    ref={heading}
                    id={welcomeTitle}
                    tabIndex={-1}
                    className="enter text-3xl text-balance outline-none [--i:1] sm:text-4xl"
                >
                    {title}
                </h1>
                <div className="enter flex flex-1 flex-col gap-6 [--i:2] sm:flex-none">
                    {children}
                </div>
            </div>
        </main>
    );
}
