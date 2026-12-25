import {
    Ban,
    Check,
    UserRoundMinus,
    UserRoundPlus,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { useAccount } from '@/lib/auth/use-account';
import type { Friend, FriendAction } from '../api/friends';
import { useChangeFriend } from '../hooks/use-friends';

type Label =
    | 'request'
    | 'accept'
    | 'decline'
    | 'cancel'
    | 'unfriend'
    | 'block'
    | 'unblock';
type Step = { label: Label; action: FriendAction; icon: LucideIcon };

const steps: Record<Friend['relation'], Step[]> = {
    NONE: [{ label: 'request', action: 'request', icon: UserRoundPlus }],
    SENT: [{ label: 'cancel', action: 'remove', icon: X }],
    RECEIVED: [
        { label: 'accept', action: 'accept', icon: Check },
        { label: 'decline', action: 'remove', icon: X },
    ],
    FRIENDS: [{ label: 'unfriend', action: 'remove', icon: UserRoundMinus }],
    BLOCKED: [{ label: 'unblock', action: 'unblock', icon: Ban }],
};
const blockStep: Step = { label: 'block', action: 'block', icon: Ban };

/** The buttons for what a learner is to the reader. */
export function FriendActions({
    friend: { id, displayName: name, relation },
    withBlock = false,
}: {
    friend: Pick<Friend, 'id' | 'displayName' | 'relation'>;
    withBlock?: boolean;
}) {
    const t = useTranslations('community');
    const { profile } = useAccount();
    const change = useChangeFriend();
    const [asking, ask] = useState<'unfriend' | 'block' | null>(null);
    const opener = useRef<HTMLElement>(null);
    const run = (action: FriendAction) => change.mutate({ id, action });
    const shown = [
        // Whoever is hidden can only step back.
        ...steps[relation].filter(
            ({ action }) =>
                profile.visible ||
                (action !== 'request' && action !== 'accept'),
        ),
        ...(withBlock && relation !== 'BLOCKED' ? [blockStep] : []),
    ];
    return (
        <>
            {shown.map(({ label, action, icon: Icon }, i) => (
                <MorphButton
                    // By place: a button that changes its meaning keeps the focus.
                    key={label.endsWith('block') ? 'block' : i}
                    variant={
                        action === 'request' || action === 'accept'
                            ? 'default'
                            : 'outline'
                    }
                    aria-label={t('about', {
                        action: t(`action.${label}`),
                        name,
                    })}
                    phase={
                        change.isPending && change.variables.action === action
                            ? 'busy'
                            : 'idle'
                    }
                    busyLabel={t('action.busy')}
                    onClick={({ currentTarget }) => {
                        if (change.isPending) return;
                        opener.current = currentTarget;
                        if (label === 'unfriend' || label === 'block')
                            ask(label);
                        else run(action);
                    }}
                >
                    <Icon aria-hidden />
                    {t(`action.${label}`)}
                </MorphButton>
            ))}
            {asking && (
                <AlertDialog open onOpenChange={() => ask(null)}>
                    <AlertDialogContent
                        // Radix only knows the way back to a trigger, and there is none.
                        onCloseAutoFocus={() => opener.current?.focus()}
                    >
                        <AlertDialogHeader>
                            <AlertDialogTitle className="break-words">
                                {t(`${asking}.title`, { name })}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t(`${asking}.text`)}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    run(asking === 'block' ? 'block' : 'remove')
                                }
                            >
                                {t(`action.${asking}`)}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </>
    );
}
