import { getTranslations } from 'next-intl/server';
import { NewTest } from '@/features/content/components/new-test';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('new.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.mine.title',
                'content.field',
                'content.source',
                'content.validation.title',
                'content.new',
            ]}
        >
            <PermissionGate permission="content:write">
                <NewTest />
            </PermissionGate>
        </Texts>
    );
}
