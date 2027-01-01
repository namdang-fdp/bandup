import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Journey } from '@/features/journey/components/journey';
import { worldOf } from '@/features/journey/worlds';
import { routesOf } from '@/features/journey/worlds/world';
import { Texts } from '@/i18n/texts';

type Props = { params: Promise<{ world: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const world = worldOf((await params).world);
    const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
    // Nothing links here: the owner plays it first.
    return {
        title: world?.title[locale],
        robots: { index: false, follow: false },
    };
}

// The keyboard of a phone makes the page smaller, so it never covers what is typed.
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

async function Map({ params }: Props) {
    const world = worldOf((await params).world);
    // A world opens with its first chapter.
    if (!world || !Object.keys(routesOf(world)).length) notFound();
    return (
        <Texts names={['journey']}>
            <Journey id={world.id} />
        </Texts>
    );
}

export default function Page(props: Props) {
    // Inside the gate, so who may not come in is asked to sign in first.
    const game = <Map {...props} />;
    // A developer plays without the rest of the stack; a built site lets admins in.
    if (process.env.NODE_ENV === 'development') return game;
    return <PermissionGate permission="user:manage">{game}</PermissionGate>;
}
