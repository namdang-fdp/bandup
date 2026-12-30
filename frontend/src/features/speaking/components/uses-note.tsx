import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ClaimFreeAi } from '@/components/claim-free-ai';
import { useExamText } from '@/components/exam/exam-labels';
import { Note } from '@/components/note';
import { useNextSpeaking } from '@/lib/achievements/use-next-speaking';
import { useFeatureUses } from '@/lib/billing/use-my-plan';
import { useOpen } from '@/lib/control/use-pulse';

/** What the plan allows. Plans without whole sessions have one part to try. */
export function useSpeakingUses() {
    const live = useFeatureUses('AI_SPEAKING_LIVE');
    const trial = useFeatureUses('AI_SPEAKING_TRIAL');
    const open = useOpen('SPEAKING_ROOM');
    const trying = live.uses?.status === 'LOCKED';
    const uses = trying ? trial.uses : live.uses;
    return {
        uses,
        trying,
        open,
        blocked: !open || (!!uses && uses.status !== 'AVAILABLE'),
    };
}

/** What earns one more session, for plans that only have trials. */
function useGoal(enabled: boolean) {
    const t = useTranslations('speaking.setup.goal');
    const next = useNextSpeaking(enabled);
    return next && isGoal(next.kind)
        ? t(next.kind, { progress: next.progress, target: next.target })
        : null;
}
const isGoal = (kind: string): kind is 'STREAK' | 'TESTS' | 'XP' =>
    ['STREAK', 'TESTS', 'XP'].includes(kind);

/** Why no session can begin now, or what is left of the trials. */
export function UsesNote() {
    const t = useTranslations('speaking.setup');
    const text = useExamText();
    const { uses, trying, open, blocked } = useSpeakingUses();
    const goal = useGoal(
        open && trying && !!uses && uses.status !== 'CLAIM_REQUIRED',
    );
    if (!open) return <Note title={t('closedTitle')}>{t('closedText')}</Note>;
    if (!uses) return null;
    if (!blocked)
        return trying ? (
            <p className="text-muted-foreground font-semibold text-pretty">
                {t('left', { count: uses.left })}
                {goal && ` · ${goal}`}
            </p>
        ) : null;
    if (uses.status === 'CLAIM_REQUIRED')
        return (
            <ClaimFreeAi>
                <Note title={t('claimTitle')}>{t('claimText')}</Note>
            </ClaimFreeAi>
        );
    return (
        <Note title={t('usedTitle')}>
            {uses.status === 'EXHAUSTED' && uses.resetsAt
                ? t('usedText', { date: text.date(uses.resetsAt) })
                : goal
                  ? `${goal[0].toUpperCase()}${goal.slice(1)}.`
                  : t('lockedText')}{' '}
            <Link
                href="/account/plan"
                className="text-brand-text font-bold underline"
            >
                {t('plan')}
            </Link>
        </Note>
    );
}
