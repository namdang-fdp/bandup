import type { Metadata, Viewport } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { LessonPage } from '@/features/journey/components/lesson';
import { Texts } from '@/i18n/texts';

type Props = { params: Promise<{ n: string }> };

async function numberOf({ params }: Props) {
    const { n } = await params;
    if (!/^[1-4]$/.test(n)) notFound();
    return Number(n);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const n = await numberOf(props);
    const t = await getTranslations('journey.map');
    // Nothing links here: the owner plays it first.
    return {
        title: t(`title.lesson-${n as 1 | 2 | 3 | 4}`),
        robots: { index: false, follow: false },
    };
}

// The keyboard of a phone makes the page smaller, so it never covers what is typed.
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

export default async function Page(props: Props) {
    const lesson = (
        <Texts names={['journey']}>
            <LessonPage n={await numberOf(props)} />
        </Texts>
    );
    // A developer plays without the rest of the stack; a built site lets admins in.
    if (process.env.NODE_ENV === 'development') return lesson;
    return <PermissionGate permission="user:manage">{lesson}</PermissionGate>;
}
