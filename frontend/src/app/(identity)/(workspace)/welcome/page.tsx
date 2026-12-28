import { getTranslations } from 'next-intl/server';
import { Welcome } from './welcome';

export async function generateMetadata() {
    return { title: (await getTranslations('welcome'))('name') };
}

export default function Page() {
    return <Welcome />;
}
