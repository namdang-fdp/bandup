'use client';

import { Check, Mic } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { cn } from '@/lib/utils';
import {
    MicError,
    openMicrophone,
    type Microphone,
    type MicProblem,
} from '../room/microphone';
import { usePreferences } from '../utils/preferences';
import { Meter } from './meter';
import { MicSelect } from './mic-select';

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
            const mic = await openMicrophone(
                own.context,
                usePreferences.getState().micId,
            );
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

    const Icon = clear ? Check : Mic;
    return (
        <div className="grid w-full justify-items-center gap-4">
            <button
                type="button"
                aria-label={t(phase === 'open' ? 'again' : 'check')}
                aria-busy={phase === 'asking'}
                onClick={() => {
                    setClear(false);
                    void start();
                }}
                className={cn(
                    'focus-visible:ring-ring/50 grid size-28 place-items-center rounded-full transition-[background-color,color,scale] duration-300 outline-none hover:scale-[1.03] focus-visible:ring-4 motion-reduce:hover:scale-100',
                    clear
                        ? 'bg-success text-white'
                        : phase === 'open'
                          ? 'bg-skill-speaking text-white'
                          : 'bg-skill-speaking-soft text-skill-speaking',
                )}
            >
                {phase === 'open' && !clear ? (
                    <Meter level={level} className="h-12 gap-1.5 *:w-2" />
                ) : (
                    <Icon aria-hidden className="size-11" />
                )}
            </button>
            <p
                role="status"
                className="font-heading text-xl font-extrabold text-balance"
            >
                {t(
                    clear
                        ? 'clear'
                        : phase === 'open'
                          ? 'speak'
                          : phase === 'asking'
                            ? 'asking'
                            : 'check',
                )}
            </p>
            {phase === 'open' && <MicSelect onChange={() => void start()} />}
            <FormError>{problem && t(`problem.${problem}`)}</FormError>
        </div>
    );
}
