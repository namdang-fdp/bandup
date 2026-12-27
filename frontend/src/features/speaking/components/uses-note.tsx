import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ClaimFreeAi } from '@/components/claim-free-ai';
import { useExamText } from '@/components/exam/exam-labels';
import { Note } from '@/components/note';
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

/** Why no session can begin now. Nothing while one can. */
export function UsesNote() {
    const t = useTranslations('speaking.setup');
    const text = useExamText();
    const { uses, open, blocked } = useSpeakingUses();
    if (!open) return <Note title={t('closedTitle')}>{t('closedText')}</Note>;
    if (!uses || !blocked) return null;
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
