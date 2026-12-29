import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useBuyers } from '@/lib/billing/admin';
import type { AdminAction } from '../api/admin';
import { useFormats } from '../utils/format';

const known = [
    'FEATURE_LEVEL',
    'FEATURE_PERSON_ADDED',
    'FEATURE_PERSON_REMOVED',
    'SETTING',
    'ANNOUNCEMENT',
    'ANNOUNCEMENT_WITHDRAWN',
    'PLAN_GRANTED',
    'PLAN_REVOKED',
    'USES_GIVEN',
    'USES_WITHDRAWN',
    'ORDER_REFUNDED',
    'ORDER_CHECKED',
    'ROLE_GRANTED',
    'ROLE_REVOKED',
    'ACCOUNT_LOCK',
    'ACCOUNT_UNLOCK',
    'ACCOUNT_REVOKE_SESSIONS',
    'ACCOUNT_RESET_TWO_FACTOR',
    'ACCOUNT_ERASE',
    'ACCOUNT_ERASE_CANCEL',
    'ACCOUNT_ERASE_RETRY',
    'JOB_RETRIED',
    'JOB_DISMISSED',
    'PART_UPDATED',
] as const;

/** Codes in a note of the history, in the words the other pages use for them. */
function useDetail() {
    const t = useTranslations('admin');
    const people = useTranslations('admin.people');
    const billing = useTranslations('billing.features');
    return (detail: string) =>
        detail.replace(/[A-Z][A-Z_]{2,}/g, (code) => {
            for (const key of [
                `features.name.${code}`,
                `features.level.${code}`,
                `limit.name.${code}`,
            ])
                if (t.has(key as 'features.level.OFF'))
                    return t(key as 'features.level.OFF');
            if (people.has(`role.${code}` as 'role.ADMIN'))
                return people(`role.${code}` as 'role.ADMIN');
            const use = `${code}.name` as 'AI_WRITING_GRADING.name';
            return billing.has(use) ? billing(use) : code;
        });
}

/** What administrators did: who, what, to whom. */
export function Actions({ actions }: { actions: AdminAction[] }) {
    const t = useTranslations('admin.action');
    const { time } = useFormats();
    const detailOf = useDetail();
    const ids = actions.flatMap(({ actorId, targetId, action }) => [
        actorId,
        // The target of these is a piece of work or a test and not a person.
        ...(targetId && !/^(JOB|PART)_/.test(action) ? [targetId] : []),
    ]);
    const names = useBuyers([...new Set(ids)].sort(), true);
    return (
        <ol className="grid divide-y">
            {actions.map(
                ({ id, action, actorId, targetId, detail, createdAt }) => {
                    const what = known.find((one) => one === action);
                    const whom = targetId && names.data?.get(targetId);
                    return (
                        <li
                            key={id}
                            className="grid gap-x-6 py-3 first:pt-0 last:pb-0 md:grid-cols-[9rem_minmax(0,1fr)]"
                        >
                            <time
                                dateTime={createdAt}
                                className="text-muted-foreground font-medium tabular-nums"
                            >
                                {time(createdAt)}
                            </time>
                            <div className="min-w-0">
                                <p className="font-bold">
                                    {what ? t(what) : action}
                                    {whom && (
                                        <>
                                            {' · '}
                                            <Link
                                                href={`/admin/users/${targetId}`}
                                                className="text-brand-text underline-offset-4 hover:underline"
                                            >
                                                {whom}
                                            </Link>
                                        </>
                                    )}
                                </p>
                                <p className="text-muted-foreground font-medium break-words">
                                    {[
                                        detail && detailOf(detail),
                                        t('by', {
                                            name:
                                                names.data?.get(actorId) ?? '…',
                                        }),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </div>
                        </li>
                    );
                },
            )}
        </ol>
    );
}
