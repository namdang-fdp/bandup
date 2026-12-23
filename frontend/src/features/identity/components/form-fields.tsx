'use client';

import { CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
    useFormContext,
    type FieldValues,
    type UseFormReturn,
} from 'react-hook-form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    useFormField,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from '@/components/ui/input-otp';
import { PasswordInput } from '@/components/ui/password-input';
import { PasswordChecklist } from './password-checklist';

/** A shadcn form that shakes the fields it refuses. */
export function IdentityForm<Values extends FieldValues>({
    form,
    onSubmit,
    children,
    className = 'grid gap-5',
}: {
    form: UseFormReturn<Values>;
    onSubmit: (values: Values) => unknown;
    children: ReactNode;
    className?: string;
}) {
    const element = useRef<HTMLFormElement>(null);
    const { submitCount } = form.formState;
    useEffect(() => {
        if (!submitCount) return;
        const refused = element.current?.querySelectorAll(
            '[data-slot=form-item]:has([aria-invalid=true])',
        );
        refused?.forEach((item) => {
            item.classList.add('shake');
            item.addEventListener(
                'animationend',
                () => item.classList.remove('shake'),
                { once: true },
            );
        });
    }, [submitCount]);
    return (
        <Form {...form}>
            <form
                ref={element}
                noValidate
                // Without JavaScript a GET would put the password in the URL.
                method="post"
                className={className}
                onSubmit={form.handleSubmit((values) => onSubmit(values))}
            >
                {children}
            </form>
        </Form>
    );
}

/** FormMessage of shadcn, for messages that are translation keys. */
export function FieldError() {
    const { error, formMessageId } = useFormField();
    const t = useTranslations('identity.validation');
    if (!error?.message) return null;
    return (
        <p
            id={formMessageId}
            role="alert"
            className="text-destructive animate-in fade-in slide-in-from-top-1 text-sm font-semibold"
        >
            {t(error.message as 'email')}
        </p>
    );
}

export function FormError({ children }: { children: ReactNode }) {
    if (!children) return null;
    return (
        <Alert
            variant="destructive"
            className="bg-destructive-soft animate-in fade-in slide-in-from-top-1 border-transparent"
        >
            <CircleAlert />
            <AlertDescription>{children}</AlertDescription>
        </Alert>
    );
}

export function TextField({
    name,
    label,
    ...props
}: React.ComponentProps<typeof Input> & { name: string; label: string }) {
    return (
        <FormField
            name={name}
            render={({ field }) => (
                <FormItem>
                    <FormLabel>{label}</FormLabel>
                    <FormControl>
                        <Input
                            {...props}
                            {...field}
                            value={field.value ?? ''}
                        />
                    </FormControl>
                    <FieldError />
                </FormItem>
            )}
        />
    );
}

export function PasswordField({
    name,
    label,
    aside,
    checklist,
    ...props
}: React.ComponentProps<typeof Input> & {
    name: string;
    label: string;
    /** Beside the label, such as a "forgot password" link. */
    aside?: ReactNode;
    /** Tick off the rules for a new password while it is typed. */
    checklist?: boolean;
}) {
    const t = useTranslations('identity');
    return (
        <FormField
            name={name}
            render={({ field }) => (
                <FormItem>
                    <div className="flex items-center justify-between gap-3">
                        <FormLabel>{label}</FormLabel>
                        {aside}
                    </div>
                    <FormControl>
                        <PasswordInput
                            autoComplete={
                                checklist ? 'new-password' : 'current-password'
                            }
                            {...props}
                            {...field}
                            value={field.value ?? ''}
                            showLabel={t('showPassword')}
                            hideLabel={t('hidePassword')}
                        />
                    </FormControl>
                    {checklist ? (
                        <PasswordChecklist value={field.value ?? ''} />
                    ) : (
                        <FieldError />
                    )}
                </FormItem>
            )}
        />
    );
}

/** Six digits from the authenticator app or, when allowed, one backup code. */
export function CodeField({
    allowBackup = true,
    onComplete,
    autoFocus,
}: {
    allowBackup?: boolean;
    autoFocus?: boolean;
    onComplete?: () => void;
}) {
    const t = useTranslations('identity');
    const { resetField } = useFormContext();
    const [backup, setBackup] = useState(false);
    return (
        <FormField
            name="code"
            render={({ field }) => (
                <FormItem className="gap-3">
                    <FormLabel>
                        {backup ? t('backupCode') : t('verificationCode')}
                    </FormLabel>
                    <FormControl>
                        {backup ? (
                            <Input
                                {...field}
                                value={field.value ?? ''}
                                autoComplete="off"
                                maxLength={64}
                                autoFocus
                                className="font-mono"
                            />
                        ) : (
                            <InputOTP
                                {...field}
                                value={field.value ?? ''}
                                maxLength={6}
                                autoFocus={autoFocus}
                                pattern="^[0-9]+$"
                                autoComplete="one-time-code"
                                onComplete={onComplete}
                            >
                                <InputOTPGroup className="grid w-full grid-cols-6 gap-2">
                                    {[0, 1, 2, 3, 4, 5].map((index) => (
                                        <InputOTPSlot
                                            key={index}
                                            index={index}
                                            className="bg-card h-14 w-full rounded-2xl border-2 text-2xl font-extrabold first:rounded-l-2xl first:border-l-2 last:rounded-r-2xl"
                                        />
                                    ))}
                                </InputOTPGroup>
                            </InputOTP>
                        )}
                    </FormControl>
                    <FieldError />
                    {allowBackup && (
                        <Button
                            type="button"
                            variant="link"
                            className="h-auto justify-self-start px-0"
                            onClick={() => {
                                resetField('code');
                                setBackup(!backup);
                            }}
                        >
                            {backup
                                ? t('useAuthenticatorApp')
                                : t('useBackupCode')}
                        </Button>
                    )}
                </FormItem>
            )}
        />
    );
}
