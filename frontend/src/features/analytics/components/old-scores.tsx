'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { enUS, vi } from 'react-day-picker/locale';
import { useForm, useWatch, type FieldPath } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card } from '@/components/ui/card';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    useFormField,
} from '@/components/ui/form';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { useAccount } from '@/lib/auth/use-account';
import type { ExamCode } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import { useReportScores } from '../hooks/use-analytics';
import {
    dayOf,
    examDays,
    isoDay,
    scales,
    scoredSkills,
    scoresSchema,
    toReport,
    type ScoresForm,
} from '../schemas/scores';

const exams = ['VSTEP', 'IELTS'] as const;

/** Scores of an exam that was taken before, as a starting point. */
export function OldScores({
    onSaved,
}: {
    /** What to do instead of showing the progress. */
    onSaved?: (report: ReturnType<typeof toReport>) => void;
}) {
    const t = useTranslations('placement.scores');
    const content = useTranslations('content');
    const { targetExam } = useAccount().profile;
    const message = useErrorMessage();
    const router = useRouter();
    const save = useReportScores();
    const form = useForm<ScoresForm>({
        resolver: zodResolver(scoresSchema),
        defaultValues: {
            exam: targetExam ?? 'VSTEP',
            takenOn: '',
            scores: { LISTENING: '', READING: '', WRITING: '', SPEAKING: '' },
        },
    });
    const { isSubmitted } = form.formState;
    const exam = useWatch({ control: form.control, name: 'exam' });
    const scale = scales[exam];
    return (
        <Card
            role="region"
            aria-labelledby="old-scores"
            className="gap-5 px-5 py-5 md:px-7 md:py-6"
        >
            <div>
                <h2 id="old-scores" className="text-2xl">
                    {t('title')}
                </h2>
                <p className="text-muted-foreground font-semibold text-pretty">
                    {t('text')}
                </p>
            </div>
            <Form {...form}>
                <form
                    noValidate
                    className="grid gap-5"
                    onSubmit={form.handleSubmit((values) =>
                        save.mutate(toReport(values), {
                            onSuccess: () => {
                                gooeyToast.success(
                                    t('savedTitle'),
                                    t('savedText'),
                                );
                                if (onSaved) onSaved(toReport(values));
                                else router.push('/progress');
                            },
                        }),
                    )}
                >
                    <div className="flex flex-wrap items-start gap-x-6 gap-y-5">
                        <div className="grid gap-2">
                            <p
                                aria-hidden
                                className="text-[0.9375rem] leading-tight font-extrabold"
                            >
                                {t('exam')}
                            </p>
                            <Segments<ExamCode>
                                label={t('exam')}
                                value={exam}
                                onChange={(next) => {
                                    form.setValue('exam', next);
                                    // A score may fit one scale and not the other.
                                    if (isSubmitted) void form.trigger();
                                }}
                                items={exams.map((value) => ({
                                    value,
                                    text: value,
                                }))}
                            />
                        </div>
                        <ExamDate label={t('date')} />
                    </div>
                    <div className="grid gap-2">
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                            {scoredSkills.map((skill) => (
                                <Field
                                    key={skill}
                                    name={`scores.${skill}`}
                                    label={content(`skill.${skill}`)}
                                    exam={exam}
                                    inputMode="decimal"
                                    autoComplete="off"
                                    maxLength={4}
                                />
                            ))}
                        </div>
                        <p className="text-muted-foreground text-sm font-semibold">
                            {t('scale', scale)}
                        </p>
                    </div>
                    <FormError>{save.error && message(save.error)}</FormError>
                    <MorphButton
                        type="submit"
                        className="sm:justify-self-start"
                        phase={
                            save.isPending || save.isSuccess ? 'busy' : 'idle'
                        }
                        busyLabel={t('saving')}
                    >
                        {t('save')}
                    </MorphButton>
                </form>
            </Form>
        </Card>
    );
}

/** Written out, as browsers show 01/06 in the order of their own language. */
function ExamDate({ label }: { label: string }) {
    const t = useTranslations('placement.scores');
    const locale = useLocale();
    const [open, setOpen] = useState(false);
    const days = examDays();
    const [first, last] = [dayOf(days.min), dayOf(days.max)];
    return (
        <FormField<ScoresForm>
            name="takenOn"
            render={({ field }) => {
                const chosen = field.value
                    ? dayOf(field.value as string)
                    : undefined;
                return (
                    <FormItem className="content-start">
                        <FormLabel>{label}</FormLabel>
                        <Popover open={open} onOpenChange={setOpen}>
                            <PopoverTrigger asChild>
                                <FormControl>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className={cn(
                                            'aria-invalid:border-destructive h-12 min-w-56 justify-start rounded-2xl px-4 text-base font-semibold',
                                            !chosen && 'text-muted-foreground',
                                        )}
                                    >
                                        <CalendarDays className="text-muted-foreground size-5" />
                                        {chosen
                                            ? chosen.toLocaleDateString(
                                                  locale,
                                                  { dateStyle: 'long' },
                                              )
                                            : t('chooseDate')}
                                    </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent
                                align="start"
                                className="w-auto p-1"
                            >
                                <Calendar
                                    mode="single"
                                    locale={locale === 'vi' ? vi : enUS}
                                    captionLayout="dropdown"
                                    formatters={{
                                        formatMonthDropdown: (month) =>
                                            month.toLocaleString(locale, {
                                                month: 'long',
                                            }),
                                    }}
                                    startMonth={first}
                                    endMonth={last}
                                    disabled={{ before: first, after: last }}
                                    defaultMonth={chosen ?? last}
                                    selected={chosen}
                                    onSelect={(date) => {
                                        field.onChange(
                                            date ? isoDay(date) : '',
                                        );
                                        setOpen(false);
                                    }}
                                />
                            </PopoverContent>
                        </Popover>
                        <FieldError exam="VSTEP" />
                    </FormItem>
                );
            }}
        />
    );
}

function Field({
    name,
    label,
    exam,
    ...props
}: Omit<React.ComponentProps<typeof Input>, 'name'> & {
    name: FieldPath<ScoresForm>;
    label: string;
    exam: ExamCode;
}) {
    return (
        <FormField<ScoresForm>
            name={name}
            render={({ field }) => (
                <FormItem className="content-start">
                    <FormLabel>{label}</FormLabel>
                    <FormControl>
                        <Input
                            {...props}
                            {...field}
                            value={field.value as string}
                        />
                    </FormControl>
                    <FieldError exam={exam} />
                </FormItem>
            )}
        />
    );
}

/** FormMessage of shadcn, for messages that are translation keys. */
function FieldError({ exam }: { exam: ExamCode }) {
    const { error, formMessageId } = useFormField();
    const t = useTranslations('placement.scores.errors');
    if (!error?.message) return null;
    return (
        <p
            id={formMessageId}
            role="alert"
            className="text-destructive text-sm font-semibold"
        >
            {t(error.message as 'score', scales[exam])}
        </p>
    );
}
