'use client';

import { CircleHelp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { useMark, type OnboardingMark } from '@/lib/auth/profile';
import { useAccount } from '@/lib/auth/use-account';
import { useFeatures, type Feature } from '@/lib/control/use-pulse';

const IntroDialog = dynamic(
    () => import('./intro-dialog').then((module) => module.IntroDialog),
    { ssr: false },
);

export type IntroName = Exclude<OnboardingMark, 'GOAL' | 'HABIT' | 'START'>;

/** A page that is closed to someone has nothing to introduce. */
const needs: Partial<Record<IntroName, Feature>> = {
    MOCK_EXAM: 'MOCK_EXAM',
    SPEAKING: 'SPEAKING_ROOM',
    IDEAS: 'IDEA_FEEDBACK',
    ROOMS: 'ROOMS',
};

/** Shows once by itself what a feature gives, and again from its button. */
export function Intro({ name }: { name: IntroName }) {
    const t = useTranslations('intro');
    const { onboarding } = useAccount().profile;
    // An older backend does not say, and then nothing opens by itself.
    const seen = !onboarding || onboarding.includes(name);
    const features = useFeatures();
    const need = needs[name];
    const usable = !!features && (!need || features.includes(need));
    const mark = useMark();
    const button = useRef<HTMLButtonElement>(null);
    /** Counts the times it was opened, so that each begins with the first picture. */
    const [round, setRound] = useState(0);
    const [open, setOpen] = useState(false);
    if (usable && !seen && !round) {
        setRound(1);
        setOpen(true);
    }
    const marked = useRef(false);
    useEffect(() => {
        if (!open || seen || marked.current) return;
        marked.current = true;
        mark(name);
    }, [open, seen, mark, name]);
    if (!usable) return null;
    return (
        <>
            <button
                ref={button}
                type="button"
                aria-label={t('show')}
                title={t('show')}
                aria-haspopup="dialog"
                className="text-muted-foreground hover:text-brand-text focus-visible:ring-ring/50 relative -top-1 ml-2 inline-grid size-7 place-items-center rounded-full align-middle transition-colors outline-none after:absolute after:-inset-2 focus-visible:ring-[3px] print:hidden"
                onClick={() => {
                    setRound(round + 1);
                    setOpen(true);
                }}
            >
                <CircleHelp aria-hidden className="size-6" />
            </button>
            {round > 0 && (
                <IntroDialog
                    key={round}
                    name={name}
                    features={features}
                    open={open}
                    onClose={() => setOpen(false)}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        button.current?.focus();
                    }}
                />
            )}
        </>
    );
}
