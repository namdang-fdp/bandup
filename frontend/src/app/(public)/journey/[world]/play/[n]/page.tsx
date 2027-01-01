import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Street } from '@/features/journey/street/components/street';
import { worldOf } from '@/features/journey/worlds';
import { Texts } from '@/i18n/texts';

type Props = { params: Promise<{ world: string; n: string }> };

/** Which chapter the address names, if there is one. */
async function find({ params }: Props) {
    const { world: of, n } = await params;
    const world = worldOf(of);
    return world && Object.hasOwn(world.chapters, n)
        ? { of, id: n, title: world.chapters[n]!.title }
        : undefined;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const chapter = await find(props);
    const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
    return {
        title: chapter?.title[locale],
        // Nothing links here: the owner plays it first.
        robots: { index: false, follow: false },
    };
}

async function Chapter(props: Props) {
    const chapter = await find(props);
    if (!chapter) notFound();
    return (
        <Texts names={['journey.street']}>
            <Street of={chapter.of} id={chapter.id} />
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
