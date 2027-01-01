import type { Metadata, Viewport } from 'next';
import { getLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { LessonPage } from '@/features/journey/components/lesson';
import type { PlaceId } from '@/features/journey/logic/places';
import { worldOf } from '@/features/journey/worlds';
import { Texts } from '@/i18n/texts';

type Props = { params: Promise<{ world: string; n: string }> };

/** Which lesson the address names, if there is one. */
async function find({ params }: Props) {
    const { world: id, n } = await params;
    const world = worldOf(id);
    return world && Object.hasOwn(world.lessons, n) ? { world, n } : undefined;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const lesson = await find(props);
    const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
    // Nothing links here: the owner plays it first.
    return {
        title: lesson?.world.titles[`lesson-${lesson.n}` as PlaceId][locale],
        robots: { index: false, follow: false },
    };
}

// The keyboard of a phone makes the page smaller, so it never covers what is typed.
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

async function Lesson(props: Props) {
    const lesson = await find(props);
    if (!lesson) notFound();
    return (
        <Texts names={['journey']}>
            <LessonPage id={lesson.world.id} n={lesson.n} />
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
