import type { Metadata, Viewport } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { LessonPage } from '@/features/journey/components/lesson';
import { Texts } from '@/i18n/texts';

type Props = { params: Promise<{ n: string }> };

/** Which lesson the address names, if there is one. */
async function numberOf({ params }: Props) {
    const { n } = await params;
    return /^[1-4]$/.test(n) ? (Number(n) as 1 | 2 | 3 | 4) : undefined;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const n = await numberOf(props);
    const t = await getTranslations('journey');
    // Nothing links here: the owner plays it first.
    return {
        title: n ? t(`map.title.lesson-${n}`) : t('title'),
        robots: { index: false, follow: false },
    };
}

// The keyboard of a phone makes the page smaller, so it never covers what is typed.
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

async function Lesson(props: Props) {
    const n = await numberOf(props);
    if (!n) notFound();
    return (
        <Texts names={['journey']}>
            <LessonPage n={n} />
        </Texts>
    );
}

export default function Page(props: Props) {
    // Inside the gate, so who may not come in is asked to sign in first.
    const lesson = <Lesson {...props} />;
    // A developer plays without the rest of the stack; a built site lets admins in.
    if (process.env.NODE_ENV === 'development') return lesson;
    return <PermissionGate permission="user:manage">{lesson}</PermissionGate>;
}
