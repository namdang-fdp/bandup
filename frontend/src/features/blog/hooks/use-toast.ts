import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type messages from '../../../../messages/vi.json';

export type ToastName = keyof typeof messages.blog.toast;

/** Toasts of this feature: what happened, then one line from Bu on what it means. */
export function useToast() {
    const t = useTranslations('blog.toast');
    const status = useTranslations('status');
    const message = useErrorMessage();
    return {
        success: (name: ToastName) =>
            gooeyToast.success(t(`${name}.title`), t(`${name}.text`)),
        /** The browser could not read a file as a picture. */
        wrongPicture: () =>
            gooeyToast.error(t('wrongPicture.title'), t('wrongPicture.text')),
        error: (error: unknown) =>
            gooeyToast.error(status('errorTitle'), message(error)),
    };
}
