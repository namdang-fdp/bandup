import { getTranslations } from 'next-intl/server';
import { MyTests } from '@/features/content/components/my-tests';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('mine.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.status',
                'content.unknownUser',
                'content.reviewerOn',
                'content.actionsFor',
                'content.revise',
                'content.cancel',
                'content.close',
                'content.list',
                'content.mine',
                'content.toast',
                'content.import',
                'content.read',
                'content.generate',
                'content.paste',
                'content.field',
                'content.source',
                'content.topic',
                'content.difficulty',
                'content.validation.title',
                'content.new.part',
                'content.new.parts.FULL.title',
                'content.new.parts.SKILL.title',
                'content.new.parts.PART.title',
                'content.view.minutes',
                'billing.claim',
            ]}
        >
            <PermissionGate permission="content:write">
                <MyTests />
            </PermissionGate>
        </Texts>
    );
}
