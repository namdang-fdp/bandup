'use client';

import { ClipboardCheck, MessageCircle, Mic, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ClaimFreeAi } from '@/components/claim-free-ai';
import { chip, IconTile, useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import { useFeatureUses } from '@/lib/billing/use-my-plan';
import { minutesOf } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { StartSession } from '../api/speaking';
import { useExaminers } from '../hooks/use-examiners';
import {
    useSpeakingTest,
    useSpeakingTests,
    useStartSession,
} from '../hooks/use-sessions';
import { usePreferences } from '../utils/preferences';
import { voiceOf } from '../utils/voices';
import { History } from './history';
import { MicCheck } from './mic-check';

type Mode = StartSession['mode'];

/** Everything to choose before the room opens, and the sessions before this one. */
export function Setup() {
    const t = useTranslations('speaking');
    const tests = useSpeakingTests();
    return (
        <Workspace
            title={t('title')}
            description={t('text')}
            actions={
                <Button variant="outline" asChild>
                    <Link href="/speaking/examiners">
                        <UserPlus aria-hidden />
                        {t('examiners.title')}
                    </Link>
                </Button>
            }
        >
            <ListState query={tests}>
                {(found) =>
                    found.length ? (
                        <Choices tests={found} />
                    ) : (
                        <Card className="items-center gap-2 px-6 py-12 text-center">
                            <h2 className="text-2xl">
                                {t('setup.emptyTitle')}
                            </h2>
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('setup.emptyText')}
                            </p>
                        </Card>
                    )
                }
            </ListState>
            <History />
        </Workspace>
    );
}

function Choices({
    tests,
}: {
    tests: { id: string; title: string; examCode: string }[];
}) {
    const t = useTranslations('speaking.setup');
    const text = useExamText();
    const message = useErrorMessage();
    const wanted = useSearchParams().get('test');
    const goal = useAccount().profile.targetExam;
    const [mode, setMode] = useState<Mode>('PRACTICE');
    const [testId, setTestId] = useState(
        () =>
            (
                tests.find(({ id }) => id === wanted) ??
                tests.find(({ examCode }) => examCode === goal) ??
                tests[0]
            ).id,
    );
    /** Empty for the whole test. */
    const [sectionId, setSectionId] = useState('');
    const { captions, setCaptions, examinerId, setExaminer } = usePreferences();
    const examiners = useExaminers();
    const test = useSpeakingTest(testId);
    const start = useStartSession();

    const live = useFeatureUses('AI_SPEAKING_LIVE');
    const trial = useFeatureUses('AI_SPEAKING_TRIAL');
    /** Plans without whole sessions have one part to try. */
    const trying = live.uses?.status === 'LOCKED';
    const uses = trying ? trial.uses : live.uses;

    const sections = (test.data?.sections ?? []).filter(
        ({ skill }) => skill === 'SPEAKING',
    );
    const chosen =
        sections.find(({ id }) => id === sectionId)?.id ??
        (trying ? sections[0]?.id : '');
    const seconds = sections
        .filter(({ id }) => !chosen || id === chosen)
        .reduce(
            (sum, { partCode, durationSeconds }) =>
                sum +
                (durationSeconds ??
                    minutesOf(test.data!.examCode, partCode) * 60),
            0,
        );
    // A face that was deleted, or is still in Blender, is nobody to talk to.
    const ready = (examiners.data?.examiners ?? []).filter(
        ({ status }) => status === 'READY',
    );
    const examiner =
        ready.find(({ id }) => id === examinerId) ??
        (examinerId === null ? ready[0] : undefined);

    const running =
        start.error instanceof ApiError &&
        start.error.code === 'SPEAKING_RUNNING'
            ? (start.error.details as { sessionId?: string } | undefined)
                  ?.sessionId
            : undefined;
    const blocked = uses && uses.status !== 'AVAILABLE';

    return (
        <div className="grid gap-5">
            <RadioGroup
                value={mode}
                onValueChange={(next) => setMode(next as Mode)}
                aria-label={t('mode')}
                className="grid gap-5 md:grid-cols-2"
            >
                <ModeCard
                    value="PRACTICE"
                    on={mode === 'PRACTICE'}
                    icon={
                        <IconTile
                            icon={MessageCircle}
                            color="bg-skill-speaking-soft text-skill-speaking"
                        />
                    }
                    title={t('practice')}
                    text={t('practiceText')}
                />
                <ModeCard
                    value="EXAM"
                    on={mode === 'EXAM'}
                    icon={
                        <IconTile
                            icon={ClipboardCheck}
                            color="bg-success-soft text-success"
                        />
                    }
                    title={t('exam')}
                    text={t('examText')}
                />
            </RadioGroup>

            <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
                <Card className="gap-5 px-6">
                    <div className="grid gap-2">
                        <Label
                            htmlFor="speaking-test"
                            className="font-extrabold"
                        >
                            {t('test')}
                        </Label>
                        <Select
                            value={testId}
                            onValueChange={(next) => {
                                setTestId(next);
                                setSectionId('');
                            }}
                        >
                            <SelectTrigger
                                id="speaking-test"
                                className="h-12! w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {tests.map(({ id, title, examCode }) => (
                                    <SelectItem key={id} value={id}>
                                        {examCode} · {title}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-2">
                        <p id="speaking-parts" className="font-extrabold">
                            {t('parts')}
                        </p>
                        <ToggleGroup
                            type="single"
                            value={chosen || 'ALL'}
                            onValueChange={(next) =>
                                next && setSectionId(next === 'ALL' ? '' : next)
                            }
                            aria-labelledby="speaking-parts"
                            aria-busy={test.isPending}
                            className="min-h-10 flex-wrap justify-start gap-2"
                        >
                            {!trying && sections.length > 1 && (
                                <ToggleGroupItem value="ALL" className={chip}>
                                    {t('allParts', { count: sections.length })}
                                </ToggleGroupItem>
                            )}
                            {sections.map(({ id, partCode }) => (
                                <ToggleGroupItem
                                    key={id}
                                    value={id}
                                    className={chip}
                                >
                                    {text.part(partCode, false)}
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                        <p className="text-muted-foreground text-sm font-semibold">
                            {seconds > 0 &&
                                t(mode === 'EXAM' ? 'length' : 'lengthOpen', {
                                    minutes: Math.round(seconds / 60),
                                })}{' '}
                            {t('estimate')}
                        </p>
                    </div>
                    <div className="grid gap-2">
                        <p id="speaking-examiner" className="font-extrabold">
                            {t('examiner')}
                        </p>
                        <ToggleGroup
                            type="single"
                            value={examiner?.id ?? 'BU'}
                            onValueChange={(next) => next && setExaminer(next)}
                            aria-labelledby="speaking-examiner"
                            className="flex-wrap justify-start gap-2"
                        >
                            {ready.map(({ id, name, voice }) => {
                                const accent = voiceOf(voice)?.accent;
                                return (
                                    <ToggleGroupItem
                                        key={id}
                                        value={id}
                                        className={chip}
                                    >
                                        {name}
                                        {accent && (
                                            <span className="font-semibold opacity-80">
                                                {t(`accent.${accent}`)}
                                            </span>
                                        )}
                                    </ToggleGroupItem>
                                );
                            })}
                            <ToggleGroupItem value="BU" className={chip}>
                                {t('bu')}
                            </ToggleGroupItem>
                        </ToggleGroup>
                    </div>
                </Card>

                <Card className="gap-5 px-6">
                    <h2 className="font-sans text-lg font-extrabold">
                        {t('micTitle')}
                    </h2>
                    <MicCheck />
                    <Label className="min-h-11 cursor-pointer gap-3 text-base leading-normal font-semibold select-auto">
                        <Checkbox
                            checked={captions}
                            onCheckedChange={(on) => setCaptions(on === true)}
                            className="size-6 rounded-lg border-2"
                        />
                        {t('captions')}
                    </Label>
                    <p className="text-muted-foreground border-t pt-4 text-sm font-semibold text-pretty">
                        {t.rich('privacy', {
                            link: (chunks) => (
                                <Link
                                    href="/privacy"
                                    className="text-brand-text font-bold underline"
                                >
                                    {chunks}
                                </Link>
                            ),
                        })}
                    </p>
                </Card>
            </div>

            {running ? (
                <Note title={t('runningTitle')}>
                    <Link
                        href={`/speaking/${running}/room`}
                        className="text-brand-text font-bold underline"
                    >
                        {t('runningBack')}
                    </Link>
                </Note>
            ) : (
                <FormError>{start.error && message(start.error)}</FormError>
            )}
            {uses?.status === 'CLAIM_REQUIRED' ? (
                <ClaimFreeAi>
                    <Note title={t('claimTitle')}>{t('claimText')}</Note>
                </ClaimFreeAi>
            ) : (
                blocked && (
                    <Note title={t('usedTitle')}>
                        {uses.status === 'EXHAUSTED' && uses.resetsAt
                            ? t('usedText', { date: text.date(uses.resetsAt) })
                            : t('lockedText')}{' '}
                        <Link
                            href="/account/plan"
                            className="text-brand-text font-bold underline"
                        >
                            {t('plan')}
                        </Link>
                    </Note>
                )
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-muted-foreground font-semibold">
                    {uses?.status === 'AVAILABLE' &&
                        t(trying ? 'trialLeft' : 'left', {
                            left: uses.left,
                            quota: uses.quota,
                        })}
                </p>
                <MorphButton
                    size="lg"
                    className="max-md:w-full"
                    disabled={!sections.length || blocked}
                    phase={start.isPending || start.isSuccess ? 'busy' : 'idle'}
                    busyLabel={t('entering')}
                    onClick={() =>
                        start.mutate({
                            testId,
                            sectionIds: chosen ? [chosen] : null,
                            mode,
                            examinerId: examiner?.id ?? null,
                        })
                    }
                >
                    <Mic aria-hidden className="size-5" />
                    {t('enter')}
                </MorphButton>
            </div>
        </div>
    );
}

function ModeCard({
    value,
    on,
    icon,
    title,
    text,
}: {
    value: Mode;
    on: boolean;
    icon: ReactNode;
    title: string;
    text: string;
}) {
    return (
        <Label
            className={cn(
                'bg-card grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 rounded-3xl border-[3px] border-transparent px-6 py-5 shadow-sm transition-colors select-auto',
                on && 'border-skill-speaking',
            )}
        >
            {icon}
            <span className="font-heading text-xl font-extrabold">{title}</span>
            <RadioGroupItem
                value={value}
                className="size-6 border-2 [&_svg]:size-3"
            />
            <span className="text-muted-foreground col-span-full leading-normal font-medium text-pretty">
                {text}
            </span>
        </Label>
    );
}
