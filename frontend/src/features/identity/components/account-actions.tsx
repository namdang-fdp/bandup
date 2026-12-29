'use client';

import { Ellipsis } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useAccount } from '@/lib/auth/use-account';
import { useUserPlans } from '@/lib/billing/admin';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Member, Role, SecurityAction } from '../api/admin';
import { useChangeRole, useErasure, useMember } from '../hooks/use-admin';
import { useToast } from '../hooks/use-toast';
import { AdminPlanDialog } from './admin-plan-dialog';
import { AdminSecurityDialog } from './admin-security-dialog';
import { EraseDialog } from './erase-dialog';

/** Nothing for a deleted account, or for an administrator until that role is revoked. */
function securityActions({ status, roles }: Member): SecurityAction[] {
    if (status === 'DELETED' || roles.includes('ADMIN')) return [];
    return [
        status === 'SUSPENDED' ? 'UNLOCK' : 'LOCK',
        'REVOKE_SESSIONS',
        'RESET_TWO_FACTOR',
    ];
}

/** Plan, roles and safety of one account. */
export function AccountActions({ userId }: { userId: string }) {
    const t = useTranslations('identity');
    const billing = useTranslations('adminBilling');
    const toast = useToast();
    const message = useErrorMessage();
    const { session } = useAccount();
    const { data: user } = useMember(userId);
    const plans = useUserPlans(
        [userId],
        session.permissions.includes('billing:manage'),
    );
    const plan = plans.data?.get(userId);
    const erasure = useErasure(userId);
    const [open, setOpen] = useState<
        'plan' | 'roles' | 'erase' | SecurityAction
    >();
    const close = () => setOpen(undefined);
    if (!user) return null;
    const own = user.id === session.id;
    // The server takes no other action while a deletion waits or runs.
    const pending = ['WAITING', 'RUNNING', 'FAILED'].includes(
        erasure.data?.status ?? '',
    );
    const actions = own || pending ? [] : securityActions(user);
    return (
        <>
            {plan && (
                <Button variant="outline" onClick={() => setOpen('plan')}>
                    {billing('editPlan')}
                </Button>
            )}
            {!own && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label={`${t('actions')}: ${user.displayName}`}
                        >
                            <Ellipsis />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setOpen('roles')}>
                            {t('editRoles')}
                        </DropdownMenuItem>
                        {actions.length > 0 && <DropdownMenuSeparator />}
                        {actions.map((action) => (
                            <DropdownMenuItem
                                key={action}
                                onSelect={() => setOpen(action)}
                            >
                                {t(`securityActions.${action}.title`)}
                            </DropdownMenuItem>
                        ))}
                        {actions.length > 0 && (
                            <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => setOpen('erase')}
                            >
                                {t('erasure.order')}
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
            <Dialog open={!!open} onOpenChange={(next) => !next && close()}>
                <DialogContent closeLabel={t('close')}>
                    {open === 'plan' && plan && (
                        <AdminPlanDialog
                            user={user}
                            plan={plan}
                            onDone={(granted) => {
                                toast.success(
                                    granted ? 'planGranted' : 'planTaken',
                                    { user: user.displayName },
                                );
                                close();
                            }}
                        />
                    )}
                    {open === 'roles' && (
                        <Roles user={user} onDone={close} message={message} />
                    )}
                    {open === 'erase' && (
                        <EraseDialog
                            user={user}
                            onDone={() => {
                                toast.success('erasureOrdered', {
                                    user: user.displayName,
                                });
                                close();
                            }}
                        />
                    )}
                    {open &&
                        open !== 'plan' &&
                        open !== 'roles' &&
                        open !== 'erase' && (
                            <AdminSecurityDialog
                                user={user}
                                action={open}
                                onDone={() => {
                                    toast.success(open, {
                                        user: user.displayName,
                                    });
                                    close();
                                }}
                            />
                        )}
                </DialogContent>
            </Dialog>
        </>
    );
}

function Roles({
    user,
    onDone,
    message,
}: {
    user: Member;
    onDone: () => void;
    message: (error: unknown) => string;
}) {
    const t = useTranslations('identity');
    const toast = useToast();
    const change = useChangeRole();
    const [role, pick] = useState<Role>('CONTENT_REVIEWER');
    const labels: Record<Role, string> = {
        USER: t('learner'),
        CONTENT_REVIEWER: t('reviewer'),
        ADMIN: t('admin'),
    };
    const revokes = user.roles.includes(role);
    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {t('editRoles')} · {user.displayName}
                </DialogTitle>
                <DialogDescription>
                    {t('changeOneRoleAtATime')}
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
                <Label htmlFor="role">{t('role')}</Label>
                <Select
                    value={role}
                    onValueChange={(next) => pick(next as Role)}
                >
                    <SelectTrigger id="role" className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.entries(labels).map(([code, label]) => (
                            <SelectItem key={code} value={code}>
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <FormError>{change.error && message(change.error)}</FormError>
            <MorphButton
                phase={change.isPending ? 'busy' : 'idle'}
                busyLabel={t('saving')}
                onClick={() =>
                    change.mutate(
                        { userId: user.id, role, revoke: revokes },
                        {
                            onSuccess: () => {
                                toast.success(
                                    revokes ? 'roleRevoked' : 'roleGranted',
                                    {
                                        role: labels[role],
                                        user: user.displayName,
                                    },
                                );
                                onDone();
                            },
                        },
                    )
                }
            >
                {revokes ? t('revokeRole') : t('grantRole')} · {labels[role]}
            </MorphButton>
        </>
    );
}
