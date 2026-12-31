import { NotificationBell } from '@/features/engagement/components/notification-bell';
import { WorkspaceShell } from '@/features/identity/components/workspace-shell';
import { RoomDock } from '@/features/room/components/room-dock';
import { sidebarTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export default function Layout({ children }: { children: React.ReactNode }) {
    return (
        <Texts names={sidebarTexts}>
            <WorkspaceShell bell={<NotificationBell />}>
                {children}
                <RoomDock />
            </WorkspaceShell>
        </Texts>
    );
}
