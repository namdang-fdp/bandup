'use client';

import { Peek } from '@doan-labs/peek';
import { ChevronLeft, ChevronRight, Ellipsis } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Member, Role, SecurityAction } from '../api/admin';
import { useAccount } from '@/lib/auth/use-account';
import { useUserPlans, type UserPlan } from '@/lib/billing/admin';
import { useChangeRole, useUsers } from '../hooks/use-admin';
import { useToast } from '../hooks/use-toast';
import { AdminPlanDialog } from './admin-plan-dialog';
import { AdminSecurityDialog } from './admin-security-dialog';
import { FormError } from '@/components/form-error';
import { Workspace } from '@/components/workspace';

const pageSize = 20;

/** Nothing for a deleted account, or for an administrator until that role is revoked. */
function securityActions({ status, roles }: Member): SecurityAction[] {
    if (status === 'DELETED' || roles.includes('ADMIN')) return [];
    return [
        status === 'SUSPENDED' ? 'UNLOCK' : 'LOCK',
        'REVOKE_SESSIONS',
        'RESET_TWO_FACTOR',
    ];
}

export function AdminUsers() {
    const t = useTranslations('identity');
    const billing = useTranslations('adminBilling');
    const toast = useToast();
    const locale = useLocale();
    const message = useErrorMessage();
    const { session } = useAccount();
    const [page, setPage] = useState(0);
    const allowed = session.permissions.includes('user:manage');
    const list = useUsers(session.id, page, pageSize, allowed);
    const users = list.data?.data ?? [];
    const total = list.data?.meta.total ?? 0;
    const managesPlans = session.permissions.includes('billing:manage');
    const plans = useUserPlans(
        users.map(({ id }) => id),
        managesPlans,
    );
    const [planned, plan] = useState<{ user: Member; plan: UserPlan } | null>(
        null,
    );
    const [selected, select] = useState<Member | null>(null);
    const [security, secure] = useState<{
        user: Member;
        action: SecurityAction;
    } | null>(null);
    const [role, pick] = useState<Role>('CONTENT_REVIEWER');
    const labels: Record<Role, string> = {
        USER: t('learner'),
        CONTENT_REVIEWER: t('reviewer'),
        ADMIN: t('admin'),
    };
    const revokes = !!selected?.roles.includes(role);
    const change = useChangeRole();
    const submit = (user: Member) =>
        change.mutate(
            { userId: user.id, role, revoke: revokes },
            {
                onSuccess: () => {
                    toast.success(revokes ? 'roleRevoked' : 'roleGranted', {
                        role: labels[role],
                        user: user.displayName,
                    });
                    select(null);
                },
            },
        );
    if (!allowed || list.error)
        return (
            <Workspace title={t('usersAndRoles')}>
                <FormError>
                    {list.error ? message(list.error) : t('denied')}
                </FormError>
            </Workspace>
        );
    return (
        <Workspace title={t('usersAndRoles')}>
            <Card className="enter">
                <CardContent className="grid gap-4">
                    <Table className="text-[0.9375rem]">
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('user')}</TableHead>
                                <TableHead>{t('status')}</TableHead>
                                <TableHead>{t('roles')}</TableHead>
                                {managesPlans && (
                                    <TableHead>{billing('plan')}</TableHead>
                                )}
                                <TableHead>{t('created')}</TableHead>
                                <TableHead>{t('actions')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {list.isPending && (
                                <TableRow>
                                    <TableCell colSpan={managesPlans ? 6 : 5}>
                                        <Skeleton className="h-11" />
                                    </TableCell>
                                </TableRow>
                            )}
                            {list.isSuccess && !total && (
                                <TableRow>
                                    <TableCell colSpan={managesPlans ? 6 : 5}>
                                        {t('noUsersYet')}
                                    </TableCell>
                                </TableRow>
                            )}
                            {users.map((user) => (
                                <TableRow key={user.id}>
                                    <TableCell>
                                        <span className="flex items-center gap-3 font-bold">
                                            <Peek
                                                name={user.id}
                                                size={36}
                                                square={false}
                                                title={false}
                                                className="shrink-0"
                                            />
                                            {user.displayName}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        {user.status === 'ACTIVE'
                                            ? t('active')
                                            : user.status === 'DELETED'
                                              ? t('deleted')
                                              : t('suspended')}
                                    </TableCell>
                                    <TableCell>
                                        <span className="flex flex-wrap gap-1.5">
                                            {user.roles.length
                                                ? user.roles.map((code) => (
                                                      <Badge
                                                          key={code}
                                                          variant="secondary"
                                                      >
                                                          {labels[
                                                              code as Role
                                                          ] ?? code}
                                                      </Badge>
                                                  ))
                                                : '—'}
                                        </span>
                                    </TableCell>
                                    {managesPlans && (
                                        <TableCell>
                                            <PlanCell
                                                plan={plans.data?.get(user.id)}
                                                failed={plans.isError}
                                            />
                                        </TableCell>
                                    )}
                                    <TableCell>
                                        <time dateTime={user.createdAt}>
                                            {new Date(
                                                user.createdAt,
                                            ).toLocaleDateString(locale)}
                                        </time>
                                    </TableCell>
                                    <TableCell>
                                        <span className="flex items-center gap-1">
                                            {user.id === session.id && t('you')}
                                            {(user.id !== session.id ||
                                                plans.data?.has(user.id)) && (
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={`${t('actions')}: ${user.displayName}`}
                                                        >
                                                            <Ellipsis />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        {plans.data?.has(
                                                            user.id,
                                                        ) && (
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    plan({
                                                                        user,
                                                                        plan: plans.data.get(
                                                                            user.id,
                                                                        )!,
                                                                    })
                                                                }
                                                            >
                                                                {billing(
                                                                    'editPlan',
                                                                )}
                                                            </DropdownMenuItem>
                                                        )}
                                                        {user.id !==
                                                            session.id && (
                                                            <>
                                                                <DropdownMenuItem
                                                                    onSelect={() => {
                                                                        pick(
                                                                            'CONTENT_REVIEWER',
                                                                        );
                                                                        change.reset();
                                                                        select(
                                                                            user,
                                                                        );
                                                                    }}
                                                                >
                                                                    {t(
                                                                        'editRoles',
                                                                    )}
                                                                </DropdownMenuItem>
                                                                {securityActions(
                                                                    user,
                                                                ).length >
                                                                    0 && (
                                                                    <DropdownMenuSeparator />
                                                                )}
                                                                {securityActions(
                                                                    user,
                                                                ).map(
                                                                    (
                                                                        action,
                                                                    ) => (
                                                                        <DropdownMenuItem
                                                                            key={
                                                                                action
                                                                            }
                                                                            onSelect={() =>
                                                                                secure(
                                                                                    {
                                                                                        user,
                                                                                        action,
                                                                                    },
                                                                                )
                                                                            }
                                                                        >
                                                                            {t(
                                                                                `securityActions.${action}.title`,
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                    ),
                                                                )}
                                                            </>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            )}
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    <div className="flex items-center justify-end gap-3">
                        <Button
                            variant="outline"
                            size="icon"
                            disabled={!page}
                            aria-label={t('previousPage')}
                            onClick={() => setPage(page - 1)}
                        >
                            <ChevronLeft />
                        </Button>
                        <span aria-live="polite" className="tabular-nums">
                            {page + 1} /{' '}
                            {Math.max(1, Math.ceil(total / pageSize))}
                        </span>
                        <Button
                            variant="outline"
                            size="icon"
                            disabled={(page + 1) * pageSize >= total}
                            aria-label={t('nextPage')}
                            onClick={() => setPage(page + 1)}
                        >
                            <ChevronRight />
                        </Button>
                    </div>
                </CardContent>
            </Card>
            <Dialog
                open={!!selected}
                onOpenChange={(open) =>
                    !open && !change.isPending && select(null)
                }
            >
                <DialogContent closeLabel={t('close')}>
                    <DialogHeader>
                        <DialogTitle>
                            {t('editRoles')} · {selected?.displayName}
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
                    <FormError>
                        {change.error && message(change.error)}
                    </FormError>
                    <MorphButton
                        phase={change.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                        onClick={() => selected && submit(selected)}
                    >
                        {revokes ? t('revokeRole') : t('grantRole')} ·{' '}
                        {labels[role]}
                    </MorphButton>
                </DialogContent>
            </Dialog>
            <Dialog
                open={!!security}
                onOpenChange={(open) => !open && secure(null)}
            >
                <DialogContent closeLabel={t('close')}>
                    {security && (
                        <AdminSecurityDialog
                            {...security}
                            onDone={() => {
                                toast.success(security.action, {
                                    user: security.user.displayName,
                                });
                                secure(null);
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>
            <Dialog
                open={!!planned}
                onOpenChange={(open) => !open && plan(null)}
            >
                <DialogContent closeLabel={t('close')}>
                    {planned && (
                        <AdminPlanDialog
                            {...planned}
                            onDone={(granted) => {
                                toast.success(
                                    granted ? 'planGranted' : 'planTaken',
                                    { user: planned.user.displayName },
                                );
                                plan(null);
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </Workspace>
    );
}

function PlanCell({ plan, failed }: { plan?: UserPlan; failed: boolean }) {
    const t = useTranslations('adminBilling');
    const locale = useLocale();
    if (!plan) return failed ? '—' : <Skeleton className="h-5 w-16" />;
    if (plan.planCode === 'FREE') return t('free');
    return (
        <>
            <span className="block font-bold">{plan.planName}</span>
            {plan.endsAt && (
                <span className="text-muted-foreground">
                    {t('until', {
                        date: new Date(plan.endsAt).toLocaleDateString(locale),
                    })}
                </span>
            )}
        </>
    );
}
