import { useTranslations } from 'next-intl';
import { useFormField } from '@/components/ui/form';
import type messages from '../../../../messages/vi.json';

export type FieldProblem = keyof typeof messages.vocabulary.errors;

/** Why this field is refused. The schemas answer with a key of `vocabulary.errors`. */
export function FieldError() {
    const t = useTranslations('vocabulary.errors');
    const { error, formMessageId } = useFormField();
    if (!error) return null;
    return (
        <p
            id={formMessageId}
            data-slot="form-message"
            className="text-destructive text-sm font-semibold"
        >
            {t(error.message as FieldProblem)}
        </p>
    );
}
