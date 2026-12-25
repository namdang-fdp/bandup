'use client';

import { LoaderCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { continueWith } from '@/lib/auth/social';
import { useAuthAction } from '../hooks/use-auth-action';
import { describeProviders } from '../utils/providers';
import { FormError } from '@/components/form-error';

export function SocialSignIn({ providers }: { providers: string[] }) {
    const t = useTranslations('identity');
    const [chosen, setChosen] = useState('');
    const action = useAuthAction((id: string) => continueWith(id));
    const { reset } = action;
    useEffect(() => {
        // The back button can restore this page as it was left: waiting.
        const restored = (event: PageTransitionEvent) =>
            event.persisted && reset();
        window.addEventListener('pageshow', restored);
        return () => window.removeEventListener('pageshow', restored);
    });
    const options = describeProviders(providers);
    if (!options.length) return null;
    return (
        <>
            <div className="grid auto-cols-fr gap-3 sm:grid-flow-col">
                {options.map(({ id, name, Icon, className }) => (
                    <Button
                        key={id}
                        type="button"
                        variant="outline"
                        className="h-12 px-3"
                        disabled={action.phase !== 'idle' || action.limited}
                        onClick={() => {
                            setChosen(id);
                            void action.run(id);
                        }}
                    >
                        {action.phase !== 'idle' && chosen === id ? (
                            <LoaderCircle className="size-5 animate-spin" />
                        ) : (
                            <Icon className={`size-5 ${className}`} />
                        )}
                        {name}
                    </Button>
                ))}
            </div>
            <FormError>{action.message}</FormError>
            <div className="text-muted-foreground flex items-center gap-3 text-sm font-semibold">
                <Separator className="flex-1" />
                {t('orUseEmail')}
                <Separator className="flex-1" />
            </div>
        </>
    );
}
