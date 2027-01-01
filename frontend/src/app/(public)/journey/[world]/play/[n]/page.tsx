import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { chapters } from '@/features/journey/street/chapters';
import { Street } from '@/features/journey/street/components/street';
import { Texts } from '@/i18n/texts';

type Props = { params: Promise<{ n: string }> };

/** Which chapter the address names, if there is one. */
async function find({ params }: Props) {
    const { n } = await params;
    return Object.hasOwn(chapters, n)
        ? { id: n, title: chapters[n]!.title }
        : undefined;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const chapter = await find(props);
    const t = await getTranslations('journey');
    const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
    return {
        title: chapter?.title[locale] ?? t('title'),
        // Nothing links here: the owner plays it first.
        robots: { index: false, follow: false },
    };
}

async function Chapter(props: Props) {
    const chapter = await find(props);
    if (!chapter) notFound();
    return (
        <Texts names={['journey.street']}>
            <Street id={chapter.id} />
        </Texts>
    );
}

export default function Page(props: Props) {
    // Inside the gate, so who may not come in is asked to sign in first.
    const chapter = <Chapter {...props} />;
    // A developer plays without the rest of the stack; a built site lets admins in.
    if (process.env.NODE_ENV === 'development') return chapter;
    return <PermissionGate permission="user:manage">{chapter}</PermissionGate>;
}
