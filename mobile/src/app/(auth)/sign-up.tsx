import { useRouter } from 'expo-router';
import { CircleCheck, Circle } from '~/components/icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import {
    passwordRules,
    registerSchema,
} from '../../../../frontend/src/features/identity/schemas/identity';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Text } from '~/components/text';
import { TextField } from '~/components/text-field';
import { signUp } from '~/features/identity/api';
import { AuthScreen } from '~/features/identity/auth-screen';
import { CheckInbox } from '~/features/identity/check-inbox';
import { useAuthAction } from '~/features/identity/use-auth-action';
import { useForm } from '~/lib/use-form';
import { colors, space } from '~/theme';

export default function SignUp() {
    const t = useTranslations('identity');
    const router = useRouter();
    const [sentTo, setSentTo] = useState('');
    const form = useForm(registerSchema, { name: '', email: '', password: '' });
    const action = useAuthAction(signUp, (_, { email }) => setSentTo(email));
    const submit = form.submit(action.run);
    const problem = (key?: string) => key && t(`validation.${key as 'email'}`);
    if (sentTo)
        return <CheckInbox email={sentTo} onEdit={() => setSentTo('')} />;
    return (
        <AuthScreen
            greeting="register"
            title={t('createAccount')}
            description={t('signUpHint')}
        >
            <TextField
                label={t('displayName')}
                placeholder={t('nameExample')}
                value={form.values.name}
                error={problem(form.errors.name)}
                onChangeText={(text) => form.set('name', text)}
                autoComplete="name"
                maxLength={128}
            />
            <TextField
                label={t('email')}
                placeholder={t('emailExample')}
                value={form.values.email}
                error={problem(form.errors.email)}
                onChangeText={(text) => form.set('email', text.trim())}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
            />
            <View style={styles.password}>
                <TextField
                    password
                    label={t('password')}
                    placeholder={t('passwordExample')}
                    value={form.values.password}
                    onChangeText={(text) => form.set('password', text)}
                    autoComplete="new-password"
                    maxLength={128}
                    onSubmitEditing={submit}
                />
                {(['length', 'uncommon'] as const).map((rule) => {
                    const { password } = form.values;
                    // An empty box has not met anything yet.
                    const met = !!password && passwordRules[rule](password);
                    const color = met
                        ? 'success'
                        : form.errors.password
                          ? 'destructive'
                          : 'mutedForeground';
                    const Icon = met ? CircleCheck : Circle;
                    return (
                        <View
                            key={rule}
                            accessible
                            accessibilityLabel={`${t(`passwordRules.${rule}`)}, ${t(`passwordRules.${met ? 'met' : 'unmet'}`)}`}
                            style={styles.rule}
                        >
                            <Icon size={18} color={colors[color]} />
                            <Text variant="caption" color={color}>
                                {t(`passwordRules.${rule}`)}
                            </Text>
                        </View>
                    );
                })}
            </View>
            <FormError>{action.message}</FormError>
            <Button
                onPress={submit}
                busy={action.busy}
                disabled={action.limited}
            >
                {t('createAccount')}
            </Button>
            <Button variant="link" onPress={() => router.back()}>
                {t('backToSignIn')}
            </Button>
        </AuthScreen>
    );
}

const styles = StyleSheet.create({
    password: { gap: space(2) },
    rule: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
});
