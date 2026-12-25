import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import type messages from '../../../../messages/vi.json';

type ToastName = keyof typeof messages.engagement.toast;

/** Toasts of this feature: what happened, then one line from Bu on what it means. */
export function useToast() {
    const t = useTranslations('engagement.toast');
    return {
        success: (name: ToastName) =>
            gooeyToast.success(t(`${name}.title`), t(`${name}.text`)),
        error: (name: ToastName) =>
            gooeyToast.error(t(`${name}.title`), t(`${name}.text`)),
    };
}
