import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Sticker } from '@/components/sticker';
import { MorphButton } from '@/components/ui/morph-button';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { WelcomeScreen } from '@/components/welcome-screen';
import { useMark } from '@/lib/auth/profile';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { PlacementPart } from '../api/attempts';
import { usePlacement, useStartPlacement } from '../hooks/use-placement';

const pictures = { TEST: 'target', SCORES: 'medal', LATER: 'flame' } as const;
type Choice = keyof typeof pictures;

/** Where the learner stands: the quick test, the scores of an earlier exam, or neither. */
export function WelcomeStart({
    scores,
    onBack,
    onLater,
}: {
    /** The form for earlier scores. It goes on by itself. */
    scores: ReactNode;
    onBack: () => void;
    onLater: () => void;
}) {
    const t = useTranslations('welcome.start');
    const { targetExam } = useAccount().profile;
    const placement = usePlacement();
    return (
        <WelcomeScreen
            step={4}
            line={t('line')}
            title={t('title')}
            onBack={onBack}
        >
            {placement.isPending ? (
                <Skeleton aria-busy className="h-60 rounded-2xl" />
            ) : (
                <Choices
                    // The score of the test is one of VSTEP, which says little about IELTS.
                    parts={
                        targetExam === 'IELTS'
                            ? []
                            : // Without an answer there are still the other two ways on.
                              (placement.data?.parts.filter(({ status }) =>
                                  ['READY', 'IN_PROGRESS'].includes(status),
                              ) ?? [])
                    }
                    scores={scores}
                    onLater={onLater}
                />
            )}
        </WelcomeScreen>
    );
}

function Choices({
    parts,
    scores,
    onLater,
}: {
    /** What is left of the quick test. */
    parts: PlacementPart[];
    scores: ReactNode;
    onLater: () => void;
}) {
    const t = useTranslations('welcome');
    const content = useTranslations('content');
    const placement = useTranslations('placement.test');
    const message = useErrorMessage();
    const mark = useMark();
    const start = useStartPlacement();
    const opening = start.isPending || start.isSuccess;
    const [choice, choose] = useState<Choice | ''>(parts.length ? 'TEST' : '');
    const choices: Choice[] = ['SCORES', 'LATER'];
    if (parts.length) choices.unshift('TEST');
    const about = {
        TEST: t('start.TEST.text', {
            skills: parts
                .map(({ skill }) => content(`skill.${skill}`))
                .join(', '),
            minutes: Math.max(
                1,
                Math.round(
                    parts.reduce(
                        (sum, { durationSeconds }) => sum + durationSeconds,
                        0,
                    ) / 60,
                ),
            ),
        }),
        SCORES: t('start.SCORES.text'),
        LATER: t('start.LATER.text'),
    };
    return (
        <>
            <ToggleGroup
                type="single"
                aria-label={t('start.title')}
                className="grid w-full gap-3"
                value={choice}
                onValueChange={(next) => next && choose(next as Choice)}
            >
                {choices.map((name) => (
                    <ToggleGroupItem
                        key={name}
                        value={name}
                        className="border-input bg-card hover:border-ring hover:bg-accent hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-brand-soft data-[state=on]:text-foreground h-auto w-full justify-start gap-4 rounded-2xl border-2 px-4 py-3 text-left whitespace-normal first:rounded-2xl last:rounded-2xl"
                    >
                        <Sticker
                            name={pictures[name]}
                            className="size-12 shrink-0"
                        />
                        <span className="grid min-w-0">
                            <span className="font-heading text-xl leading-tight font-extrabold">
                                {t(`start.${name}.title`)}
                            </span>{' '}
                            <span className="text-muted-foreground text-sm font-semibold">
                                {about[name]}
                            </span>
                        </span>
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
            {choice === 'SCORES' ? (
                <div className="enter">{scores}</div>
            ) : (
                <>
                    <FormError>{start.error && message(start.error)}</FormError>
                    <MorphButton
                        size="lg"
                        className="mt-auto"
                        disabled={!choice}
                        phase={opening ? 'busy' : 'idle'}
                        busyLabel={placement('starting')}
                        onClick={() => {
                            if (choice === 'LATER') onLater();
                            else
                                start.mutate(parts[0].skill, {
                                    onSuccess: () => mark('START'),
                                });
                        }}
                    >
                        {t('next')}
                    </MorphButton>
                </>
            )}
        </>
    );
}
