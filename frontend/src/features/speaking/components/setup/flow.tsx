'use client';

import { ArrowRight, Mic, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Note } from '@/components/note';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { TestSummary } from '../../api/speaking';
import { useExaminers } from '../../hooks/use-examiners';
import {
    useSpeakingTest,
    useSpeakingTests,
    useStartSession,
} from '../../hooks/use-sessions';
import { usePreferences } from '../../utils/preferences';
import { UsesNote, useSpeakingUses } from '../uses-note';
import { chosenExaminer, type Choices } from './choices';
import { StepExaminer } from './step-examiner';
import { StepRoom } from './step-room';
import { StepTopic } from './step-topic';
import { StepVoice } from './step-voice';

const steps = ['topic', 'examiner', 'voice', 'room'] as const;

/** One decision on each screen, on the way into the room. */
export function NewSession() {
    const t = useTranslations('speaking.setup');
    const back = useTranslations('speaking');
    const tests = useSpeakingTests();
    if (tests.data && !tests.data.length)
        return (
            <StatusScreen
                mood="wow"
                title={t('emptyTitle')}
                text={t('emptyText')}
            >
                <Button asChild>
                    <Link href="/speaking">{back('title')}</Link>
                </Button>
            </StatusScreen>
        );
    return (
        <div className="bg-background flex min-h-svh flex-col">
            {tests.data ? (
                <Flow tests={tests.data} />
            ) : (
                <main className="mx-auto w-full max-w-5xl px-4 py-10">
                    <ListState query={tests}>{() => null}</ListState>
                </main>
            )}
        </div>
    );
}

function Flow({ tests }: { tests: TestSummary[] }) {
    const t = useTranslations('speaking.setup');
    const message = useErrorMessage();
    const router = useRouter();
    const query = useSearchParams();
    const goal = useAccount().profile.targetExam;
    const [choices, setChoices] = useState<Choices>(() => ({
        mode: query.get('mode') === 'EXAM' ? 'EXAM' : 'PRACTICE',
        // A topic picked on the page before may be older than the tests listed here.
        testId:
            (query.get('from') === 'speaking' && query.get('test')) ||
            (
                tests.find(({ id }) => id === query.get('test')) ??
                tests.find(({ examCode }) => examCode === goal) ??
                tests[0]
            ).id,
        sectionId: query.get('part') ?? '',
    }));
    const { examinerId, voice, room } = usePreferences();
    const examiners = useExaminers();
    const { data: test } = useSpeakingTest(choices.testId);
    const { trying, blocked } = useSpeakingUses();
    const start = useStartSession();

    // In the address, so that the button of the browser goes back one step and not out.
    const at = Math.max(
        0,
        steps.findIndex((step) => step === query.get('step')),
    );
    const last = at === steps.length - 1;
    const go = (to: number) => {
        const next = new URLSearchParams(query);
        next.set('step', steps[to]);
        router.push(`/speaking/new?${next}`, { scroll: false });
    };

    // The new question is read out, and a long step before it leaves no scrolled page.
    const title = useRef<HTMLHeadingElement>(null);
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        window.scrollTo({ top: 0 });
        title.current?.focus({ preventScroll: true });
    }, [at]);

    const enter = () => {
        const speaking = test?.sections.filter(
            ({ skill }) => skill === 'SPEAKING',
        );
        // The address may name a part of a test that is gone.
        const part = speaking?.some(({ id }) => id === choices.sectionId)
            ? choices.sectionId
            : trying
              ? speaking?.[0].id
              : '';
        start.mutate({
            testId: choices.testId,
            sectionIds: part ? [part] : null,
            mode: choices.mode,
            examinerId:
                chosenExaminer(examiners.data?.examiners, examinerId)?.id ??
                null,
            voice,
            room,
        });
    };
    const running =
        start.error instanceof ApiError &&
        start.error.code === 'SPEAKING_RUNNING'
            ? (start.error.details as { sessionId?: string } | undefined)
                  ?.sessionId
            : undefined;

    return (
        <>
            <header className="bg-background/90 sticky top-0 z-20 backdrop-blur-sm">
                <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-4 py-3 md:py-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href="/speaking" aria-label={t('close')}>
                            <X className="size-6" />
                        </Link>
                    </Button>
                    <div
                        role="progressbar"
                        aria-label={t('progress')}
                        aria-valuemin={1}
                        aria-valuemax={steps.length}
                        aria-valuenow={at + 1}
                        className="bg-muted h-3.5 flex-1 overflow-hidden rounded-full"
                    >
                        <div
                            className="bg-skill-speaking ease-smooth-out h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none"
                            style={{
                                width: `${((at + 1) / steps.length) * 100}%`,
                            }}
                        />
                    </div>
                </div>
            </header>
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-3 pb-8 md:pt-6">
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={at}
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        transition={{
                            duration: 0.22,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        className="grid gap-6 md:gap-8"
                    >
                        <h1
                            ref={title}
                            tabIndex={-1}
                            className="text-3xl text-balance outline-none md:text-4xl"
                        >
                            {t(`step.${steps[at]}`)}
                        </h1>
                        {steps[at] === 'topic' && (
                            <StepTopic
                                tests={tests}
                                choices={choices}
                                onChange={(changes) =>
                                    setChoices((now) => ({
                                        ...now,
                                        ...changes,
                                    }))
                                }
                            />
                        )}
                        {steps[at] === 'examiner' && <StepExaminer />}
                        {steps[at] === 'voice' && <StepVoice />}
                        {steps[at] === 'room' && <StepRoom />}
                    </motion.div>
                </AnimatePresence>
            </main>
            <footer className="bg-card sticky bottom-0 z-20 border-t">
                <div className="mx-auto grid w-full max-w-5xl gap-3 px-4 py-3 md:py-4">
                    {last && running ? (
                        <Note title={t('runningTitle')}>
                            <Link
                                href={`/speaking/${running}/room`}
                                className="text-brand-text font-bold underline"
                            >
                                {t('runningBack')}
                            </Link>
                        </Note>
                    ) : last && start.error ? (
                        <FormError>
                            {start.error instanceof ApiError &&
                            start.error.code === 'FREE_AI_SOLD_OUT'
                                ? t('soldOut')
                                : message(start.error)}
                        </FormError>
                    ) : (
                        <UsesNote />
                    )}
                    <div className="flex items-center justify-between gap-3">
                        {at === 1 && query.get('from') === 'speaking' ? (
                            <Button variant="ghost" size="lg" asChild>
                                <Link href="/speaking">{t('back')}</Link>
                            </Button>
                        ) : at > 0 ? (
                            <Button
                                variant="ghost"
                                size="lg"
                                onClick={() => go(at - 1)}
                            >
                                {t('back')}
                            </Button>
                        ) : (
                            <span />
                        )}
                        {last ? (
                            <MorphButton
                                size="lg"
                                disabled={blocked}
                                phase={
                                    start.isPending || start.isSuccess
                                        ? 'busy'
                                        : 'idle'
                                }
                                busyLabel={t('entering')}
                                onClick={enter}
                            >
                                <Mic aria-hidden className="size-5" />
                                {t('enter')}
                            </MorphButton>
                        ) : (
                            <Button size="lg" onClick={() => go(at + 1)}>
                                {t('next')}
                                <ArrowRight aria-hidden />
                            </Button>
                        )}
                    </div>
                </div>
            </footer>
        </>
    );
}
