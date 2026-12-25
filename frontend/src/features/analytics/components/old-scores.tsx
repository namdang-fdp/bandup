'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useForm, useWatch, type FieldPath } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { Segments } from '@/components/segments';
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
import { useAccount } from '@/lib/auth/use-account';
import type { ExamCode } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useReportScores } from '../hooks/use-analytics';
import {
    examDays,
    scales,
    scoredSkills,
    scoresSchema,
    toReport,
    type ScoresForm,
} from '../schemas/scores';

const exams = ['VSTEP', 'IELTS'] as const;

/** Scores of an exam that was taken before, as a starting point. */
export function OldScores() {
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
                                router.push('/progress');
                            },
                        }),
                    )}
                >
                    <div className="flex flex-wrap items-start gap-x-6 gap-y-5">
                        <div className="grid gap-2">
                            <p aria-hidden className="text-sm font-bold">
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
                        <Field
                            name="takenOn"
                            label={t('date')}
                            exam={exam}
                            type="date"
                            {...examDays()}
                        />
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
