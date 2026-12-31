import { AuthShell } from '@/features/identity/components/auth-shell';
import { Texts } from '@/i18n/texts';

export default function Layout({ children }: { children: React.ReactNode }) {
    return (
        <Texts names={['identity.greeting', 'identity.privacyLink']}>
            <AuthShell>{children}</AuthShell>
        </Texts>
    );
}
