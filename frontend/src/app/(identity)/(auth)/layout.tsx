import { AuthShell } from '@/features/identity/components/auth-shell';

export default function Layout({ children }: { children: React.ReactNode }) {
    return <AuthShell>{children}</AuthShell>;
}
