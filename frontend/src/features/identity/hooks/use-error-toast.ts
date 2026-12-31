import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { useErrorMessage } from '@/lib/hooks/use-error-message';

/** Says that something failed. Apart from the other toasts, so public pages do not carry their texts. */
export function useErrorToast() {
    const status = useTranslations('status');
    const message = useErrorMessage();
    return (error: unknown) =>
        gooeyToast.error(status('errorTitle'), message(error));
}
