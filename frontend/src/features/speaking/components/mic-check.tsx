'use client';

import { CircleCheck, Mic } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    MicError,
    openMicrophone,
    type Microphone,
    type MicProblem,
} from '../room/microphone';
import { Meter } from './meter';

/** Loud enough to be a voice, for a moment and not only a click. */
const VOICE = 0.16;
const LONG = 350;

/** Lets the learner see that they can be heard. Nothing is recorded or sent. */
export function MicCheck() {
    const t = useTranslations('speaking.mic');
    const [phase, setPhase] = useState<'idle' | 'asking' | 'open'>('idle');
    const [clear, setClear] = useState(false);
    const [problem, setProblem] = useState<MicProblem>();
    const open = useRef<{ context: AudioContext; mic?: Microphone } | null>(
        null,
    );
    const level = useCallback(() => open.current?.mic?.level() ?? 0, []);

    const close = () => {
        open.current?.mic?.close();
        void open.current?.context.close();
        open.current = null;
    };
    useEffect(() => close, []);

    useEffect(() => {
        if (phase !== 'open' || clear) return;
        let since = 0;
        const timer = setInterval(() => {
            since = level() > VOICE ? since + 50 : Math.max(0, since - 25);
            if (since >= LONG) setClear(true);
        }, 50);
        return () => clearInterval(timer);
    }, [phase, clear, level]);

    async function start() {
        close();
        setProblem(undefined);
        setPhase('asking');
        const own = { context: new AudioContext() };
        open.current = own;
        try {
            await own.context.resume();
            const mic = await openMicrophone(own.context);
            // The page was left while the browser was asking.
            if (open.current !== own) return mic.close();
            open.current.mic = mic;
            setPhase('open');
        } catch (error) {
            if (open.current !== own) return;
            close();
            setPhase('idle');
            setProblem(error instanceof MicError ? error.problem : 'failed');
        }
    }

    return (
        <div className="grid gap-3">
            <div className="flex items-center gap-4">
                <span className="bg-skill-speaking-soft text-skill-speaking grid size-12 shrink-0 place-items-center rounded-2xl">
                    {phase === 'open' ? (
                        <Meter level={level} className="h-6 gap-[3px]" />
                    ) : (
                        <Mic aria-hidden className="size-5" />
                    )}
                </span>
                <p role="status" className="min-w-0 flex-1 font-semibold">
                    {clear ? (
                        <span className="text-success flex items-center gap-2 font-bold">
                            <CircleCheck
                                aria-hidden
                                className="size-5 shrink-0"
                            />
                            {t('clear')}
                        </span>
                    ) : phase === 'open' ? (
                        t('speak')
                    ) : (
                        t('try')
                    )}
                </p>
                {phase !== 'open' && (
                    <Button
                        variant="outline"
                        aria-busy={phase === 'asking'}
                        onClick={() => void start()}
                    >
                        {t(phase === 'asking' ? 'asking' : 'check')}
                    </Button>
                )}
            </div>
            <FormError>{problem && t(`problem.${problem}`)}</FormError>
        </div>
    );
}
