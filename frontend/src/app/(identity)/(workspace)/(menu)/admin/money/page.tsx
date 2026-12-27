import { getTranslations } from 'next-intl/server';
import { MoneyPage } from '@/features/admin/components/money-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.money'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="billing:manage">
            <MoneyPage />
        </PermissionGate>
    );
}
