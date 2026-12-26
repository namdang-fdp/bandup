'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy, KeyRound, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Token } from '../api/tokens';
import { useToast } from '../hooks/use-toast';
import { useCreateToken, useRevokeToken, useTokens } from '../hooks/use-tokens';
import { IdentityForm, TextField } from './form-fields';
import { SettingsTabs } from './settings-tabs';

const lifetimes = ['30', '90', '365'];
const schema = z.object({
    name: z.string().trim().min(1, 'tokenName').max(60, 'tokenName'),
    days: z.enum(lifetimes),
    bulk: z.boolean(),
});

/** Keys for scripts and agents that send content (BAND-100). */
export function Tokens() {
    const t = useTranslations('identity');
    const { session } = useAccount();
    const tokens = useTokens(session.id);
    const [creating, create] = useState(false);
    const [secret, show] = useState<string | null>(null);
    const [doomed, doom] = useState<Token | null>(null);
    const start = (
        <Button onClick={() => create(true)}>
            <Plus />
            {t('tokens.new')}
        </Button>
    );
    return (
        <Workspace
            title={t('settings')}
            back={{ href: '/account', text: t('profile') }}
        >
            <SettingsTabs />
            <Card className="enter">
                <CardHeader>
                    <CardTitle>
                        <h2 className="text-2xl">{t('tokens.title')}</h2>
                    </CardTitle>
                    <CardDescription>{t('tokens.text')}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-5">
                    <ListState query={tokens} rows={1}>
                        {(list) =>
                            list.length ? (
                                <ul className="divide-y">
                                    {list.map((token) => (
                                        <Row
                                            key={token.id}
                                            token={token}
                                            onRevoke={() => doom(token)}
                                        />
                                    ))}
                                </ul>
                            ) : (
                                <div className="bg-muted grid gap-1 rounded-2xl px-5 py-6 text-center">
                                    <p className="font-extrabold">
                                        {t('tokens.emptyTitle')}
                                    </p>
                                    <p className="text-muted-foreground text-sm text-pretty">
                                        {t('tokens.emptyText')}
                                    </p>
                                </div>
                            )
                        }
                    </ListState>
                    <div className="flex flex-wrap justify-between gap-3">
                        <div className="flex flex-wrap gap-3">
                            <Button variant="secondary" asChild>
                                <Link href="/account/tokens/connect">
                                    {t('connect.title')}
                                </Link>
                            </Button>
                            <Button variant="ghost" asChild>
                                <Link href="/my/packages">
                                    {t('tokens.toPackages')}
                                </Link>
                            </Button>
                        </div>
                        {start}
                    </div>
                </CardContent>
            </Card>
            <Dialog
                open={creating}
                onOpenChange={(open) => {
                    create(open);
                    if (!open) show(null);
                }}
            >
                <DialogContent
                    closeLabel={t('close')}
                    // Shown once: a stray click or Escape must not lose it.
                    onInteractOutside={(event) =>
                        secret && event.preventDefault()
                    }
                    onEscapeKeyDown={(event) =>
                        secret && event.preventDefault()
                    }
                >
                    {secret ? (
                        <Secret
                            token={secret}
                            onDone={() => {
                                create(false);
                                show(null);
                            }}
                        />
                    ) : (
                        <NewToken onCreated={show} />
                    )}
                </DialogContent>
            </Dialog>
            <RevokeToken token={doomed} onClose={() => doom(null)} />
        </Workspace>
    );
}

function Row({ token, onRevoke }: { token: Token; onRevoke: () => void }) {
    const t = useTranslations('identity.tokens');
    const locale = useLocale();
    const { profile } = useAccount();
    const day = (value: string) =>
        new Date(value).toLocaleString(locale, {
            dateStyle: 'medium',
            timeZone: profile.timezone,
        });
    const expired = new Date(token.expiresAt) < new Date();
    return (
        <li className="flex flex-wrap items-center gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
            <span className="bg-brand-soft text-brand-text grid size-11 shrink-0 place-items-center rounded-2xl">
                <KeyRound aria-hidden className="size-5" />
            </span>
            <div className="min-w-0 flex-1 basis-40">
                <h3 className="flex flex-wrap items-center gap-2 text-base font-extrabold break-all">
                    {token.name}
                    {token.bulk && (
                        <Badge className="bg-warning-soft text-warning">
                            {t('bulk')}
                        </Badge>
                    )}
                    {expired && (
                        <Badge className="bg-muted text-muted-foreground">
                            {t('expired')}
                        </Badge>
                    )}
                </h3>
                <p className="text-muted-foreground text-sm">
                    {[
                        !expired &&
                            t('expiresOn', { date: day(token.expiresAt) }),
                        token.lastUsedAt
                            ? t('usedOn', { date: day(token.lastUsedAt) })
                            : t('neverUsed'),
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
            </div>
            <Button
                variant="ghost"
                className="ml-auto"
                aria-label={`${t('revoke')}: ${token.name}`}
                onClick={onRevoke}
            >
                {t('revoke')}
            </Button>
        </li>
    );
}

function NewToken({ onCreated }: { onCreated: (token: string) => void }) {
    const t = useTranslations('identity.tokens');
    const message = useErrorMessage();
    const { session } = useAccount();
    const create = useCreateToken();
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { name: '', days: '90', bulk: false },
    });
    const { days, bulk } = useWatch({ control: form.control });
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t('new')}</DialogTitle>
                <DialogDescription>{t('newText')}</DialogDescription>
            </DialogHeader>
            <IdentityForm
                form={form}
                onSubmit={(values) =>
                    create.mutate(
                        { ...values, days: Number(values.days) },
                        { onSuccess: ({ token }) => onCreated(token) },
                    )
                }
            >
                <TextField
                    name="name"
                    label={t('name')}
                    maxLength={60}
                    placeholder="Claude Code"
                    autoComplete="off"
                />
                <div className="grid gap-2">
                    <Label htmlFor="days">{t('lifetime')}</Label>
                    <Select
                        value={days}
                        onValueChange={(next) => form.setValue('days', next)}
                    >
                        <SelectTrigger id="days" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {lifetimes.map((count) => (
                                <SelectItem key={count} value={count}>
                                    {t('days', { count: Number(count) })}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                {session.permissions.includes('user:manage') && (
                    <div className="flex items-start justify-between gap-4">
                        <Label htmlFor="bulk" className="grid gap-1">
                            {t('bulk')}
                            <span className="text-muted-foreground text-sm font-normal">
                                {t('bulkText')}
                            </span>
                        </Label>
                        <Switch
                            id="bulk"
                            checked={bulk}
                            onCheckedChange={(next) =>
                                form.setValue('bulk', next)
                            }
                        />
                    </div>
                )}
                <FormError>{create.error && message(create.error)}</FormError>
                <MorphButton
                    phase={create.isPending ? 'busy' : 'idle'}
                    busyLabel={t('creating')}
                >
                    {t('create')}
                </MorphButton>
            </IdentityForm>
        </>
    );
}

function Secret({ token, onDone }: { token: string; onDone: () => void }) {
    const t = useTranslations('identity.tokens');
    const [copied, setCopied] = useState(false);
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t('secretTitle')}</DialogTitle>
                <DialogDescription>{t('secretText')}</DialogDescription>
            </DialogHeader>
            <p className="enter bg-muted rounded-2xl p-4 font-mono font-semibold break-all select-all">
                {token}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
                <Button
                    variant="outline"
                    onClick={() =>
                        void navigator.clipboard
                            .writeText(token)
                            .then(() => setCopied(true))
                    }
                >
                    {copied ? <Check /> : <Copy />}
                    {copied ? t('copied') : t('copy')}
                </Button>
                <Button onClick={onDone}>{t('saved')}</Button>
            </div>
        </>
    );
}

function RevokeToken({
    token,
    onClose,
}: {
    token: Token | null;
    onClose: () => void;
}) {
    const t = useTranslations('identity');
    const toast = useToast();
    const message = useErrorMessage();
    const revoke = useRevokeToken();
    const close = () => {
        revoke.reset();
        onClose();
    };
    return (
        <AlertDialog
            open={!!token}
            onOpenChange={(open) => !open && !revoke.isPending && close()}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t('tokens.revokeTitle')}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="break-words">
                        {t('tokens.revokeText', { name: token?.name ?? '' })}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <FormError>{revoke.error && message(revoke.error)}</FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={revoke.isPending}>
                        {t('cancel')}
                    </AlertDialogCancel>
                    <MorphButton
                        variant="destructive"
                        phase={revoke.isPending ? 'busy' : 'idle'}
                        busyLabel={t('tokens.revoking')}
                        onClick={() =>
                            revoke.mutate(token!.id, {
                                onSuccess: () => {
                                    toast.success('tokenRevoked');
                                    close();
                                },
                            })
                        }
                    >
                        {t('tokens.revokeNow')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
