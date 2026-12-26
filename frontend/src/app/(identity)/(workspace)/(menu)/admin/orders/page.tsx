import { getTranslations } from 'next-intl/server';
import { AdminOrders } from '@/features/billing/components/admin-orders';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('adminBilling'))('orders') };
}

export default function Page() {
    return (
        <PermissionGate permission="billing:manage">
            <AdminOrders />
        </PermissionGate>
    );
}
