import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import type messages from '../../../../messages/vi.json';

type ToastName = keyof typeof messages.practice.toast;

/** Toasts of this feature: what happened, then one line from Bu on what it means. */
export function useToast() {
    const t = useTranslations('practice.toast');
    return {
        success: (name: ToastName) =>
            gooeyToast.success(t(`${name}.title`), t(`${name}.text`)),
        /** For what is not possible here. */
        stop: (name: ToastName) =>
            gooeyToast.error(t(`${name}.title`), t(`${name}.text`)),
    };
}
