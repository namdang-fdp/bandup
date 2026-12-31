import { getTranslations } from 'next-intl/server';
import { MoneyPage } from '@/features/admin/components/money-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.money'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'admin.unit',
                'admin.chart',
                'admin.range',
                'admin.aiGroup',
                'admin.money',
            ]}
        >
            <PermissionGate permission="billing:manage">
                <MoneyPage />
            </PermissionGate>
        </Texts>
    );
}
