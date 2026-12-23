'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useFormField } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import { passwordRules } from '../schemas/identity';

/** Ticks each password rule as soon as the text meets it. */
export function PasswordChecklist({ value }: { value: string }) {
    const t = useTranslations('identity.passwordRules');
    const { error, formMessageId } = useFormField();
    return (
        <ul id={formMessageId} className="grid gap-1.5 pt-1">
            {(['length', 'uncommon'] as const).map((rule) => {
                // An empty box has not met anything yet.
                const met = value !== '' && passwordRules[rule](value);
                return (
                    <li
                        key={rule}
                        className={cn(
                            'text-muted-foreground flex items-center gap-2 text-sm font-semibold transition-colors duration-250',
                            met && 'text-success',
                            !met && error && 'text-destructive',
                        )}
                    >
                        <motion.svg
                            viewBox="0 0 20 20"
                            aria-hidden="true"
                            className="size-5 shrink-0"
                            initial={false}
                            animate={{ scale: met ? [1, 1.25, 1] : 1 }}
                            transition={{ duration: 0.35 }}
                        >
                            <circle
                                cx="10"
                                cy="10"
                                r="9"
                                className={cn(
                                    'fill-transparent stroke-current transition-colors duration-250',
                                    met && 'fill-success',
                                )}
                                strokeWidth="2"
                            />
                            <motion.path
                                d="m6 10.4 2.7 2.7L14 7.6"
                                fill="none"
                                stroke="white"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={false}
                                animate={{
                                    pathLength: met ? 1 : 0,
                                    opacity: met ? 1 : 0,
                                }}
                                transition={{ duration: 0.25 }}
                            />
                        </motion.svg>
                        {t(rule)}
                        <span className="sr-only">
                            {met ? t('met') : t('unmet')}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}
