import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { chapters } from '@/features/journey/street/chapters';
import { Street } from '@/features/journey/street/components/street';
import { Texts } from '@/i18n/texts';

type Props = { params: Promise<{ chapter: string }> };

async function find({ params }: Props) {
    const { chapter: id } = await params;
    if (!Object.hasOwn(chapters, id)) notFound();
    return { id, title: chapters[id]!.title };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const { title } = await find(props);
    const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
    // Nothing links here: the owner plays it first.
    return { title: title[locale], robots: { index: false, follow: false } };
}

export default async function Page(props: Props) {
    const { id } = await find(props);
    const game = (
        <Texts names={['journey.street']}>
            <Street id={id} />
        </Texts>
    );
    // A developer plays without the rest of the stack; a built site lets admins in.
    if (process.env.NODE_ENV === 'development') return game;
    return <PermissionGate permission="user:manage">{game}</PermissionGate>;
}
