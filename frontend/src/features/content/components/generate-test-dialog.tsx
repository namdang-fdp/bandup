'use client';

import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import {
    useEffect,
    useId,
    useRef,
    useState,
    type FormEvent,
    type ReactNode,
} from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { partsOf, type Skill } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    estimateGeneration,
    getSamples,
    type Generation,
    type GenerationOverview,
    type Sample,
    type StartGeneration,
} from '../api/generations';
import { useGeneration, useGenerationActions } from '../hooks/use-generation';
import { titleSchema } from '../schemas/test';
import { AiWorkStatus } from './ai-work-status';
import { Choices } from './choices';

const maxSamples = 2;
const skills: Skill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];

/** For reviewers: AI writes one part of an exam, which becomes a draft of theirs. */
export function GenerateTestDialog() {
    const t = useTranslations('content');
    const { overview, current } = useGeneration();
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline">
                    <Sparkles />
                    {t('generate.open')}
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t('close')} className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t('generate.title')}</DialogTitle>
                    <DialogDescription>{t('generate.lead')}</DialogDescription>
                </DialogHeader>
                <ListState query={overview} rows={1}>
                    {(data) =>
                        current ? <GenerationStatus /> : <Start {...data} />
                    }
                </ListState>
            </DialogContent>
        </Dialog>
    );
}

/** The same in the dialog and on the page. Nothing without a generation. */
export function GenerationStatus() {
    const t = useTranslations('content.generate');
    const text = useExamText();
    const { current, offline } = useGeneration();
    const { retry, forget, dismiss } = useGenerationActions();
    if (!current) return null;
    const { id, status, step, stepsDone, stepsTotal, error } = current;
    const busy = retry.isPending || forget.isPending;
    return (
        <AiWorkStatus
            label={t('status')}
            state={status}
            headline={t(`state.${status}`)}
            title={`${current.examCode} · ${text.part(current.partCode)} · ${current.topic}`}
            text={
                status === 'FAILED'
                    ? t(`failure.${error ?? 'AI_FAILED'}`)
                    : t('check')
            }
            percent={percent(step, stepsDone, stepsTotal)}
            progress={`${
                step
                    ? t(`step.${step}`, {
                          done: stepsDone,
                          total: stepsTotal,
                          next: stepsDone + 1,
                      })
                    : t('step.waiting')
            } ${t(offline ? 'offline' : 'leave')}`}
            error={retry.error ?? forget.error}
        >
            {status === 'COMPLETED' ? (
                <>
                    <Button size="sm" asChild>
                        <Link href={`/my/tests/${current.testId}`}>
                            {t('openDraft')}
                        </Link>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={dismiss}>
                        {t('another')}
                    </Button>
                </>
            ) : (
                <>
                    <MorphButton
                        size="sm"
                        phase={retry.isPending ? 'busy' : 'idle'}
                        busyLabel={t('starting')}
                        disabled={busy}
                        onClick={() => retry.mutate(id)}
                    >
                        {t('again')}
                    </MorphButton>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => forget.mutate(id)}
                    >
                        {t('forget')}
                    </Button>
                </>
            )}
        </AiWorkStatus>
    );
}

/** Writing takes longest. */
function percent(step: Generation['step'], done: number, total: number) {
    const part = total ? done / total : 0;
    if (step === 'WRITING') return 5 + part * 50;
    if (step === 'SOLVING') return 60;
    if (step === 'SPEAKING') return 70 + part * 25;
    return step === 'JOINING' ? 95 : 2;
}

function Start({ enabled, left, quota }: GenerationOverview) {
    const t = useTranslations('content');
    const say = useTranslations('content.generate');
    const text = useExamText();
    const message = useErrorMessage();
    const id = useId();
    const { start } = useGenerationActions();
    const [examCode, setExam] = useState<StartGeneration['examCode']>('VSTEP');
    const [skill, setSkill] = useState<Skill>('READING');
    const [chosen, setPart] = useState('');
    const [level, setLevel] = useState<StartGeneration['level']>('B2');
    const [topic, setTopic] = useState('');
    const [samples, setSamples] = useState<Sample[]>([]);
    const [wrong, setWrong] = useState(false);
    const topicInput = useRef<HTMLInputElement>(null);

    if (!enabled) return <Note title={say('off')}>{say('offText')}</Note>;
    if (left === 0)
        return (
            <Note title={say('usedTitle', { quota })}>{say('usedText')}</Note>
        );

    const parts = partsOf(examCode)
        .filter((part) => part.skill === skill)
        .map(({ code }) => code);
    // A part of the other exam or skill may still be chosen.
    const partCode = parts.includes(chosen) ? chosen : parts[0];
    const sampleIds = samples.map((sample) => sample.id);
    /** Samples belong to one part of one exam. */
    const change =
        <T,>(set: (value: T) => void) =>
        (value: T) => {
            set(value);
            setSamples([]);
        };

    function submit(event: FormEvent) {
        event.preventDefault();
        if (start.isPending) return;
        const bad = !titleSchema.safeParse(topic).success;
        setWrong(bad);
        if (bad) return topicInput.current?.focus();
        start.mutate({
            examCode,
            partCode,
            topic: topic.trim(),
            level,
            sampleIds,
        });
    }

    return (
        <form
            noValidate
            onSubmit={submit}
            className="grid min-w-0 gap-5"
            aria-busy={start.isPending}
        >
            <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
                {left === null
                    ? say('unlimited')
                    : say('left', { left, quota })}
            </p>
            <Choices
                label={t('paste.exam')}
                value={examCode}
                options={{ VSTEP: 'VSTEP', IELTS: 'IELTS' }}
                onChange={change(setExam)}
            />
            <Choices
                label={say('skill')}
                value={skill}
                options={
                    Object.fromEntries(
                        skills.map((code) => [code, t(`skill.${code}`)]),
                    ) as Record<Skill, string>
                }
                onChange={change(setSkill)}
            />
            <div className="grid gap-2">
                <Label id={`${id}-part`}>{t('new.part')}</Label>
                <Select value={partCode} onValueChange={change(setPart)}>
                    <SelectTrigger
                        aria-labelledby={`${id}-part`}
                        className="w-full sm:w-80"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {parts.map((code) => (
                            <SelectItem key={code} value={code}>
                                {text.part(code, false)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className="grid gap-2">
                <Label htmlFor={`${id}-topic`}>{say('topic')}</Label>
                <Input
                    ref={topicInput}
                    id={`${id}-topic`}
                    value={topic}
                    maxLength={200}
                    placeholder={say('topicExample')}
                    aria-invalid={wrong}
                    aria-describedby={wrong ? `${id}-wrong` : undefined}
                    onChange={({ target }) => setTopic(target.value)}
                />
                {wrong && (
                    <p
                        id={`${id}-wrong`}
                        role="alert"
                        className="text-destructive text-sm font-semibold"
                    >
                        {say('topicWrong')}
                    </p>
                )}
            </div>
            <Choices
                label={say('level')}
                value={level}
                options={{ B1: 'B1', B2: 'B2', C1: 'C1' }}
                onChange={setLevel}
            />
            <Samples
                key={`${examCode} ${partCode}`}
                examCode={examCode}
                partCode={partCode}
                chosen={samples}
                onChange={setSamples}
            />
            <Cost
                examCode={examCode}
                partCode={partCode}
                level={level}
                sampleIds={sampleIds}
            >
                {say('privacy')}
            </Cost>
            {!!start.error && <FormError>{message(start.error)}</FormError>}
            <MorphButton
                type="submit"
                phase={start.isPending ? 'busy' : 'idle'}
                busyLabel={say('starting')}
                className="justify-self-start"
            >
                {say('start')}
            </MorphButton>
        </form>
    );
}

/** What AI learns the difficulty from. */
function Samples({
    examCode,
    partCode,
    chosen,
    onChange,
}: Pick<StartGeneration, 'examCode' | 'partCode'> & {
    chosen: Sample[];
    onChange: (samples: Sample[]) => void;
}) {
    const t = useTranslations('content');
    const say = useTranslations('content.generate');
    const id = useId();
    const [typed, type] = useState('');
    const [title, search] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => search(typed.trim()), 300);
        return () => clearTimeout(timer);
    }, [typed]);
    const found = useQuery({
        queryKey: ['generation', 'samples', examCode, partCode, title],
        queryFn: () => getSamples({ examCode, partCode, title }),
        placeholderData: (last) => last,
    });
    // The chosen ones stay in sight whatever is searched for.
    const listed = [
        ...chosen,
        ...(found.data ?? []).filter(
            (sample) => !chosen.some((one) => one.id === sample.id),
        ),
    ];
    return (
        <fieldset className="grid min-w-0 gap-2">
            <legend className="mb-2 text-sm font-bold">{say('samples')}</legend>
            <p
                id={`${id}-help`}
                className="text-muted-foreground text-sm font-semibold"
            >
                {say('samplesText', { max: maxSamples })}
            </p>
            {(listed.length > 0 || !!title) && (
                <Input
                    type="search"
                    value={typed}
                    maxLength={200}
                    aria-label={say('samplesSearch')}
                    placeholder={say('samplesSearch')}
                    onChange={({ target }) => type(target.value)}
                    // The form is not sent by searching.
                    onKeyDown={(event) =>
                        event.key === 'Enter' && event.preventDefault()
                    }
                />
            )}
            <ListState query={found} rows={1}>
                {() =>
                    listed.length ? (
                        <ul
                            aria-describedby={`${id}-help`}
                            className="grid max-h-48 gap-1 overflow-y-auto p-1"
                        >
                            {listed.map((sample) => {
                                const on = chosen.includes(sample);
                                return (
                                    <li key={sample.id}>
                                        <Label className="hover:bg-accent min-h-11 cursor-pointer gap-3 rounded-xl px-2.5 py-2 leading-normal font-medium has-disabled:cursor-default has-disabled:opacity-60">
                                            <Checkbox
                                                checked={on}
                                                disabled={
                                                    !on &&
                                                    chosen.length >= maxSamples
                                                }
                                                onCheckedChange={() =>
                                                    onChange(
                                                        on
                                                            ? chosen.filter(
                                                                  (one) =>
                                                                      one !==
                                                                      sample,
                                                              )
                                                            : [
                                                                  ...chosen,
                                                                  sample,
                                                              ],
                                                    )
                                                }
                                            />
                                            <span className="min-w-0 break-words">
                                                {sample.title}
                                                <span className="text-muted-foreground">
                                                    {' · '}
                                                    {t(
                                                        `source.${sample.sourceType}`,
                                                    )}
                                                </span>
                                            </span>
                                        </Label>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="font-semibold">
                            {say(title ? 'samplesNoMatch' : 'samplesNone')}
                        </p>
                    )
                }
            </ListState>
        </fieldset>
    );
}

/** Asked for again only when a choice changes the price: a topic is a few words. */
function Cost({
    children,
    ...choice
}: Omit<StartGeneration, 'topic'> & { children: ReactNode }) {
    const t = useTranslations('content.generate');
    const locale = useLocale();
    const { examCode, partCode, sampleIds } = choice;
    const estimate = useQuery({
        queryKey: ['generation', 'estimate', examCode, partCode, sampleIds],
        queryFn: () => estimateGeneration({ ...choice, topic: partCode }),
        staleTime: Infinity,
    });
    const usd = (value: number) =>
        value.toLocaleString(locale, {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 3,
        });
    return (
        <div className="bg-muted grid gap-1 rounded-2xl px-4 py-3">
            <p aria-live="polite" className="font-semibold">
                {estimate.data
                    ? t('cost', {
                          expected: usd(estimate.data.expected),
                          most: usd(estimate.data.most),
                      })
                    : t(estimate.isError ? 'costUnknown' : 'costBusy')}
            </p>
            <p className="text-muted-foreground text-sm font-semibold">
                {children}
            </p>
        </div>
    );
}
