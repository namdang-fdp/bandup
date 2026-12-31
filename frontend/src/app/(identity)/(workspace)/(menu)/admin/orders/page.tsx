import { getTranslations } from 'next-intl/server';
import { AdminOrders } from '@/features/billing/components/admin-orders';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('adminBilling'))('orders') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'adminBilling',
                'billing.plans.price',
                'billing.status',
            ]}
        >
            <PermissionGate permission="billing:manage">
                <AdminOrders />
            </PermissionGate>
        </Texts>
    );
}
