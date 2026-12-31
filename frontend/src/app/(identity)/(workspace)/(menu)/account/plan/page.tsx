import { getTranslations } from 'next-intl/server';
import { PlanPage } from '@/features/billing/components/plan-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('billing'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'billing.title',
                'billing.until',
                'billing.forever',
                'billing.resets',
                'billing.claim',
                'billing.plans',
                'billing.buy',
                'billing.orders',
                'billing.status',
            ]}
        >
            <PlanPage />
        </Texts>
    );
}
