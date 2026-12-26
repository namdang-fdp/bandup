import { NotificationBell } from '@/features/engagement/components/notification-bell';
import { WorkspaceShell } from '@/features/identity/components/workspace-shell';

export default function Layout({ children }: { children: React.ReactNode }) {
    return (
        <WorkspaceShell bell={<NotificationBell />}>{children}</WorkspaceShell>
    );
}
