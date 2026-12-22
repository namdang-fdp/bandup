import { fontVariables } from '@/features/identity/fonts';
import { IdentityShell } from '@/features/identity/components/session';
import './identity.css';

export default function IdentityLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className={fontVariables}>
            <IdentityShell>{children}</IdentityShell>
        </div>
    );
}
