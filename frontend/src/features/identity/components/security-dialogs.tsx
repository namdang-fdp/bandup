'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { continueWith } from '@/lib/auth/social';
import {
    changeEmail,
    changePassword,
    disableTwoFactor,
    enableTwoFactor,
    replaceBackupCodes,
    revokeAllSessions,
    revokeSession,
    startTwoFactor,
    unlinkProvider,
    type Proof,
} from '../api/auth';
import { useAuthAction } from '../hooks/use-auth-action';
import { leaveAccount } from '../hooks/use-sign-out';
import {
    codeSchema,
    emailSchema,
    newPasswordSchema,
    proofSchema,
} from '../schemas/identity';
import { FormError } from '@/components/form-error';
import {
    CodeField,
    IdentityForm,
    PasswordField,
    TextField,
} from './form-fields';

// Each form lives inside an open dialog only, so closing it drops every secret it held.

/** What the account can prove itself with. */
export type Needs = { password: boolean; code: boolean };
type Props = { needs: Needs; onDone: () => void };

function Heading({ title, text }: { title: string; text?: ReactNode }) {
    return (
        <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
    );
}

function ProofFields({ needs }: { needs: Needs }) {
    const t = useTranslations('identity');
    return (
        <>
            {needs.password && (
                <PasswordField name="password" label={t('currentPassword')} />
            )}
            {needs.code && <CodeField />}
        </>
    );
}

function Submit({
    action,
    children,
    ...props
}: {
    action: Pick<
        ReturnType<typeof useAuthAction>,
        'phase' | 'limited' | 'message'
    >;
    children: ReactNode;
} & Omit<
    React.ComponentProps<typeof MorphButton>,
    'phase' | 'busyLabel' | 'action'
>) {
    const t = useTranslations('identity');
    return (
        <>
            <FormError>{action.message}</FormError>
            <MorphButton
                type="submit"
                className="w-full"
                phase={action.phase}
                disabled={action.limited}
                busyLabel={t('working')}
                {...props}
            >
                {children}
            </MorphButton>
        </>
    );
}

const refusal = ({ password, code }: Needs) =>
    password && code ? 'invalidProof' : code ? 'wrongCode' : 'wrongPassword';
const empty = { password: '', code: '' };
/** Leaves out what the account does not have. */
const proof = ({ password, code }: Proof): Proof => ({
    password: password || undefined,
    code: code || undefined,
});

export function PasswordDialog({ needs, onDone }: Props) {
    const t = useTranslations('identity');
    const form = useForm({
        resolver: zodResolver(proofSchema(needs).and(newPasswordSchema)),
        defaultValues: { ...empty, newPassword: '', confirm: '' },
    });
    const action = useAuthAction(changePassword, {
        refused: t(refusal(needs)),
        onSuccess: onDone,
    });
    return (
        <>
            <Heading
                title={needs.password ? t('changePassword') : t('setPassword')}
                text={t('otherDevicesSignedOut')}
            />
            <IdentityForm
                form={form}
                onSubmit={({ newPassword, ...values }) =>
                    action.run({ ...proof(values), newPassword })
                }
            >
                <ProofFields needs={needs} />
                <PasswordField
                    name="newPassword"
                    label={t('newPassword')}
                    maxLength={128}
                    checklist
                />
                <PasswordField
                    name="confirm"
                    label={t('confirmPassword')}
                    autoComplete="new-password"
                />
                <Submit action={action}>{t('savePassword')}</Submit>
            </IdentityForm>
        </>
    );
}

export function EmailDialog({ needs }: Pick<Props, 'needs'>) {
    const t = useTranslations('identity');
    const router = useRouter();
    const form = useForm({
        resolver: zodResolver(proofSchema(needs).and(emailSchema)),
        defaultValues: { ...empty, email: '' },
    });
    const action = useAuthAction(changeEmail, {
        refused: t(refusal(needs)),
        onSuccess: () =>
            router.push('/auth/verify-email?result=change-pending'),
    });
    return (
        <>
            <Heading title={t('changeEmail')} text={t('changeEmailText')} />
            <IdentityForm
                form={form}
                onSubmit={({ email, ...values }) =>
                    action.run({ ...proof(values), email })
                }
            >
                <TextField
                    name="email"
                    type="email"
                    label={t('newEmail')}
                    placeholder={t('emailExample')}
                    autoComplete="email"
                />
                <ProofFields needs={needs} />
                <Submit action={action}>{t('continue')}</Submit>
            </IdentityForm>
        </>
    );
}

/** Proof, then the QR code, then the backup codes. */
export function EnableTwoFactorDialog({
    needs,
    refused,
    onDone,
    onCodes,
}: Props & {
    onCodes: () => void;
    /** Shown when the first step is refused, if not about a wrong password. */
    refused?: string;
}) {
    const t = useTranslations('identity');
    const [uri, setUri] = useState('');
    const [codes, setCodes] = useState<string[]>([]);
    const proofForm = useForm({
        resolver: zodResolver(proofSchema(needs)),
        defaultValues: empty,
    });
    const codeForm = useForm({
        resolver: zodResolver(codeSchema),
        defaultValues: { code: '' },
    });
    const start = useAuthAction(startTwoFactor, {
        refused: refused ?? t(refusal(needs)),
        onSuccess: (result) => setUri(result.uri),
    });
    const enable = useAuthAction(enableTwoFactor, {
        refused: t('wrongCode'),
        onSuccess: ({ backupCodes }) => {
            setCodes(backupCodes);
            onCodes();
        },
        onError: () => codeForm.resetField('code'),
    });
    const submitCode = ({ code }: { code: string }) => enable.run(code);
    if (codes.length) return <BackupCodes codes={codes} onDone={onDone} />;
    if (uri)
        return (
            <>
                <Heading title={t('scanQr')} text={t('scanQrText')} />
                <QRCodeSVG
                    value={uri}
                    size={196}
                    marginSize={3}
                    title={t('scanQr')}
                    className="enter mx-auto rounded-2xl border"
                />
                <p className="text-muted-foreground text-center text-sm">
                    {t('cannotScan')}{' '}
                    <code className="text-foreground font-semibold break-all select-all">
                        {new URL(uri).searchParams.get('secret')}
                    </code>
                </p>
                <IdentityForm form={codeForm} onSubmit={submitCode}>
                    <CodeField
                        allowBackup={false}
                        autoFocus
                        onComplete={() => codeForm.handleSubmit(submitCode)()}
                    />
                    <Submit action={enable}>{t('turnOn')}</Submit>
                </IdentityForm>
            </>
        );
    return (
        <>
            <Heading
                title={t('enableTwoFactor')}
                text={t('enableTwoFactorText')}
            />
            <IdentityForm
                form={proofForm}
                onSubmit={(values) => start.run(proof(values))}
            >
                <ProofFields needs={needs} />
                <Submit action={start}>{t('continue')}</Submit>
            </IdentityForm>
        </>
    );
}

export function DisableTwoFactorDialog({ needs, onDone }: Props) {
    const t = useTranslations('identity');
    const form = useForm({
        resolver: zodResolver(proofSchema(needs)),
        defaultValues: empty,
    });
    const action = useAuthAction(disableTwoFactor, {
        refused: t(refusal(needs)),
        onSuccess: onDone,
    });
    return (
        <>
            <Heading
                title={t('disableTwoFactor')}
                text={t('otherDevicesSignedOut')}
            />
            <IdentityForm
                form={form}
                onSubmit={(values) => action.run(proof(values))}
            >
                <ProofFields needs={needs} />
                <Submit action={action} variant="destructive">
                    {t('turnOff')}
                </Submit>
            </IdentityForm>
        </>
    );
}

export function ReplaceCodesDialog({
    onDone,
    onCodes,
}: Pick<Props, 'onDone'> & { onCodes: () => void }) {
    const t = useTranslations('identity');
    const [codes, setCodes] = useState<string[]>([]);
    const form = useForm({
        resolver: zodResolver(codeSchema),
        defaultValues: { code: '' },
    });
    const action = useAuthAction(replaceBackupCodes, {
        refused: t('wrongCode'),
        onSuccess: ({ backupCodes }) => {
            setCodes(backupCodes);
            onCodes();
        },
        onError: () => form.resetField('code'),
    });
    if (codes.length) return <BackupCodes codes={codes} onDone={onDone} />;
    return (
        <>
            <Heading
                title={t('replaceBackupCodes')}
                text={t('replaceBackupCodesText')}
            />
            <IdentityForm form={form} onSubmit={({ code }) => action.run(code)}>
                <CodeField />
                <Submit action={action}>{t('createNewCodes')}</Submit>
            </IdentityForm>
        </>
    );
}

function BackupCodes({
    codes,
    onDone,
}: {
    codes: string[];
    onDone: () => void;
}) {
    const t = useTranslations('identity');
    const [copied, setCopied] = useState(false);
    return (
        <>
            <Heading title={t('backupCodes')} text={t('backupCodesText')} />
            <ul className="enter bg-muted grid grid-cols-1 gap-2 rounded-2xl p-4 text-center font-mono font-semibold min-[400px]:grid-cols-2">
                {codes.map((code) => (
                    <li key={code}>{code}</li>
                ))}
            </ul>
            <div className="grid gap-3 sm:grid-cols-2">
                <Button
                    variant="outline"
                    onClick={() =>
                        void navigator.clipboard
                            .writeText(codes.join('\n'))
                            .then(() => setCopied(true))
                    }
                >
                    {copied ? <Check /> : <Copy />}
                    {copied ? t('copied') : t('copyAll')}
                </Button>
                <Button onClick={onDone}>{t('codesSaved')}</Button>
            </div>
        </>
    );
}

export function LinkDialog({ id, name }: { id: string; name: string }) {
    const t = useTranslations('identity');
    const action = useAuthAction(() => continueWith(id, true));
    return (
        <>
            <Heading
                title={t('linkProvider', { name })}
                text={t('linkProviderText', { name })}
            />
            <Submit action={action} type="button" onClick={() => action.run()}>
                {t('continue')}
            </Submit>
        </>
    );
}

export function UnlinkDialog({
    id,
    name,
    needs,
    onDone,
}: Props & { id: string; name: string }) {
    const t = useTranslations('identity');
    const form = useForm({
        resolver: zodResolver(proofSchema(needs)),
        defaultValues: empty,
    });
    const action = useAuthAction(unlinkProvider, {
        refused: t(refusal(needs)),
        onSuccess: onDone,
    });
    return (
        <>
            <Heading
                title={t('unlinkProvider', { name })}
                text={t('unlinkProviderText', { name })}
            />
            <IdentityForm
                form={form}
                onSubmit={(values) =>
                    action.run({ ...proof(values), provider: id })
                }
            >
                <ProofFields needs={needs} />
                <Submit action={action} variant="destructive">
                    {t('unlink')}
                </Submit>
            </IdentityForm>
        </>
    );
}

export function RevokeDialog({
    id,
    device,
    onDone,
}: {
    id: string;
    device: string;
    onDone: () => void;
}) {
    const t = useTranslations('identity');
    const action = useAuthAction(() => revokeSession(id), {
        onSuccess: onDone,
    });
    return (
        <>
            <Heading
                title={t('signOutDevice')}
                text={t('signOutDeviceText', { device })}
            />
            <Submit
                action={action}
                type="button"
                variant="destructive"
                onClick={() => action.run()}
            >
                {t('signOut')}
            </Submit>
        </>
    );
}

export function RevokeAllDialog() {
    const t = useTranslations('identity');
    const action = useAuthAction(revokeAllSessions, {
        onSuccess: () => leaveAccount('signedOutEverywhere'),
    });
    return (
        <>
            <Heading
                title={t('signOutEverywhere')}
                text={t('signOutEverywhereText')}
            />
            <Submit
                action={action}
                type="button"
                variant="destructive"
                onClick={() => action.run()}
            >
                {t('signOutEverywhere')}
            </Submit>
        </>
    );
}
