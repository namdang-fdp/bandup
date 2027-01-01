import { getTranslations } from 'next-intl/server';
import { Ideas } from '@/features/vocabulary/components/ideas';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('ideas'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'identity.close',
                'content.cancel',
                'content.list',
                'content.import.more',
                'content.import.reason',
                'content.paste.copy',
                'content.paste.copied',
                'content.paste.prompt',
                'content.paste.blocked',
                'content.paste.answer',
                'content.paste.answerExample',
                'content.paste.invalid',
                'content.paste.refusal',
                'vocabulary.delete.confirm',
                'vocabulary.delete.busy',
                'vocabulary.toast',
                'shelf',
                'ideas',
            ]}
        >
            <Ideas />
        </Texts>
    );
}
