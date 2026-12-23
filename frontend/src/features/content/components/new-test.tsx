'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { createTest, type ExamCode } from '../api/tests';
import { testsKey, useTestAction } from '../hooks/use-tests';
import { titleSchema } from '../schemas/test';
import {
    partsOf,
    skeleton,
    type Skill,
    type TestKind,
} from '../utils/exam-structure';
import { IconTile, kindLooks, skillLooks, useTestText } from './test-labels';

const card =
    'h-auto justify-start gap-4 rounded-3xl border-2 border-border bg-card p-4 text-left whitespace-normal transition-[color,background-color,border-color,transform] duration-150 first:rounded-3xl last:rounded-3xl hover:border-ring hover:bg-accent hover:text-foreground active:scale-[0.99] data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-foreground';
const chip =
    'h-10 flex-none gap-2 rounded-full border-2 border-input bg-card px-4 text-sm font-bold first:rounded-full last:rounded-full hover:border-ring hover:bg-accent hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground';
const steps = ['exam', 'parts', 'details'] as const;
const sources = ['COMMUNITY', 'BOOK', 'OFFICIAL_SAMPLE'] as const;

const schema = z.object({
    title: titleSchema,
    sourceType: z.enum(sources),
    sourceRef: z.string().max(1000),
});

/** One question a step: which exam, which parts, what it is called. */
export function NewTest() {
    const t = useTranslations('content');
    const text = useTestText();
    const router = useRouter();
    const queries = useQueryClient();
    const message = useErrorMessage();
    const create = useTestAction(createTest);
    const [step, go] = useState(0);
    const [examCode, chooseExam] = useState<ExamCode>();
    const [kind, chooseKind] = useState<TestKind>();
    const [skill, chooseSkill] = useState<Skill>();
    const [partCode, choosePart] = useState<string>();
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            title: '',
            sourceType: 'COMMUNITY' as (typeof sources)[number],
            sourceRef: '',
        },
    });
    const title = useRef<HTMLHeadingElement>(null);
    const sent = useRef(false);
    // A screen reader hears the new question, and Tab starts from it.
    useEffect(() => {
        if (step) title.current?.focus();
    }, [step]);

    const parts = examCode
        ? partsOf(examCode).filter((part) => part.skill === skill)
        : [];
    // A part of the other exam may still be remembered.
    const part = parts.find(({ code }) => code === partCode)?.code;
    const ready = [
        !!examCode,
        kind === 'FULL' ||
            (kind === 'SKILL' && !!skill) ||
            (kind === 'PART' && !!part),
        true,
    ][step];

    function submit(details: z.infer<typeof schema>) {
        if (sent.current || !examCode || !kind) return;
        sent.current = true;
        create.mutate(
            skeleton({
                examCode,
                kind,
                skill,
                partCode: part,
                ...details,
                sourceRef: details.sourceRef.trim() || undefined,
            }),
            {
                onSuccess: (test) => {
                    queries.setQueryData([testsKey, 'my', test.id], test);
                    router.replace(`/my/tests/${test.id}`);
                },
                onError: () => (sent.current = false),
            },
        );
    }

    return (
        <Workspace
            title={t('new.title')}
            back={{ href: '/my/tests', text: t('mine.title') }}
        >
            <Form {...form}>
                <form
                    noValidate
                    className="mx-auto grid w-full max-w-2xl gap-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (step === steps.length - 1)
                            void form.handleSubmit(submit)(event);
                        else if (ready) go(step + 1);
                    }}
                >
                    <div className="flex items-center gap-4">
                        <Progress
                            value={((step + 1) / steps.length) * 100}
                            aria-label={t('new.progress')}
                        />
                        <span className="text-muted-foreground text-sm font-bold whitespace-nowrap tabular-nums">
                            {step + 1} / {steps.length}
                        </span>
                    </div>
                    <div
                        key={step}
                        className="animate-in fade-in slide-in-from-right-3 ease-smooth-out grid gap-6 duration-250 motion-reduce:animate-none"
                    >
                        <div className="grid gap-2">
                            <h2
                                ref={title}
                                tabIndex={-1}
                                id="question"
                                className="text-2xl outline-none md:text-3xl"
                            >
                                {t(`new.${steps[step]}.title`)}
                            </h2>
                            <p className="text-muted-foreground text-pretty">
                                {t(`new.${steps[step]}.text`)}
                            </p>
                        </div>
                        {step === 0 && (
                            <ToggleGroup
                                type="single"
                                aria-labelledby="question"
                                value={examCode ?? ''}
                                onValueChange={(next) =>
                                    next && chooseExam(next as ExamCode)
                                }
                                className="grid w-full gap-3 sm:grid-cols-2"
                            >
                                {(['VSTEP', 'IELTS'] as const).map((code) => (
                                    <ToggleGroupItem
                                        key={code}
                                        value={code}
                                        className={card}
                                    >
                                        <Choice
                                            title={code}
                                            text={t(`new.exam.${code}`)}
                                        />
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                        )}
                        {step === 1 && (
                            <>
                                <ToggleGroup
                                    type="single"
                                    aria-labelledby="question"
                                    value={kind ?? ''}
                                    onValueChange={(next) =>
                                        next && chooseKind(next as TestKind)
                                    }
                                    className="grid w-full gap-3"
                                >
                                    {(['FULL', 'SKILL', 'PART'] as const).map(
                                        (code) => (
                                            <ToggleGroupItem
                                                key={code}
                                                value={code}
                                                className={card}
                                            >
                                                <IconTile
                                                    {...(code === 'SKILL'
                                                        ? skillLooks.LISTENING
                                                        : kindLooks[code])}
                                                />
                                                <Choice
                                                    title={t(
                                                        `new.parts.${code}.title`,
                                                    )}
                                                    text={t(
                                                        code === 'FULL'
                                                            ? `new.parts.FULL.${examCode!}`
                                                            : `new.parts.${code}.text`,
                                                    )}
                                                />
                                            </ToggleGroupItem>
                                        ),
                                    )}
                                </ToggleGroup>
                                {kind && kind !== 'FULL' && (
                                    <div className="grid gap-2">
                                        <p
                                            id="skill"
                                            className="text-sm font-bold"
                                        >
                                            {t('new.skill')}
                                        </p>
                                        <ToggleGroup
                                            type="single"
                                            aria-labelledby="skill"
                                            value={skill ?? ''}
                                            onValueChange={(next) =>
                                                next &&
                                                chooseSkill(next as Skill)
                                            }
                                            className="flex-wrap gap-2"
                                        >
                                            {(
                                                Object.keys(
                                                    skillLooks,
                                                ) as Skill[]
                                            ).map((code) => {
                                                const { icon: Icon } =
                                                    skillLooks[code];
                                                return (
                                                    <ToggleGroupItem
                                                        key={code}
                                                        value={code}
                                                        className={chip}
                                                    >
                                                        <Icon aria-hidden />
                                                        {t(`skill.${code}`)}
                                                    </ToggleGroupItem>
                                                );
                                            })}
                                        </ToggleGroup>
                                    </div>
                                )}
                                {kind === 'PART' && skill && (
                                    <div className="grid gap-2">
                                        <p
                                            id="part"
                                            className="text-sm font-bold"
                                        >
                                            {t('new.part')}
                                        </p>
                                        <ToggleGroup
                                            type="single"
                                            aria-labelledby="part"
                                            value={part ?? ''}
                                            onValueChange={(next) =>
                                                next && choosePart(next)
                                            }
                                            className="flex-wrap gap-2"
                                        >
                                            {parts.map(({ code }) => (
                                                <ToggleGroupItem
                                                    key={code}
                                                    value={code}
                                                    className={chip}
                                                >
                                                    {text.part(code, false)}
                                                </ToggleGroupItem>
                                            ))}
                                        </ToggleGroup>
                                    </div>
                                )}
                            </>
                        )}
                        {step === 2 && (
                            <>
                                <FormField
                                    control={form.control}
                                    name="title"
                                    render={({ field, fieldState }) => (
                                        <FormItem>
                                            <FormLabel>
                                                {t('field.title')}
                                            </FormLabel>
                                            <FormControl>
                                                <Input
                                                    {...field}
                                                    maxLength={200}
                                                    placeholder={t(
                                                        'new.titleExample',
                                                    )}
                                                />
                                            </FormControl>
                                            {fieldState.error && (
                                                <p
                                                    role="alert"
                                                    className="text-destructive text-sm font-semibold"
                                                >
                                                    {t('validation.title')}
                                                </p>
                                            )}
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="sourceType"
                                    render={({ field }) => (
                                        <div className="grid gap-2">
                                            <Label id="source">
                                                {t('field.sourceType')}
                                            </Label>
                                            <ToggleGroup
                                                type="single"
                                                aria-labelledby="source"
                                                value={field.value}
                                                onValueChange={(next) =>
                                                    next && field.onChange(next)
                                                }
                                                className="flex-wrap gap-2"
                                            >
                                                {sources.map((code) => (
                                                    <ToggleGroupItem
                                                        key={code}
                                                        value={code}
                                                        className={chip}
                                                    >
                                                        {t(`source.${code}`)}
                                                    </ToggleGroupItem>
                                                ))}
                                            </ToggleGroup>
                                        </div>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="sourceRef"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>
                                                {t('field.sourceRef')}
                                            </FormLabel>
                                            <FormControl>
                                                <Input
                                                    {...field}
                                                    maxLength={1000}
                                                    placeholder={t(
                                                        'field.sourceRefExample',
                                                    )}
                                                />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                                <FormError>
                                    {create.error && message(create.error)}
                                </FormError>
                            </>
                        )}
                    </div>
                    <div className="flex items-center justify-between">
                        {step ? (
                            <Button
                                type="button"
                                variant="ghost"
                                className="text-brand-text"
                                onClick={() => go(step - 1)}
                            >
                                {t('new.back')}
                            </Button>
                        ) : (
                            <span />
                        )}
                        <MorphButton
                            type="submit"
                            disabled={!ready}
                            phase={create.isPending ? 'busy' : 'idle'}
                            busyLabel={t('new.creating')}
                        >
                            {step === 2 ? t('new.create') : t('new.next')}
                        </MorphButton>
                    </div>
                </form>
            </Form>
        </Workspace>
    );
}

const Choice = ({ title, text }: { title: string; text: string }) => (
    <span className="grid gap-0.5">
        <span className="text-lg leading-snug font-extrabold">{title}</span>
        <span className="text-muted-foreground font-semibold">{text}</span>
    </span>
);
