'use client';

import { KeyRound, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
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
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Token } from '../api/tokens';
import { useToast } from '../hooks/use-toast';
import { useRevokeToken, useTokens } from '../hooks/use-tokens';
import { SettingsTabs } from './settings-tabs';
import { TokenDialog } from './token-dialog';

/** Keys for scripts and agents that send content (BAND-100). */
export function Tokens() {
    const t = useTranslations('identity');
    const { session } = useAccount();
    const tokens = useTokens(session.id);
    const [creating, create] = useState(false);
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
                        <Button variant="secondary" asChild>
                            <Link href="/account/tokens/connect">
                                {t('connect.title')}
                            </Link>
                        </Button>
                        {start}
                    </div>
                </CardContent>
            </Card>
            <TokenDialog open={creating} onOpenChange={create} />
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
