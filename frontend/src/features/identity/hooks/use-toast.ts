import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type messages from '../../../../messages/vi.json';

export type ToastName = keyof typeof messages.identity.toast;

/** Toasts of this feature: what happened, then one line from Bu on what it means. */
export function useToast() {
    const t = useTranslations('identity.toast');
    const status = useTranslations('status');
    const message = useErrorMessage();
    return {
        success: (name: ToastName, values: Record<string, string> = {}) =>
            gooeyToast.success(
                t(`${name}.title`, values),
                t(`${name}.text`, values),
            ),
        error: (error: unknown) =>
            gooeyToast.error(status('errorTitle'), message(error)),
    };
}
