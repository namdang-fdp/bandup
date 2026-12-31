import { getTranslations } from 'next-intl/server';
import { OrderResult } from '@/features/billing/components/order-result';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('billing'))('order.title') };
}

// payOS adds parameters to the address. They are never read: only Spring says what happened.
export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <Texts names={['billing.title', 'billing.order']}>
            <OrderResult key={id} id={id} />
        </Texts>
    );
}
