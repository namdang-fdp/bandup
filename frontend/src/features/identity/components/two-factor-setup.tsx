'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ShieldCheckIcon } from '@/components/ui/shield-check';
import { useEnter } from '../hooks/use-enter';
import { useToast } from '../hooks/use-toast';
import { AuthScreen } from './auth-shell';
import { EnableTwoFactorDialog } from './security-dialogs';
import { BackToSignIn } from './verify-email';

/** After an administrator reset, the only way back into the account. */
export function TwoFactorSetup() {
    const t = useTranslations('identity');
    const toast = useToast();
    const enter = useEnter();
    const [open, setOpen] = useState(false);
    const [showsCodes, setShowsCodes] = useState(false);
    function finish() {
        toast.success('twoFactorOn');
        enter('/account');
    }
    return (
        <AuthScreen
            icon={<ShieldCheckIcon size={40} />}
            title={t('setUpAgain')}
            description={t('setUpAgainText')}
        >
            <Button size="lg" onClick={() => setOpen(true)}>
                {t('setUpNow')}
            </Button>
            <BackToSignIn />
            <Dialog
                open={open}
                // Once the backup codes show, two-factor is on and closing means done.
                onOpenChange={(next) => (showsCodes ? finish() : setOpen(next))}
            >
                <DialogContent
                    closeLabel={t('close')}
                    onInteractOutside={(event) =>
                        showsCodes && event.preventDefault()
                    }
                    onEscapeKeyDown={(event) =>
                        showsCodes && event.preventDefault()
                    }
                >
                    <EnableTwoFactorDialog
                        // The sign-in a moment ago was the proof.
                        needs={{ password: false, code: false }}
                        refused={t('setUpExpired')}
                        onDone={finish}
                        onCodes={() => setShowsCodes(true)}
                    />
                </DialogContent>
            </Dialog>
        </AuthScreen>
    );
}
