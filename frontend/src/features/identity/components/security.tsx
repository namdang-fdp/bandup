'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
    KeyRound,
    Mail,
    Monitor,
    Smartphone,
    type LucideIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ShieldCheckIcon } from '@/components/ui/shield-check';
import { Skeleton } from '@/components/ui/skeleton';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { DeviceSession } from '../api/auth';
import { useAccount } from '@/lib/auth/use-account';
import { sessionKey } from '@/providers/query-client';
import { useSecurityOverview } from '../hooks/use-security';
import { useToast } from '../hooks/use-toast';
import { describeDevice } from '../utils/device';
import { describeProviders } from '../utils/providers';
import { FormError } from '@/components/form-error';
import {
    DisableTwoFactorDialog,
    EmailDialog,
    EnableTwoFactorDialog,
    LinkDialog,
    PasswordDialog,
    ReplaceCodesDialog,
    RevokeAllDialog,
    RevokeDialog,
    UnlinkDialog,
} from './security-dialogs';
import { SettingsTabs } from './settings-tabs';
import { Workspace } from '@/components/workspace';

const few = 4;

/** `providers`: what the auth service can sign in with. */
export function Security({ providers }: { providers: string[] }) {
    const t = useTranslations('identity');
    const toast = useToast();
    const message = useErrorMessage();
    const { session } = useAccount();
    const { data, error, refetch } = useSecurityOverview(session.id);
    const [open, setOpen] = useState(false);
    const [dialog, setDialog] = useState<ReactNode>(null);
    const [showsCodes, setShowsCodes] = useState(false);
    const [allSessions, setAllSessions] = useState(false);
    const queries = useQueryClient();

    function show(content: ReactNode) {
        setShowsCodes(false);
        setDialog(content);
        setOpen(true);
    }
    // Two-factor decides what an administrator may do, so the session is read again too.
    function changed() {
        void refetch();
        void queries.invalidateQueries({ queryKey: sessionKey });
    }
    function done(...what: Parameters<typeof toast.success>) {
        setOpen(false);
        toast.success(...what);
        changed();
    }
    function codesShown() {
        setShowsCodes(true);
        changed();
    }

    if (!data)
        return (
            <Workspace
                title={t('settings')}
                back={{ href: '/account', text: t('profile') }}
            >
                <SettingsTabs />
                {error ? (
                    <FormError>{message(error)}</FormError>
                ) : (
                    <>
                        <Skeleton className="h-64 rounded-3xl" />
                        <Skeleton className="h-48 rounded-3xl" />
                    </>
                )}
            </Workspace>
        );

    const hasPassword = data.providers.includes('credential');
    const needs = { password: hasPassword, code: data.twoFactor };
    const canChangeEmail = hasPassword && data.providers.length === 1;
    // This device first, then the newest.
    const sessions = [...data.sessions].sort(
        (a, b) =>
            Number(b.current) - Number(a.current) ||
            b.createdAt.localeCompare(a.createdAt),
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
                        <h2 className="text-2xl">{t('signingInTitle')}</h2>
                    </CardTitle>
                    <CardDescription>{t('signingInText')}</CardDescription>
                </CardHeader>
                <CardContent className="divide-y">
                    <Row
                        icon={<KeyRound />}
                        title={t('password')}
                        text={
                            hasPassword ? t('passwordSet') : t('passwordNotSet')
                        }
                    >
                        <Button
                            variant="outline"
                            aria-label={
                                hasPassword
                                    ? t('changePassword')
                                    : t('setPassword')
                            }
                            onClick={() =>
                                show(
                                    <PasswordDialog
                                        needs={needs}
                                        onDone={() => done('passwordChanged')}
                                    />,
                                )
                            }
                        >
                            {hasPassword ? t('change') : t('set')}
                        </Button>
                    </Row>
                    <Row
                        icon={<Mail />}
                        title={t('email')}
                        text={
                            canChangeEmail
                                ? t('emailText')
                                : t('emailNeedsPassword')
                        }
                    >
                        <Button
                            variant="outline"
                            aria-label={t('changeEmail')}
                            disabled={!canChangeEmail}
                            onClick={() => show(<EmailDialog needs={needs} />)}
                        >
                            {t('change')}
                        </Button>
                    </Row>
                    <Row
                        icon={<ShieldCheckIcon size={20} />}
                        title={t('twoFactor')}
                        badge={
                            data.twoFactor && (
                                <Badge className="bg-success-soft text-success">
                                    {t('on')}
                                </Badge>
                            )
                        }
                        text={
                            data.twoFactor
                                ? t('twoFactorOnText')
                                : t('twoFactorOffText')
                        }
                    >
                        {data.twoFactor ? (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        show(
                                            <ReplaceCodesDialog
                                                onDone={() =>
                                                    done('codesReplaced')
                                                }
                                                onCodes={codesShown}
                                            />,
                                        )
                                    }
                                >
                                    {t('newBackupCodes')}
                                </Button>
                                <Button
                                    variant="ghost"
                                    aria-label={t('disableTwoFactor')}
                                    onClick={() =>
                                        show(
                                            <DisableTwoFactorDialog
                                                needs={needs}
                                                onDone={() =>
                                                    done('twoFactorOff')
                                                }
                                            />,
                                        )
                                    }
                                >
                                    {t('turnOff')}
                                </Button>
                            </>
                        ) : (
                            <Button
                                aria-label={t('enableTwoFactor')}
                                onClick={() =>
                                    show(
                                        <EnableTwoFactorDialog
                                            needs={needs}
                                            onDone={() => done('twoFactorOn')}
                                            onCodes={codesShown}
                                        />,
                                    )
                                }
                            >
                                {t('turnOn')}
                            </Button>
                        )}
                    </Row>
                    {describeProviders([...providers, ...data.providers]).map(
                        ({ id, name, Icon, className }) => {
                            const linked = data.providers.includes(id);
                            return (
                                <Row
                                    key={id}
                                    icon={<Icon className={className} />}
                                    title={name}
                                    text={
                                        linked
                                            ? t('providerLinked')
                                            : t('providerNotLinked')
                                    }
                                >
                                    <Button
                                        variant={linked ? 'ghost' : 'outline'}
                                        aria-label={
                                            linked
                                                ? t('unlinkProvider', { name })
                                                : t('linkProvider', { name })
                                        }
                                        // The last way in has to stay.
                                        disabled={
                                            linked &&
                                            data.providers.length === 1
                                        }
                                        onClick={() =>
                                            show(
                                                linked ? (
                                                    <UnlinkDialog
                                                        id={id}
                                                        name={name}
                                                        needs={needs}
                                                        onDone={() =>
                                                            done('unlinked', {
                                                                name,
                                                            })
                                                        }
                                                    />
                                                ) : (
                                                    <LinkDialog
                                                        id={id}
                                                        name={name}
                                                    />
                                                ),
                                            )
                                        }
                                    >
                                        {linked ? t('unlink') : t('link')}
                                    </Button>
                                </Row>
                            );
                        },
                    )}
                </CardContent>
            </Card>
            <Card className="enter [--i:1]">
                <CardHeader>
                    <CardTitle>
                        <h2 className="text-2xl">{t('devices')}</h2>
                    </CardTitle>
                    <CardDescription>{t('devicesText')}</CardDescription>
                </CardHeader>
                <CardContent className="divide-y">
                    {(allSessions ? sessions : sessions.slice(0, few)).map(
                        (item) => (
                            <SessionRow
                                key={item.id}
                                session={item}
                                onRevoke={(device) =>
                                    show(
                                        <RevokeDialog
                                            id={item.id}
                                            device={device}
                                            onDone={() =>
                                                done('deviceSignedOut')
                                            }
                                        />,
                                    )
                                }
                            />
                        ),
                    )}
                    <div className="flex flex-wrap justify-between gap-3 pt-5">
                        {sessions.length > few && !allSessions && (
                            <Button
                                variant="ghost"
                                onClick={() => setAllSessions(true)}
                            >
                                {t('showMoreDevices', {
                                    count: sessions.length - few,
                                })}
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            className="ml-auto"
                            onClick={() => show(<RevokeAllDialog />)}
                        >
                            {t('signOutEverywhere')}
                        </Button>
                    </div>
                </CardContent>
            </Card>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    closeLabel={t('close')}
                    // Backup codes are shown once: a stray click or Escape must not lose them.
                    onInteractOutside={(event) =>
                        showsCodes && event.preventDefault()
                    }
                    onEscapeKeyDown={(event) =>
                        showsCodes && event.preventDefault()
                    }
                >
                    {dialog}
                </DialogContent>
            </Dialog>
        </Workspace>
    );
}

function Row({
    icon,
    title,
    badge,
    text,
    children,
}: {
    icon: ReactNode;
    title: string;
    badge?: ReactNode;
    text: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 py-4 first:pt-0 last:pb-0 sm:gap-x-4">
            <span className="bg-brand-soft text-brand-text grid size-11 shrink-0 place-items-center rounded-2xl [&_svg]:size-5">
                {icon}
            </span>
            <div className="min-w-0 flex-1 basis-24">
                <h3 className="flex flex-wrap items-center gap-2 text-base font-extrabold">
                    {title}
                    {badge}
                </h3>
                <p className="text-muted-foreground text-sm">{text}</p>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">{children}</div>
        </div>
    );
}

function SessionRow({
    session,
    onRevoke,
}: {
    session: DeviceSession;
    onRevoke: (device: string) => void;
}) {
    const t = useTranslations('identity');
    const locale = useLocale();
    const { profile } = useAccount();
    const { browser, system, mobile } = describeDevice(session.userAgent);
    const device =
        browser && system
            ? t('browserOnSystem', { browser, system })
            : (browser ?? system ?? t('unknownDevice'));
    const Icon: LucideIcon = mobile ? Smartphone : Monitor;
    return (
        <Row
            icon={<Icon />}
            title={device}
            badge={
                session.current && (
                    <Badge className="bg-success-soft text-success">
                        {t('thisDevice')}
                    </Badge>
                )
            }
            text={t('signedInAt', {
                time: new Date(session.createdAt).toLocaleString(locale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: profile.timezone,
                }),
            })}
        >
            {!session.current && (
                <Button
                    variant="ghost"
                    className="max-sm:px-2"
                    aria-label={`${t('signOut')}: ${device}`}
                    onClick={() => onRevoke(device)}
                >
                    {t('signOut')}
                </Button>
            )}
        </Row>
    );
}
