'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, type ReactNode, type ComponentProps } from 'react';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from '@/components/ui/input-otp';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { fontVariables } from '../fonts';
import { useIdentity } from './session';

export function Logo() {
    return (
        <Link href="/">
            <Image
                src="/bandup-logo.svg"
                alt="BandUp"
                width={128}
                height={40}
                priority
            />
        </Link>
    );
}
export function Language() {
    const { t, locale, setLocale } = useIdentity();
    return (
        <label className="between">
            {t('language')}
            <select
                className="language"
                value={locale}
                onChange={(e) =>
                    setLocale(e.target.value === 'en' ? 'en' : 'vi')
                }
            >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
            </select>
        </label>
    );
}
export function Password({
    label,
    ...props
}: ComponentProps<'input'> & { label: string }) {
    const { t } = useIdentity();
    const [visible, show] = useState(false);
    return (
        <div className="secret">
            <label>
                {label}
                <input
                    className="field"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    {...props}
                    type={visible ? 'text' : 'password'}
                />
            </label>
            <button
                type="button"
                onClick={() => show(!visible)}
                aria-label={visible ? t('hidePassword') : t('showPassword')}
            >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
        </div>
    );
}
export function Code({ backup = false }: { backup?: boolean }) {
    const { t } = useIdentity();
    return backup ? (
        <label>
            {t('backupCode')}
            <input
                className="field"
                autoComplete="off"
                name="code"
                required
                minLength={16}
                maxLength={16}
            />
        </label>
    ) : (
        <label>
            {t('verificationCode')}
            <InputOTP
                name="code"
                maxLength={6}
                pattern="^[0-9]+$"
                required
                minLength={6}
                autoComplete="one-time-code"
                containerClassName="mt-2"
            >
                <InputOTPGroup className="w-full justify-between gap-1">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot
                            className="h-12 w-full rounded-xl border text-xl"
                            index={index}
                            key={index}
                        />
                    ))}
                </InputOTPGroup>
            </InputOTP>
        </label>
    );
}
export function AuthCard({
    icon: Icon,
    title,
    children,
}: {
    icon: LucideIcon;
    title: string;
    children: ReactNode;
}) {
    const { t } = useIdentity();
    return (
        <>
            <header className="between mast">
                <Logo />
                <Link href="/auth/login">{t('backToSignIn')}</Link>
            </header>
            <main className="panel auth-card">
                <span className="tile">
                    <Icon />
                </span>
                <h1>{title}</h1>
                {children}
            </main>
        </>
    );
}
export function Modal({
    title,
    description,
    close,
    children,
}: {
    title: string;
    description: string;
    close: () => void;
    children: ReactNode;
}) {
    const { locale, t } = useIdentity();
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) close();
            }}
        >
            <DialogContent
                lang={locale}
                showCloseButton={false}
                className={'identity identity-modal ' + fontVariables}
            >
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
                {children}
                <button type="button" className="text-action" onClick={close}>
                    {t('close')}
                </button>
            </DialogContent>
        </Dialog>
    );
}
