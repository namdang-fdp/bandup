'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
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
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useCreateToken } from '../hooks/use-tokens';
import { IdentityForm, TextField } from './form-fields';

const lifetimes = ['30', '90', '365'];
const schema = z.object({
    name: z.string().trim().min(1, 'tokenName').max(60, 'tokenName'),
    days: z.enum(lifetimes),
    bulk: z.boolean(),
});

/** Makes a token and shows it once. */
export function TokenDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('identity');
    const [secret, show] = useState<string | null>(null);
    const change = (next: boolean) => {
        onOpenChange(next);
        if (!next) show(null);
    };
    return (
        <Dialog open={open} onOpenChange={change}>
            <DialogContent
                closeLabel={t('close')}
                // Shown once: a stray click or Escape must not lose it.
                onInteractOutside={(event) => secret && event.preventDefault()}
                onEscapeKeyDown={(event) => secret && event.preventDefault()}
            >
                {secret ? (
                    <Secret token={secret} onDone={() => change(false)} />
                ) : (
                    <NewToken onCreated={show} />
                )}
            </DialogContent>
        </Dialog>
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
