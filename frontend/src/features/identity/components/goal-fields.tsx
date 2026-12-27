'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { Slider } from '@/components/ui/slider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import type { ProfileValues } from '../schemas/identity';
import { DateField } from '@/components/date-field';
import { FieldError } from './form-fields';

const card =
    'h-auto flex-col gap-1 rounded-2xl border-2 border-input bg-card px-3 py-4 whitespace-normal transition-[color,background-color,border-color,transform] duration-150 first:rounded-2xl last:rounded-2xl hover:border-ring hover:bg-accent hover:text-foreground active:scale-[0.98]';
const vstep = [
    {
        level: 'B1',
        range: '4.0 – 5.5',
        color: 'text-level-b1 hover:text-level-b1 bg-level-b1-soft hover:bg-level-b1-soft data-[state=on]:bg-level-b1-soft data-[state=on]:text-level-b1',
    },
    {
        level: 'B2',
        range: '6.0 – 8.0',
        color: 'text-level-b2 hover:text-level-b2 bg-level-b2-soft hover:bg-level-b2-soft data-[state=on]:bg-level-b2-soft data-[state=on]:text-level-b2',
    },
    {
        level: 'C1',
        range: '8.5 – 10',
        color: 'text-level-c1 hover:text-level-c1 bg-level-c1-soft hover:bg-level-c1-soft data-[state=on]:bg-level-c1-soft data-[state=on]:text-level-c1',
    },
];

/** Exam first; the level and the date appear once there is one. */
export function GoalFields() {
    const exam = useWatch<ProfileValues, 'exam'>({ name: 'exam' });
    return (
        <div className="grid gap-6">
            <ExamField />
            <AnimatePresence mode="wait" initial={false}>
                {exam && (
                    <motion.div
                        key={exam}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <LevelFields />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export function ExamField() {
    const t = useTranslations('identity');
    const { control, setValue } = useFormContext<ProfileValues>();
    return (
        <FormField
            control={control}
            name="exam"
            render={({ field }) => (
                <FormItem>
                    <FormLabel htmlFor={undefined}>{t('exam')}</FormLabel>
                    <FormControl>
                        <ToggleGroup
                            type="single"
                            aria-label={t('exam')}
                            className="grid w-full grid-cols-2 items-stretch gap-3"
                            value={field.value}
                            onValueChange={(next) => {
                                if (!next) return;
                                field.onChange(next);
                                // A band is always chosen on a slider; a level is not.
                                setValue(
                                    'level',
                                    next === 'IELTS' ? '6.5' : '',
                                    { shouldDirty: true },
                                );
                            }}
                        >
                            {(['VSTEP', 'IELTS'] as const).map((name) => (
                                <ToggleGroupItem
                                    key={name}
                                    value={name}
                                    className={cn(
                                        card,
                                        'data-[state=on]:border-primary data-[state=on]:bg-brand-soft data-[state=on]:text-foreground',
                                    )}
                                >
                                    <span className="font-heading text-2xl font-extrabold">
                                        {name}
                                    </span>
                                    <span className="text-muted-foreground text-sm font-semibold">
                                        {t(`examHint.${name}`)}
                                    </span>
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    </FormControl>
                </FormItem>
            )}
        />
    );
}

/** The level on the scale of the chosen exam, and the day of the exam. */
export function LevelFields() {
    const t = useTranslations('identity');
    const exam = useWatch<ProfileValues, 'exam'>({ name: 'exam' });
    return (
        <div className="grid gap-6">
            {exam === 'VSTEP' ? <LevelCards /> : <BandSlider />}
            <DateField name="date" label={t('examDate')} />
        </div>
    );
}

function LevelCards() {
    const t = useTranslations('identity');
    return (
        <FormField
            name="level"
            render={({ field }) => (
                <FormItem>
                    <FormLabel htmlFor={undefined}>
                        {t('targetLevel')}
                    </FormLabel>
                    <FormControl>
                        <ToggleGroup
                            type="single"
                            aria-label={t('targetLevel')}
                            className="grid w-full grid-cols-3 gap-3"
                            value={field.value}
                            onValueChange={(next) =>
                                next && field.onChange(next)
                            }
                        >
                            {vstep.map(({ level, range, color }) => (
                                <ToggleGroupItem
                                    key={level}
                                    value={level}
                                    className={cn(
                                        card,
                                        color,
                                        'border-transparent hover:border-current/40 data-[state=on]:border-current',
                                    )}
                                >
                                    <span className="font-heading text-3xl font-extrabold">
                                        {level}
                                    </span>
                                    <span className="text-sm font-bold tabular-nums">
                                        {range}
                                    </span>
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    </FormControl>
                    <FieldError />
                </FormItem>
            )}
        />
    );
}

function BandSlider() {
    const t = useTranslations('identity');
    return (
        <FormField
            name="level"
            render={({ field }) => (
                <FormItem className="gap-4">
                    <div className="flex items-end justify-between">
                        <FormLabel htmlFor={undefined}>
                            {t('targetBand')}
                        </FormLabel>
                        <output className="font-heading text-brand-text text-4xl leading-none font-extrabold tabular-nums">
                            {field.value}
                        </output>
                    </div>
                    <FormControl>
                        <Slider
                            min={1}
                            max={9}
                            step={0.5}
                            thumbLabel={t('targetBand')}
                            value={[Number(field.value) || 1]}
                            onValueChange={([band]) =>
                                field.onChange(band.toFixed(1))
                            }
                        />
                    </FormControl>
                    <div className="text-muted-foreground flex justify-between text-sm font-semibold tabular-nums">
                        <span>1.0</span>
                        <span>9.0</span>
                    </div>
                    <FieldError />
                </FormItem>
            )}
        />
    );
}
