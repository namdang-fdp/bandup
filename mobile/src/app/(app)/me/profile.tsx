import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMessages, useTranslations } from 'use-intl';
import {
    toUpdate,
    toValues,
} from '../../../../../frontend/src/features/identity/utils/profile';
import { profileSchema } from '../../../../../frontend/src/features/identity/schemas/identity';
import { Button } from '~/components/button';
import { Options, Segments } from '~/components/choices';
import { FormError } from '~/components/form-error';
import { Load } from '~/components/load';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import { TextField } from '~/components/text-field';
import { toast } from '~/components/toast';
import { updateProfile, type Profile } from '~/features/identity/api';
import { useProfile, useProfileMutation } from '~/features/identity/hooks';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { useForm } from '~/lib/use-form';
import { space } from '~/theme';

/** Name, the language of explanations and the time zone. */
export default function ProfilePage() {
    return (
        <Load query={useProfile()}>
            {(profile) => <ProfileForm profile={profile} />}
        </Load>
    );
}

function ProfileForm({ profile }: { profile: Profile }) {
    const t = useTranslations();
    const message = useErrorMessage();
    const { zones } = useMessages().identity;
    const save = useProfileMutation(updateProfile);
    const form = useForm(profileSchema, toValues(profile));
    const { values, errors, set } = form;
    // The site knows a few more; whoever has another one keeps it.
    const known = Object.entries(zones).map(([value, text]) => ({
        value,
        text,
    }));
    return (
        <Screen edges={['bottom']}>
            <TextField
                label={t('identity.displayName')}
                value={values.name}
                onChangeText={(text) => set('name', text)}
                error={
                    errors.name &&
                    t(`identity.validation.${errors.name as 'name'}`)
                }
                autoComplete="name"
                testID="display-name"
            />
            <View style={styles.field}>
                <Text variant="strong">
                    {t('identity.explanationLanguage')}
                </Text>
                <Segments
                    label={t('identity.explanationLanguage')}
                    value={values.explanation}
                    onChange={(value) => set('explanation', value)}
                    items={[
                        { value: 'vi', text: t('app.language.vi') },
                        { value: 'en', text: t('app.language.en') },
                    ]}
                />
                <Text variant="caption" color="mutedForeground">
                    {t('identity.explanationLanguageText')}
                </Text>
            </View>
            <View style={styles.field}>
                <Text variant="strong">{t('identity.timeZone')}</Text>
                <Options
                    label={t('identity.timeZone')}
                    value={values.zone}
                    onChange={(value) => set('zone', value)}
                    items={
                        profile.timezone in zones
                            ? known
                            : [
                                  {
                                      value: profile.timezone,
                                      text: profile.timezone,
                                  },
                                  ...known,
                              ]
                    }
                />
            </View>
            <FormError>
                {save.error ? message(save.error) : undefined}
            </FormError>
            <Button
                busy={save.isPending}
                testID="save-profile"
                onPress={form.submit((values) =>
                    save.mutate(toUpdate(values), {
                        onSuccess: () => {
                            toast({
                                title: t('identity.toast.profileSaved.title'),
                                text: t('identity.toast.profileSaved.text'),
                            });
                            router.back();
                        },
                    }),
                )}
            >
                {t('identity.saveChanges')}
            </Button>
        </Screen>
    );
}

const styles = StyleSheet.create({ field: { gap: space(2) } });
