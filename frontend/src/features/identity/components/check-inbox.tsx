'use client';

import { ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    MailCheckIcon,
    type MailCheckIconHandle,
} from '@/components/ui/mail-check';
import { MorphButton } from '@/components/ui/morph-button';
import { resendVerification } from '../api/auth';
import { useAuthAction } from '../hooks/use-auth-action';
import { useEnter } from '../hooks/use-enter';
import { useSession } from '../hooks/use-identity';
import { useToast } from '../hooks/use-toast';
import { AuthScreen } from './auth-shell';
import { FormError } from '@/components/form-error';

const mailboxes: Record<string, string> = {
    'gmail.com': 'https://mail.google.com',
    'outlook.com': 'https://outlook.live.com/mail',
    'hotmail.com': 'https://outlook.live.com/mail',
    'yahoo.com': 'https://mail.yahoo.com',
};
const pause = 60;

/** After sending a verification email: go and open it, nothing to fill in. */
export function CheckInbox({
    email,
    onEdit,
}: {
    email: string;
    onEdit: () => void;
}) {
    const t = useTranslations('identity');
    const toast = useToast();
    const icon = useRef<MailCheckIconHandle>(null);
    const [wait, setWait] = useState(pause);
    const action = useAuthAction(resendVerification, {
        onSuccess: () => {
            setWait(pause);
            toast.success('emailSent');
            icon.current?.startAnimation();
        },
    });
    const waiting = wait > 0;
    useEffect(() => {
        icon.current?.startAnimation();
    }, []);
    useEffect(() => {
        if (!waiting) return;
        const timer = setInterval(() => setWait((left) => left - 1), 1000);
        return () => clearInterval(timer);
    }, [waiting]);

    // The link signs this browser in, usually in another tab. Follow it when the user comes back.
    const enter = useEnter();
    const { data: session } = useSession();
    const before = useRef<string | null>(undefined);
    useEffect(() => {
        if (session === undefined) return;
        const id = session?.id ?? null;
        if (before.current === undefined) before.current = id;
        else if (id && id !== before.current) enter('/account/goal');
    }, [session, enter]);

    const mailbox = mailboxes[email.split('@')[1]?.toLowerCase()];
    return (
        <AuthScreen
            icon={<MailCheckIcon ref={icon} size={40} />}
            title={t('checkInbox')}
            description={t.rich('checkInboxText', {
                email,
                b: (text) => (
                    <strong className="text-foreground font-extrabold break-all">
                        {text}
                    </strong>
                ),
            })}
        >
            {mailbox && (
                <Button size="lg" asChild>
                    <a href={mailbox} target="_blank" rel="noreferrer">
                        {t('openMailbox')}
                        <ExternalLink className="size-5" />
                    </a>
                </Button>
            )}
            <FormError>{action.message}</FormError>
            <div className="grid justify-items-center gap-1 text-center">
                <p className="text-muted-foreground max-w-sm text-sm text-pretty">
                    {t.rich('checkSpam', {
                        a: (text) => (
                            <Link
                                href="/auth/login"
                                className="text-brand-text font-bold underline underline-offset-4"
                            >
                                {text}
                            </Link>
                        ),
                    })}
                </p>
                <MorphButton
                    variant="link"
                    phase={action.phase === 'busy' ? 'busy' : 'idle'}
                    disabled={waiting || action.limited}
                    busyLabel={t('sending')}
                    onClick={() => action.run(email)}
                >
                    <span className="tabular-nums">
                        {waiting
                            ? t('resendIn', { seconds: wait })
                            : t('resendEmail')}
                    </span>
                </MorphButton>
                <Button variant="link" onClick={onEdit}>
                    {t('wrongAddress')}
                </Button>
            </div>
        </AuthScreen>
    );
}
