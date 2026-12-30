import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';
import { emailSchema } from '../../../../frontend/src/features/identity/schemas/identity';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { TextField } from '~/components/text-field';
import { useForm } from '~/lib/use-form';
import type { useAuthAction } from './use-auth-action';

/** Asks for nothing but an address to send a mail to. */
export function EmailForm({
    action,
    submitLabel,
}: {
    action: ReturnType<typeof useAuthAction<string, unknown>>;
    submitLabel: string;
}) {
    const t = useTranslations('identity');
    const router = useRouter();
    const form = useForm(emailSchema, { email: '' });
    const submit = form.submit(({ email }) => action.run(email));
    return (
        <>
            <TextField
                label={t('email')}
                placeholder={t('emailExample')}
                value={form.values.email}
                error={
                    form.errors.email &&
                    t(`validation.${form.errors.email as 'email'}`)
                }
                onChangeText={(text) => form.set('email', text.trim())}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={submit}
            />
            <FormError>{action.message}</FormError>
            <Button
                onPress={submit}
                busy={action.busy}
                disabled={action.limited}
            >
                {submitLabel}
            </Button>
            <Button variant="link" onPress={() => router.back()}>
                {t('backToSignIn')}
            </Button>
        </>
    );
}
