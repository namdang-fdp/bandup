import { getTranslations } from 'next-intl/server';
import { OrderResult } from '@/features/billing/components/order-result';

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
    return <OrderResult key={id} id={id} />;
}
